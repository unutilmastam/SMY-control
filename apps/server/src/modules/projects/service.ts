/**
 * Loyihalar va ularning obunasi. SMY — yagona manba: loyiha holatini (`paidUntil`, blok, sozlamalar)
 * faqat SMY imzolagan litsenziya orqali oladi (connect/sync).
 */
import {
  DEFAULT_GRACE_DAYS,
  designPolicySchema,
  parseDesignPolicy,
  type DesignPolicy,
  EMPTY_APP_ABOUT,
  PROJECT_ONLINE_MS,
  REGION_DEFAULTS,
  RESET_KEY_FILE_NAME,
  RESET_KEY_HEADER,
  SETUP_CONTROLS_DEFAULTS,
  addDays,
  appAboutSchema,
  extendPaidUntil,
  extensionPeriodFrom,
  getSubscriptionState,
  isSystemOperational,
  regionSettingsSchema,
  setupControlsSchema,
  tashkentDate,
  tashkentEndOfDay,
  vendorHealthSchema,
  vendorUsageSchema,
  type AppAbout,
  type CalendarDate,
  type CreateProjectInput,
  type ExtendSubscriptionInput,
  type ProjectSummary,
  type RegionSettings,
  type ResetKeyCreated,
  type SetupControls,
  type SubscriptionPayment,
  type UpdateAppAbout,
  type UpdateProjectInput,
  type UpdateSubscriptionInput,
  type VendorRegion,
  type VendorSetupControls,
  type VendorSubscription,
} from '@smy/shared';
import {
  syncRequestSchema,
  type LicensePayload,
  type ProjectConfig,
  type ProjectImport,
  type SyncRequest,
} from '@smy/shared/connect';
import { vendorSystemSchema } from '@smy/shared/vendor-system';
import { and, desc, eq, lt } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import type { Db, DbExecutor } from '../../db/client';
import * as s from '../../db/schema';
import { AppError } from '../../lib/errors';
import type { SecretBox } from '../../lib/secret-box';
import { signLicenseToken, type SigningKeys } from '../../lib/signing';
import { ulid } from '../../lib/ulid';

export type ProjectRow = typeof s.projects.$inferSelect;

/** Loyiha hisoboti (bazadagi `report` ustuni). */
const storedReportSchema = z.object({
  receivedAt: z.string(),
  health: vendorHealthSchema.optional(),
  usage: vendorUsageSchema.optional(),
  system: vendorSystemSchema.optional(),
  region: syncRequestSchema.shape.region,
});
type StoredReport = z.infer<typeof storedReportSchema>;

function isoDay(d: CalendarDate): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(d.y)}-${pad(d.m)}-${pad(d.d)}`;
}

/** "2027-02-08" (Toshkent) → shu kun 12:00 Toshkent (UTC instant). */
function tashkentNoon(ymd: string): Date {
  return new Date(`${ymd}T12:00:00+05:00`);
}

export const newConnectKey = () => randomBytes(32).toString('base64url');

export interface Actor {
  /** null — tizimning o'zi (masalan loyiha ulanganda ko'chirish). */
  userId: number | null;
  ip: string;
}

export class ProjectService {
  private readonly now: () => Date;

  constructor(
    private readonly db: Db,
    private readonly box: SecretBox,
    private readonly keys: SigningKeys,
    opts: { now?: () => Date } = {},
  ) {
    this.now = opts.now ?? (() => new Date());
  }

  get publicKey(): string {
    return this.keys.publicKey;
  }

  // ── Loyihalar ────────────────────────────────────────────────────────────

  status(row: ProjectRow) {
    return getSubscriptionState(this.now(), {
      paidUntil: row.paidUntil,
      graceDays: row.graceDays,
      manualLock: row.manualLock,
      signatureValid: true,
    });
  }

  online(row: ProjectRow): boolean {
    return (
      row.lastSyncAt !== null && this.now().getTime() - row.lastSyncAt.getTime() < PROJECT_ONLINE_MS
    );
  }

  summary(row: ProjectRow): ProjectSummary {
    const st = this.status(row);
    return {
      id: row.publicId,
      slug: row.slug,
      name: row.name,
      url: row.url,
      isActive: row.isActive,
      clientName: row.clientName,
      plan: row.plan,
      monthlyFee: row.monthlyFee,
      state: st.state,
      reason: st.reason,
      paidUntil: row.paidUntil.toISOString(),
      daysLeft: st.daysLeft,
      lastSyncAt: row.lastSyncAt?.toISOString() ?? null,
      appVersion: row.appVersion,
      online: this.online(row),
    };
  }

  async list(): Promise<ProjectSummary[]> {
    const rows = await this.db.select().from(s.projects).orderBy(s.projects.id);
    return rows.map((r) => this.summary(r));
  }

  async get(slug: string, db: DbExecutor = this.db, forUpdate = false): Promise<ProjectRow> {
    const q = db.select().from(s.projects).where(eq(s.projects.slug, slug)).limit(1);
    const [row] = forUpdate ? await q.for('update') : await q;
    if (!row) throw AppError.notFound('Loyiha topilmadi');
    return row;
  }

  async create(
    input: CreateProjectInput,
    by: Actor,
  ): Promise<{ row: ProjectRow; connectKey: string }> {
    const [dup] = await this.db
      .select({ id: s.projects.id })
      .from(s.projects)
      .where(eq(s.projects.slug, input.slug))
      .limit(1);
    if (dup) throw AppError.conflict('Bu nomdagi loyiha bor');
    const now = this.now();
    const connectKey = newConnectKey();
    const paidUntil = tashkentEndOfDay(addDays(tashkentDate(now), input.trialDays));
    await this.db.transaction(async (tx) => {
      const [res] = await tx.insert(s.projects).values({
        publicId: ulid(now.getTime()),
        slug: input.slug,
        name: input.name,
        url: input.url,
        connectKeyEnc: this.box.seal(connectKey),
        installId: ulid(now.getTime()),
        clientName: input.clientName,
        plan: input.plan,
        monthlyFee: input.monthlyFee,
        paidUntil,
        graceDays: DEFAULT_GRACE_DAYS,
      });
      await tx.insert(s.projectEvents).values({
        projectId: res.insertId,
        type: 'EXTENDED',
        actorId: by.userId,
        meta: { initial: true, days: input.trialDays, paidUntil: paidUntil.toISOString() },
      });
      await this.audit(tx, by, res.insertId, 'project.create', null, input);
    });
    return { row: await this.get(input.slug), connectKey };
  }

  async update(slug: string, patch: UpdateProjectInput, by: Actor) {
    const row = await this.get(slug);
    const set: Partial<ProjectRow> = { ...patch };
    await this.db.transaction(async (tx) => {
      await tx.update(s.projects).set(set).where(eq(s.projects.id, row.id));
      const before = Object.fromEntries(
        Object.keys(set).map((k) => [k, row[k as keyof ProjectRow]]),
      );
      await this.audit(tx, by, row.id, 'project.update', before, set);
    });
    return this.summary(await this.get(slug));
  }

  /** Yangi ulash kaliti — eskisi darhol bekor (loyiha `.env` ida almashtiriladi). */
  async rotateKey(slug: string, by: Actor): Promise<string> {
    const row = await this.get(slug);
    const connectKey = newConnectKey();
    await this.db.transaction(async (tx) => {
      await tx
        .update(s.projects)
        .set({ connectKeyEnc: this.box.seal(connectKey) })
        .where(eq(s.projects.id, row.id));
      await this.audit(tx, by, row.id, 'project.rotate_key', null, null);
    });
    return connectKey;
  }

  connectKeyOf(row: ProjectRow): string | null {
    return this.box.open(row.connectKeyEnc);
  }

  // ── Obuna ────────────────────────────────────────────────────────────────

  async vendorView(slug: string): Promise<VendorSubscription> {
    const row = await this.get(slug);
    const st = this.status(row);
    const events = await this.db
      .select()
      .from(s.projectEvents)
      .where(eq(s.projectEvents.projectId, row.id))
      .orderBy(desc(s.projectEvents.id))
      .limit(30);
    return {
      state: st.state,
      reason: st.reason,
      paidUntil: row.paidUntil.toISOString(),
      daysLeft: st.daysLeft,
      graceEndsAt: st.graceEndsAt.toISOString(),
      graceDaysLeft: st.graceDaysLeft,
      installId: row.installId,
      clientName: row.clientName,
      plan: row.plan,
      monthlyFee: row.monthlyFee,
      graceDays: row.graceDays,
      manualLock: row.manualLock,
      lockReason: row.lockReason,
      subscriptionNavHidden: row.navHidden,
      updatedAt: row.updatedAt.toISOString(),
      events: events.map((e) => ({
        id: String(e.id),
        type: e.type,
        meta: e.meta ?? null,
        createdAt: e.createdAt.toISOString(),
      })),
    };
  }

  async payments(slug: string): Promise<SubscriptionPayment[]> {
    const row = await this.get(slug);
    const rows = await this.db
      .select()
      .from(s.projectPayments)
      .where(eq(s.projectPayments.projectId, row.id))
      .orderBy(desc(s.projectPayments.paidAt), desc(s.projectPayments.id));
    return rows.map((p) => ({
      id: p.publicId,
      amount: p.amount,
      months: p.months,
      method: p.method,
      paidAt: p.paidAt.toISOString(),
      periodFrom: p.periodFrom,
      periodTo: p.periodTo,
      note: p.note,
      createdAt: p.createdAt.toISOString(),
    }));
  }

  /** To'lov qayd etish: `paid_until` = max(now, paid_until) + N oy. */
  async extend(slug: string, input: ExtendSubscriptionInput, by: Actor) {
    const now = this.now();
    const before = this.status(await this.get(slug));
    let paidUntil = now;
    await this.db.transaction(async (tx) => {
      const row = await this.get(slug, tx, true);
      paidUntil = extendPaidUntil(now, row.paidUntil, input.months);
      const periodFrom = extensionPeriodFrom(now, row.paidUntil);
      await tx
        .update(s.projects)
        .set({ paidUntil, configVersion: row.configVersion + 1 })
        .where(eq(s.projects.id, row.id));
      const publicId = ulid(now.getTime());
      await tx.insert(s.projectPayments).values({
        publicId,
        projectId: row.id,
        amount: input.amount,
        months: input.months,
        method: input.method,
        paidAt: tashkentNoon(input.paidAt),
        periodFrom: isoDay(periodFrom),
        periodTo: isoDay(tashkentDate(paidUntil)),
        note: input.note ?? null,
        createdBy: by.userId,
      });
      await tx.insert(s.projectEvents).values({
        projectId: row.id,
        type: 'EXTENDED',
        actorId: by.userId,
        meta: {
          months: input.months,
          amount: input.amount,
          paymentId: publicId,
          from: row.paidUntil.toISOString(),
          paidUntil: paidUntil.toISOString(),
        },
      });
      await this.audit(
        tx,
        by,
        row.id,
        'subscription.extend',
        { paidUntil: row.paidUntil },
        {
          paidUntil,
          months: input.months,
          amount: input.amount,
        },
      );
      const after = this.status({ ...row, paidUntil });
      if (!isSystemOperational(before.state) && isSystemOperational(after.state)) {
        await tx.insert(s.projectEvents).values({
          projectId: row.id,
          type: 'REACTIVATED',
          actorId: by.userId,
          meta: { paidUntil: paidUntil.toISOString() },
        });
      }
    });
    return this.vendorView(slug);
  }

  async updateSubscription(slug: string, patch: UpdateSubscriptionInput, by: Actor) {
    await this.mutate(
      slug,
      by,
      'subscription.update',
      (row) => ({
        monthlyFee: patch.monthlyFee ?? row.monthlyFee,
        graceDays: patch.graceDays ?? row.graceDays,
        plan: patch.plan ?? row.plan,
      }),
      async (tx, row) => {
        if (patch.monthlyFee !== undefined && patch.monthlyFee !== row.monthlyFee) {
          await tx.insert(s.projectEvents).values({
            projectId: row.id,
            type: 'FEE_CHANGED',
            actorId: by.userId,
            meta: { from: row.monthlyFee, to: patch.monthlyFee },
          });
        }
      },
    );
    return this.vendorView(slug);
  }

  async lock(slug: string, reason: string, by: Actor) {
    await this.mutate(
      slug,
      by,
      'subscription.lock',
      () => ({ manualLock: true, lockReason: reason }),
      async (tx, row) => {
        await tx
          .insert(s.projectEvents)
          .values({ projectId: row.id, type: 'LOCKED', actorId: by.userId, meta: { reason } });
      },
    );
    return this.vendorView(slug);
  }

  async unlock(slug: string, reason: string, by: Actor) {
    await this.mutate(
      slug,
      by,
      'subscription.unlock',
      () => ({ manualLock: false, lockReason: null }),
      async (tx, row) => {
        await tx
          .insert(s.projectEvents)
          .values({ projectId: row.id, type: 'UNLOCKED', actorId: by.userId, meta: { reason } });
      },
    );
    return this.vendorView(slug);
  }

  async setNavHidden(slug: string, hidden: boolean, by: Actor) {
    await this.mutate(slug, by, hidden ? 'subscription.nav_hide' : 'subscription.nav_show', () => ({
      navHidden: hidden,
    }));
    return this.vendorView(slug);
  }

  // ── Loyiha sozlamalari (loyihaga sync orqali yetadi) ─────────────────────

  about(row: ProjectRow): AppAbout {
    const p = appAboutSchema.safeParse(row.about);
    return p.success ? p.data : EMPTY_APP_ABOUT;
  }

  async saveAbout(slug: string, body: UpdateAppAbout, by: Actor): Promise<AppAbout> {
    const value: AppAbout = { ...body, updatedAt: this.now().toISOString() };
    await this.mutate(slug, by, 'project.about', () => ({ about: value }));
    return value;
  }

  /** S6: loyiha ilovalarida yoqilgan dizaynlar (Klassik / Yumshoq). */
  designs(row: ProjectRow): DesignPolicy {
    return parseDesignPolicy(row.designs);
  }

  async saveDesigns(slug: string, body: DesignPolicy, by: Actor): Promise<DesignPolicy> {
    const value = designPolicySchema.parse(body);
    await this.mutate(slug, by, 'project.designs', () => ({ designs: value }));
    return value;
  }

  regionSettings(row: ProjectRow): RegionSettings {
    const p = regionSettingsSchema.safeParse(row.region);
    return p.success ? p.data : REGION_DEFAULTS;
  }

  region(row: ProjectRow, you: { ip: string; host: string }): VendorRegion {
    const report = this.report(row);
    return {
      settings: this.regionSettings(row),
      // Davlat loyiha serverida (IP bazasi o'sha yerda) aniqlanadi — SMY'ning o'zi bloklanmaydi.
      you: { ip: you.ip, country: null, host: you.host },
      youWouldBeBlocked: false,
      dataDate: report?.region?.dataDate ?? '',
      blocked: report?.region?.blocked ?? [],
    };
  }

  async saveRegion(
    slug: string,
    settings: RegionSettings,
    by: Actor,
    you: { ip: string; host: string },
  ) {
    await this.mutate(slug, by, 'project.region', () => ({ region: settings }));
    return this.region(await this.get(slug), you);
  }

  setupControls(row: ProjectRow): VendorSetupControls {
    const p = setupControlsSchema.safeParse(row.setupControls);
    return {
      ...(p.success ? p.data : SETUP_CONTROLS_DEFAULTS),
      keyCreatedAt: row.resetKeyCreatedAt?.toISOString() ?? null,
    };
  }

  async saveSetupControls(slug: string, value: SetupControls, by: Actor) {
    await this.mutate(slug, by, 'project.setup_controls', () => ({ setupControls: value }));
    return this.setupControls(await this.get(slug));
  }

  /** USB "noldan boshlash" kaliti: fayl bir marta beriladi, SMY'da faqat izi qoladi. */
  async createResetKey(slug: string, by: Actor): Promise<ResetKeyCreated> {
    const secret = randomBytes(32).toString('base64url');
    const now = this.now();
    const hash = createHash('sha256').update(secret).digest('hex');
    const row = await this.get(slug);
    await this.mutate(slug, by, 'project.reset_key', () => ({
      resetKeyHash: hash,
      resetKeyCreatedAt: now,
    }));
    const content = [
      RESET_KEY_HEADER,
      `created: ${now.toISOString()}`,
      `key: ${secret}`,
      '',
      `Bu fayl "${row.name}" tizimida "Hammasini noldan boshlash" uchun kalit.`,
      "Uni USB fleshkaga ko'chiring va hech kimga bermang. Yaratuvchi: SMY TECHNOLOGY.",
      '',
    ].join('\n');
    return { fileName: RESET_KEY_FILE_NAME, content, createdAt: now.toISOString() };
  }

  // ── Loyiha hisoboti ──────────────────────────────────────────────────────

  report(row: ProjectRow): StoredReport | null {
    const p = storedReportSchema.safeParse(row.report);
    return p.success ? p.data : null;
  }

  /** Loyiha hali hisobot yubormagan bo'lsa — 409 (ilova "ulanmagan" deb ko'rsatadi). */
  reportPart<K extends 'health' | 'usage' | 'system'>(row: ProjectRow, key: K) {
    const part = this.report(row)?.[key];
    if (!part) {
      throw new AppError(409, 'CONFLICT', 'Loyiha hali SMY bilan bog‘lanmagan', {
        reason: 'NOT_CONNECTED',
      });
    }
    return part as NonNullable<StoredReport[K]>;
  }

  // ── connect/sync ─────────────────────────────────────────────────────────

  config(row: ProjectRow): ProjectConfig {
    const p = setupControlsSchema.safeParse(row.setupControls);
    return {
      version: row.configVersion,
      navHidden: row.navHidden,
      region: this.regionSettings(row),
      about: this.about(row),
      setupControls: p.success ? p.data : SETUP_CONTROLS_DEFAULTS,
      resetKeyHash: row.resetKeyHash,
      resetKeyCreatedAt: row.resetKeyCreatedAt?.toISOString() ?? null,
      designs: this.designs(row),
    };
  }

  license(row: ProjectRow): string {
    const payload: LicensePayload = {
      v: 1,
      pid: row.slug,
      iid: row.installId,
      plan: row.plan,
      paidUntil: row.paidUntil.toISOString(),
      graceDays: row.graceDays,
      // O'chirilgan (isActive = false) loyiha — bloklangan deb imzolanadi.
      manualLock: row.manualLock || !row.isActive,
      lockReason: row.manualLock ? row.lockReason : row.isActive ? null : 'Loyiha o‘chirilgan',
      monthlyFee: row.monthlyFee,
      iat: this.now().getTime(),
    };
    return signLicenseToken(this.keys, payload);
  }

  /** Imzo tekshirilgandan keyin: hisobotni saqlash, litsenziya + sozlamalarni qaytarish. */
  async acceptSync(row: ProjectRow, nonce: number, body: SyncRequest, ip: string) {
    const now = this.now();
    const prev = this.report(row);
    const report: StoredReport = {
      receivedAt: now.toISOString(),
      // Yuborilmagan qism — oldingisi qoladi.
      health: body.health ?? prev?.health,
      usage: body.usage ?? prev?.usage,
      system: body.system ?? prev?.system,
      region: body.region ?? prev?.region,
    };
    // Takroriy so'rov: nonce faqat oshadi (parallel so'rovlarda ham — shartli UPDATE).
    const [res] = await this.db
      .update(s.projects)
      .set({
        lastNonce: nonce,
        lastSyncAt: now,
        lastSyncIp: ip.slice(0, 45),
        appVersion: body.appVersion,
        report,
      })
      .where(and(eq(s.projects.id, row.id), lt(s.projects.lastNonce, nonce)));
    if (res.affectedRows !== 1) throw AppError.unauthorized('So‘rov takrorlandi');
    const current = body.import && !row.importedAt ? await this.importData(row, body.import) : row;
    return {
      serverTime: now.toISOString(),
      license: this.license(current),
      publicKey: this.keys.publicKey,
      config: this.config(current),
      imported: current.importedAt !== null,
      payments: (await this.payments(current.slug)).slice(0, 50),
    };
  }

  /**
   * Birinchi ulanish: loyihadagi obuna holati, to'lovlar tarixi va sozlamalar SMY'ga ko'chiriladi
   * (bir marta — `importedAt`). To'lovlar o'z identifikatori bilan: takror yuborilsa ham bir marta.
   */
  private async importData(row: ProjectRow, data: ProjectImport): Promise<ProjectRow> {
    const now = this.now();
    await this.db.transaction(async (tx) => {
      const locked = await this.get(row.slug, tx, true);
      if (locked.importedAt) return;
      await tx
        .update(s.projects)
        .set({
          installId: data.installId,
          clientName: data.clientName,
          plan: data.plan,
          monthlyFee: data.monthlyFee,
          paidUntil: new Date(data.paidUntil),
          graceDays: data.graceDays,
          manualLock: data.manualLock,
          lockReason: data.lockReason,
          navHidden: data.navHidden,
          region: data.region,
          about: data.about,
          setupControls: data.setupControls,
          resetKeyHash: data.resetKey?.hash ?? null,
          resetKeyCreatedAt: data.resetKey ? new Date(data.resetKey.createdAt) : null,
          configVersion: locked.configVersion + 1,
          importedAt: now,
        })
        .where(eq(s.projects.id, locked.id));
      if (data.payments.length > 0) {
        await tx
          .insert(s.projectPayments)
          .ignore()
          .values(
            data.payments.map((p) => ({
              publicId: p.id,
              projectId: locked.id,
              amount: p.amount,
              months: p.months,
              method: p.method,
              paidAt: new Date(p.paidAt),
              periodFrom: p.periodFrom,
              periodTo: p.periodTo,
              note: p.note,
            })),
          );
      }
      await this.audit(
        tx,
        { userId: null, ip: row.lastSyncIp ?? '' },
        locked.id,
        'project.import',
        { paidUntil: locked.paidUntil },
        { paidUntil: data.paidUntil, payments: data.payments.length },
      );
    });
    return this.get(row.slug);
  }

  // ── Yordamchilar ─────────────────────────────────────────────────────────

  private async mutate(
    slug: string,
    by: Actor,
    action: string,
    change: (row: ProjectRow) => Partial<ProjectRow>,
    extra?: (tx: DbExecutor, row: ProjectRow) => Promise<void>,
  ) {
    await this.db.transaction(async (tx) => {
      const row = await this.get(slug, tx, true);
      const patch = change(row);
      await tx
        .update(s.projects)
        .set({ ...patch, configVersion: row.configVersion + 1 })
        .where(eq(s.projects.id, row.id));
      if (extra) await extra(tx, row);
      const pick = (r: Partial<ProjectRow>) =>
        Object.fromEntries(Object.keys(patch).map((k) => [k, r[k as keyof ProjectRow]]));
      await this.audit(tx, by, row.id, action, pick(row), pick(patch));
    });
  }

  private async audit(
    tx: DbExecutor,
    by: Actor,
    projectId: number,
    action: string,
    before: unknown,
    after: unknown,
  ) {
    await tx.insert(s.auditLogs).values({
      userId: by.userId,
      projectId,
      action,
      entity: 'project',
      entityId: String(projectId),
      before,
      after,
      ip: by.ip.slice(0, 45),
    });
  }
}
