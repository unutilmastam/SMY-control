import { eq } from 'drizzle-orm';
import http from 'node:http';
import https from 'node:https';
import { z } from 'zod';
import type { Db } from '../../db/client';
import * as s from '../../db/schema';
import type { Notifier } from './service';

/**
 * S3: loyihalar monitoringi. Har ~5 daqiqada:
 *  - loyiha manzilidagi `/api/v1/health` tekshiriladi (javob vaqti, ishlayaptimi) — bu loyihani
 *    "uyg'otadi" ham (u SMY bilan bog'lanadi);
 *  - ketma-ket 3 marta javob bo'lmasa — "oflayn" bildirishnomasi, qaytsa — "onlayn";
 *  - obuna muddati 7, 3, 1 kun qolganda va tugaganda — eslatma (har biri bir marta).
 * Holat `settings.monitor.state` da (jarayon qayta ishga tushsa ham yo'qolmaydi).
 */
export const MONITOR_KEY = 'monitor.state';
export const MONITOR_INTERVAL_MS = 4.5 * 60_000;
const HISTORY = 288; // 5 daqiqalik qadamda ~24 soat
const FAILS_FOR_OFFLINE = 3;
const EXPIRY_LEVELS = [7, 3, 1] as const;

const projectStateSchema = z.object({
  up: z.boolean().nullable(),
  fails: z.number().int(),
  checkedAt: z.string().nullable(),
  ms: z.number().nullable(),
  /** [unix sekund, ms yoki null(xato)] */
  history: z.array(z.tuple([z.number(), z.number().nullable()])),
  expiryMark: z.string().nullable(),
  error: z.string().nullable().default(null),
});
export type ProjectMonitorState = z.infer<typeof projectStateSchema>;
const stateSchema = z.object({
  lastRunAt: z.string().nullable(),
  projects: z.record(z.string(), projectStateSchema),
});
export type MonitorState = z.infer<typeof stateSchema>;

export type Probe = (url: string) => Promise<{ ok: boolean; ms: number; error: string | null }>;

/**
 * Node `http(s)` bilan to'g'ridan-to'g'ri so'rov (global `fetch` emas): `fetch` yo'naltirishga
 * ergashadi va ba'zi portlarni "bad port" deb to'sadi — hostingda bu asl sababni yashiradi.
 * Yo'naltirish (3xx) — loyiha javob berdi, lekin manzil boshqa joyga ko'rsatadi: sababi yoziladi.
 */
export const httpProbe: Probe = (url) =>
  new Promise((resolve) => {
    const t0 = Date.now();
    let target: URL;
    try {
      target = new URL(url);
    } catch {
      resolve({ ok: false, ms: 0, error: 'Manzil noto‘g‘ri' });
      return;
    }
    const lib = target.protocol === 'http:' ? http : https;
    const req = lib.get(
      target,
      { headers: { 'user-agent': 'SMY-Control-Monitor/1' }, timeout: 15_000 },
      (res) => {
        res.resume();
        const ms = Date.now() - t0;
        const code = res.statusCode ?? 0;
        if (code >= 200 && code < 300) resolve({ ok: true, ms, error: null });
        else if (code >= 300 && code < 400) {
          const loc = res.headers.location ?? '';
          resolve({ ok: false, ms, error: `HTTP ${String(code)} → ${loc}`.slice(0, 120) });
        } else resolve({ ok: false, ms, error: `HTTP ${String(code)}` });
      },
    );
    req.on('timeout', () => {
      req.destroy(new Error('Javob kutish vaqti tugadi (15 s)'));
    });
    req.on('error', (e) => {
      resolve({ ok: false, ms: Date.now() - t0, error: probeError(e) });
    });
  });

/** `fetch failed` o'rniga asl sabab (DNS, ulanish rad etildi, sertifikat, vaqt tugadi). */
export function probeError(e: unknown): string {
  if (!(e instanceof Error)) return 'xato';
  if (e.name === 'TimeoutError' || e.name === 'AbortError')
    return 'Javob kutish vaqti tugadi (15 s)';
  const own = (e as Error & { code?: unknown }).code;
  if (typeof own === 'string') return `${own}: ${e.message}`.slice(0, 120);
  const cause: unknown = e.cause;
  if (cause instanceof Error) {
    const code = (cause as Error & { code?: unknown }).code;
    return `${typeof code === 'string' ? `${code}: ` : ''}${cause.message}`.slice(0, 120);
  }
  return e.message.slice(0, 120);
}

/** Loyiha o'zi SMY bilan shu vaqt ichida bog'langan bo'lsa — u ishlayapti. */
const SYNC_FRESH_MS = 15 * 60_000;

const emptyProject = (): ProjectMonitorState => ({
  up: null,
  fails: 0,
  checkedAt: null,
  ms: null,
  history: [],
  expiryMark: null,
  error: null,
});

export function healthUrl(base: string): string {
  return `${base.replace(/\/+$/, '')}/api/v1/health`;
}

/** Oxirgi 24 soatdagi ishlash foizi (null — ma'lumot yo'q). */
export function uptimePercent(st: ProjectMonitorState): number | null {
  if (st.history.length === 0) return null;
  const ok = st.history.filter(([, ms]) => ms !== null).length;
  return Math.round((ok / st.history.length) * 1000) / 10;
}

export class ProjectMonitor {
  private running: Promise<void> | null = null;

  constructor(
    private readonly db: Db,
    private readonly notifier: Notifier | null,
    private readonly probe: Probe = httpProbe,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** Manzil o'zgarganda: eski tarix (masalan xato manzil bilan) o'chiriladi. */
  async forget(slug: string): Promise<void> {
    const st = await this.state();
    if (!(slug in st.projects)) return;
    const projects = { ...st.projects };
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- kalit loyiha slug'i
    delete projects[slug];
    await this.save({ ...st, projects });
  }

  async state(): Promise<MonitorState> {
    const [row] = await this.db
      .select({ value: s.settings.value })
      .from(s.settings)
      .where(eq(s.settings.key, MONITOR_KEY))
      .limit(1);
    const parsed = stateSchema.safeParse(row?.value);
    return parsed.success ? parsed.data : { lastRunAt: null, projects: {} };
  }

  private async save(value: MonitorState) {
    await this.db
      .insert(s.settings)
      .values({ key: MONITOR_KEY, value })
      .onDuplicateKeyUpdate({ set: { value } });
  }

  /** Vaqti kelgan bo'lsa (yoki `force`) — tekshiradi. Bir vaqtda bitta. */
  maybeRun(force = false): Promise<void> {
    this.running ??= this.runIfDue(force).finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async runIfDue(force: boolean) {
    const st = await this.state();
    const now = this.now();
    if (!force && st.lastRunAt && now.getTime() - Date.parse(st.lastRunAt) < MONITOR_INTERVAL_MS) {
      return;
    }
    st.lastRunAt = now.toISOString();
    // Avval belgilab qo'yamiz — parallel jarayon ikkinchi marta ishlamasin.
    await this.save(st);
    const rows = await this.db.select().from(s.projects).where(eq(s.projects.isActive, true));
    const next: MonitorState = { lastRunAt: st.lastRunAt, projects: {} };
    for (const p of rows) {
      const prev = st.projects[p.slug] ?? emptyProject();
      next.projects[p.slug] = await this.checkProject(p, prev, now);
    }
    await this.save(next);
  }

  private async checkProject(
    p: typeof s.projects.$inferSelect,
    prev: ProjectMonitorState,
    now: Date,
  ): Promise<ProjectMonitorState> {
    const cur: ProjectMonitorState = { ...prev, history: [...prev.history] };
    const link = `/?p=${encodeURIComponent(p.slug)}`;
    let ok: boolean;
    let ms: number | null = null;
    let error: string | null;
    const synced = p.lastSyncAt !== null && now.getTime() - p.lastSyncAt.getTime() < SYNC_FRESH_MS;
    if (p.url) {
      const r = await this.probe(healthUrl(p.url));
      // Hosting tashqi so'rovni to'sib qo'ysa ham, loyiha o'zi yaqinda bog'langan bo'lsa — ishlayapti.
      ok = r.ok || synced;
      ms = r.ok ? r.ms : null;
      error = r.ok || synced ? null : r.error;
    } else {
      ok = synced;
      error = ok ? null : 'Bog‘lanish yo‘q';
    }
    cur.checkedAt = now.toISOString();
    cur.ms = ms;
    cur.error = error;
    cur.history.push([Math.floor(now.getTime() / 1000), ok ? (ms ?? 0) : null]);
    if (cur.history.length > HISTORY) cur.history.splice(0, cur.history.length - HISTORY);
    cur.fails = ok ? 0 : cur.fails + 1;

    if (ok && cur.up === false) {
      await this.notifier?.toOwners({
        type: 'PROJECT_ONLINE',
        title: `${p.name} yana ishlayapti`,
        body: ms !== null ? `Javob vaqti: ${String(ms)} ms` : null,
        link,
        email: true,
      });
    }
    if (ok) cur.up = true;
    if (!ok && cur.fails >= FAILS_FOR_OFFLINE && cur.up !== false) {
      cur.up = false;
      await this.notifier?.toOwners({
        type: 'PROJECT_OFFLINE',
        title: `${p.name} ishlamayapti`,
        body: `${error ?? 'Javob yo‘q'}. Tekshiring: ${p.url ?? p.slug}`,
        link,
        email: true,
      });
    }

    // Obuna muddati.
    const dayMs = 86_400_000;
    const daysLeft = Math.ceil((p.paidUntil.getTime() - now.getTime()) / dayMs);
    const paidKey = p.paidUntil.toISOString().slice(0, 10);
    let level: string | null = null;
    if (daysLeft <= 0) level = 'expired';
    else {
      const hit = EXPIRY_LEVELS.filter((l) => daysLeft <= l).pop();
      if (hit !== undefined) level = String(hit);
    }
    const mark = level ? `${paidKey}:${level}` : null;
    if (mark && mark !== cur.expiryMark) {
      await this.notifier?.toOwners(
        level === 'expired'
          ? {
              type: 'LICENSE_EXPIRED',
              title: `${p.name}: obuna muddati tugadi`,
              body: `${p.clientName} — to'lov kutilmoqda. Muddat: ${paidKey}`,
              link: `/subscription?p=${encodeURIComponent(p.slug)}`,
              email: true,
            }
          : {
              type: 'LICENSE_EXPIRING',
              title: `${p.name}: obunaga ${String(daysLeft)} kun qoldi`,
              body: `${p.clientName} — muddat ${paidKey} gacha`,
              link: `/subscription?p=${encodeURIComponent(p.slug)}`,
              email: daysLeft <= 3,
            },
      );
    }
    cur.expiryMark = mark ?? null;
    return cur;
  }
}
