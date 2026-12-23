import { z } from 'zod';

/**
 * Oylik obuna (litsenziya) — docs/09. Holat SAQLANMAYDI, har safar shu yerda hisoblanadi:
 * `paid_until`, `grace_days`, `manual_lock`, imzo va joriy vaqtdan.
 *
 * Vaqt: bazada UTC. Kun chegaralari — Asia/Tashkent (UTC+5, yozgi vaqt yo'q), shuning uchun
 * qat'iy +5 soat siljish ishlatiladi (Intl'siz, serverda ham, brauzerda ham bir xil).
 */

export const SUBSCRIPTION_STATES = ['ACTIVE', 'EXPIRING', 'GRACE', 'SUSPENDED'] as const;
export type SubscriptionState = (typeof SUBSCRIPTION_STATES)[number];

/** Nima uchun shu holat (UI matni va audit uchun). */
export const SUBSCRIPTION_REASONS = [
  'PAID',
  'EXPIRING',
  'GRACE',
  'GRACE_OVER',
  'MANUAL_LOCK',
  'TAMPER',
  /** B95: ruxsat etilmagan davlat/domen — faqat `/license/status` javobida (SMY boshqaradi). */
  'REGION',
] as const;
export type SubscriptionReason = (typeof SUBSCRIPTION_REASONS)[number];

export const SUBSCRIPTION_PAYMENT_METHODS = [
  'CASH',
  'TRANSFER',
  'CLICK',
  'PAYME',
  'OTHER',
] as const;
export type SubscriptionPaymentMethod = (typeof SUBSCRIPTION_PAYMENT_METHODS)[number];

export const SUBSCRIPTION_EVENT_TYPES = [
  'EXTENDED',
  'EXPIRING',
  'GRACE',
  'SUSPENDED',
  'REACTIVATED',
  'LOCKED',
  'UNLOCKED',
  'FEE_CHANGED',
  'TAMPER_DETECTED',
] as const;
export type SubscriptionEventType = (typeof SUBSCRIPTION_EVENT_TYPES)[number];

/** Tugashiga shuncha kun (yoki kamroq) qolsa — EXPIRING (sariq banner). */
export const EXPIRING_DAYS = 7;
/** Eslatma yuboriladigan kunlar (docs/09 §4). */
export const SUBSCRIPTION_REMINDER_DAYS = [7, 3, 1] as const;
export const DEFAULT_GRACE_DAYS = 3;
export const MAX_GRACE_DAYS = 30;
export const MAX_EXTEND_MONTHS = 24;

/**
 * SUSPENDED holatda ham ochiq yo'llar (API_PREFIX dan keyingi qism, docs/09 §3).
 * `/health`, `/auth/*`, `/license/status`, `/vendor/*`.
 * B16: `/telegram/webhook` (o'zi "ishlamayapti" deb javob beradi — Telegram qayta yubormasin)
 * va `/cron/tick` (obuna eslatmalari SUSPENDED da ham ishlaydi; qolganlari to'xtaydi).
 */
export const LICENSE_EXEMPT_PATHS = [
  '/health',
  '/auth/',
  '/license/status',
  '/vendor/',
  '/telegram/webhook',
  '/cron/tick',
] as const;

export function isLicenseExemptPath(pathAfterPrefix: string): boolean {
  const p = pathAfterPrefix.split('?')[0] ?? '';
  return LICENSE_EXEMPT_PATHS.some((e) =>
    e.endsWith('/') ? p.startsWith(e) || p === e.slice(0, -1) : p === e || p.startsWith(`${e}/`),
  );
}

/** Yetkazib beruvchi kontaktlari (docs/09 §7) — SuspendedScreen va Admin → Obuna. */
export const VENDOR_CONTACT = {
  name: 'ITcoDe.Uz',
  brand: 'SMY TECHNOLOGY',
  phone: '+998917111911',
  telegram: 'ITcoDe_Uz',
} as const;

// ── Vaqt (Asia/Tashkent) ──────────────────────────────────────────────────

const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Toshkentdagi kalendar sana: {y, m (1-12), d}. */
export interface CalendarDate {
  y: number;
  m: number;
  d: number;
}

export function tashkentDate(instant: Date): CalendarDate {
  const t = new Date(instant.getTime() + TASHKENT_OFFSET_MS);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** Toshkent bo'yicha shu sananing 23:59:59 (UTC instant). */
export function tashkentEndOfDay(date: CalendarDate): Date {
  return new Date(Date.UTC(date.y, date.m - 1, date.d, 23, 59, 59) - TASHKENT_OFFSET_MS);
}

function dayNumber(date: CalendarDate): number {
  return Math.round(Date.UTC(date.y, date.m - 1, date.d) / DAY_MS);
}

/** `to` − `from` kalendar kunlarda (Toshkent sanasi bo'yicha). */
export function calendarDaysBetween(from: Date, to: Date): number {
  return dayNumber(tashkentDate(to)) - dayNumber(tashkentDate(from));
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  const t = new Date(Date.UTC(date.y, date.m - 1, date.d + days));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** N oy qo'shish; oy oxiri qisqaroq bo'lsa — o'sha oyning oxirgi kuni (31.01 + 1 oy = 28/29.02). */
export function addMonths(date: CalendarDate, months: number): CalendarDate {
  const index = date.y * 12 + (date.m - 1) + months;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { y, m, d: Math.min(date.d, lastDay) };
}

// ── Holat ────────────────────────────────────────────────────────────────

export interface SubscriptionInput {
  paidUntil: Date;
  graceDays: number;
  manualLock: boolean;
  /** HMAC imzo mosmi (server tekshiradi). `false` — sana qo'lda o'zgartirilgan. */
  signatureValid?: boolean;
}

export interface SubscriptionStatus {
  state: SubscriptionState;
  reason: SubscriptionReason;
  /** Tugashiga qolgan kalendar kunlar (0 — bugun tugaydi; manfiy — o'tib ketgan). */
  daysLeft: number;
  /** Imtiyozli kunlar tugaydigan vaqt (Toshkent 23:59:59). */
  graceEndsAt: Date;
  /** GRACE holatda to'xtashga qolgan kunlar, aks holda null. */
  graceDaysLeft: number | null;
}

export function graceEndsAt(sub: Pick<SubscriptionInput, 'paidUntil' | 'graceDays'>): Date {
  return tashkentEndOfDay(addDays(tashkentDate(sub.paidUntil), sub.graceDays));
}

/**
 * Obuna holati (docs/09 §2):
 * - imzo buzilgan → SUSPENDED (TAMPER); qo'lda bloklangan → SUSPENDED (MANUAL_LOCK);
 * - now ≤ paid_until: qolgan kun ≤ 7 → EXPIRING, aks holda ACTIVE;
 * - paid_until < now ≤ grace tugashi → GRACE; undan keyin → SUSPENDED (GRACE_OVER).
 */
export function getSubscriptionState(now: Date, sub: SubscriptionInput): SubscriptionStatus {
  const daysLeft = calendarDaysBetween(now, sub.paidUntil);
  const graceEnd = graceEndsAt(sub);
  const base = { daysLeft, graceEndsAt: graceEnd, graceDaysLeft: null };
  if (sub.signatureValid === false) return { ...base, state: 'SUSPENDED', reason: 'TAMPER' };
  if (sub.manualLock) return { ...base, state: 'SUSPENDED', reason: 'MANUAL_LOCK' };
  if (now.getTime() <= sub.paidUntil.getTime()) {
    return daysLeft <= EXPIRING_DAYS
      ? { ...base, state: 'EXPIRING', reason: 'EXPIRING' }
      : { ...base, state: 'ACTIVE', reason: 'PAID' };
  }
  if (now.getTime() <= graceEnd.getTime()) {
    return {
      ...base,
      state: 'GRACE',
      reason: 'GRACE',
      graceDaysLeft: calendarDaysBetween(now, graceEnd),
    };
  }
  return { ...base, state: 'SUSPENDED', reason: 'GRACE_OVER' };
}

/** Tizim ishlaydimi (SUSPENDED dan boshqa hamma holatda). */
export function isSystemOperational(state: SubscriptionState): boolean {
  return state !== 'SUSPENDED';
}

/**
 * Uzaytirilgandan keyingi `paid_until` (docs/09 §6, ROADMAP B07):
 * muddat o'tmagan bo'lsa — `paid_until` sanasidan, o'tgan bo'lsa — bugundan; + N oy, 23:59:59.
 */
export function extendPaidUntil(now: Date, paidUntil: Date, months: number): Date {
  const from = paidUntil.getTime() > now.getTime() ? paidUntil : now;
  return tashkentEndOfDay(addMonths(tashkentDate(from), months));
}

/** Uzaytirish davri boshi: muddat o'tmagan bo'lsa ertasi kun, o'tgan bo'lsa bugun. */
export function extensionPeriodFrom(now: Date, paidUntil: Date): CalendarDate {
  return paidUntil.getTime() > now.getTime()
    ? addDays(tashkentDate(paidUntil), 1)
    : tashkentDate(now);
}

export function formatCalendarDate(date: CalendarDate): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.d)}.${pad(date.m)}.${date.y}`;
}

// ── API sxemalari (docs/09 §6) ─────────────────────────────────────────────

const isoDate = z.iso.datetime({ offset: true });
const money = z.number().int().nonnegative().max(1_000_000_000_000);

export const subscriptionPaymentSchema = z.object({
  id: z.string(),
  amount: money,
  months: z.number().int().positive(),
  method: z.enum(SUBSCRIPTION_PAYMENT_METHODS),
  paidAt: isoDate,
  periodFrom: z.string(),
  periodTo: z.string(),
  note: z.string().nullable(),
  createdAt: isoDate,
});
export type SubscriptionPayment = z.infer<typeof subscriptionPaymentSchema>;

/** GET /license/status — hamma uchun. `fee` faqat ADMIN/OWNER/VENDOR ga. */
export const licenseStatusSchema = z.object({
  state: z.enum(SUBSCRIPTION_STATES),
  reason: z.enum(SUBSCRIPTION_REASONS),
  paidUntil: isoDate,
  daysLeft: z.number().int(),
  graceEndsAt: isoDate,
  graceDaysLeft: z.number().int().nullable(),
  fee: z.object({ monthlyFee: money, plan: z.string() }).nullable(),
  /**
   * Oxirgi to'lovlar (≤ 5) — faqat ADMIN/OWNER/VENDOR. SUSPENDED da `/license/payments` yopiq,
   * lekin SuspendedScreen to'lov tarixini ko'rsatadi (docs/09 §2).
   */
  recentPayments: z.array(subscriptionPaymentSchema).nullable(),
  /**
   * B64: SMY Control admin ilovasidagi "Obuna" tugmasini yashirgan. Faqat tugma yashiriladi —
   * obuna, muddatlar, ogohlantirish va to'xtatish avvalgidek ishlaydi.
   */
  subscriptionNavHidden: z.boolean(),
});
export type LicenseStatus = z.infer<typeof licenseStatusSchema>;

export const subscriptionPaymentListSchema = z.object({
  items: z.array(subscriptionPaymentSchema),
});

export const subscriptionEventSchema = z.object({
  id: z.string(),
  type: z.enum(SUBSCRIPTION_EVENT_TYPES),
  meta: z.record(z.string(), z.unknown()).nullable(),
  createdAt: isoDate,
});
export type SubscriptionEvent = z.infer<typeof subscriptionEventSchema>;

/** GET /vendor/subscription — SMY ilovasi bosh ekrani. */
export const vendorSubscriptionSchema = licenseStatusSchema
  .omit({ fee: true, recentPayments: true })
  .extend({
    installId: z.string(),
    clientName: z.string(),
    plan: z.string(),
    monthlyFee: money,
    graceDays: z.number().int(),
    manualLock: z.boolean(),
    lockReason: z.string().nullable(),
    updatedAt: isoDate,
    events: z.array(subscriptionEventSchema),
  });
export type VendorSubscription = z.infer<typeof vendorSubscriptionSchema>;

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD');

export const extendSubscriptionSchema = z.object({
  months: z.number().int().min(1).max(MAX_EXTEND_MONTHS),
  amount: money,
  method: z.enum(SUBSCRIPTION_PAYMENT_METHODS),
  /** To'lov sanasi (Toshkent), YYYY-MM-DD. */
  paidAt: dateOnly,
  note: z.string().trim().max(500).optional(),
});
export type ExtendSubscriptionInput = z.infer<typeof extendSubscriptionSchema>;

export const updateSubscriptionSchema = z
  .object({
    monthlyFee: money.optional(),
    graceDays: z.number().int().min(0).max(MAX_GRACE_DAYS).optional(),
    plan: z.string().trim().min(1).max(40).optional(),
  })
  .refine((v) => v.monthlyFee !== undefined || v.graceDays !== undefined || v.plan !== undefined, {
    error: 'kamida bitta maydon',
  });
export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;

export const subscriptionNavSchema = z.object({ hidden: z.boolean() });

export const lockSubscriptionSchema = z.object({
  reason: z.string().trim().min(3).max(255),
});

/** GET /vendor/usage — faqat sonlar, summalarsiz (VENDOR zavod ma'lumotini ko'rmaydi). */
export const vendorUsageSchema = z.object({
  shops: z.number().int(),
  agents: z.number().int(),
  activeUsers30d: z.number().int(),
  usersByRole: z.record(z.string(), z.number().int()),
  ordersByMonth: z.array(z.object({ month: z.string(), count: z.number().int() })),
});
export type VendorUsage = z.infer<typeof vendorUsageSchema>;

/** GET /vendor/health — tizim salomatligi. */
export const vendorHealthSchema = z.object({
  version: z.string(),
  startedAt: isoDate,
  uptimeSec: z.number().int(),
  db: z.enum(['ok', 'error']),
  errors24h: z.number().int(),
  lastMigration: z.string().nullable(),
});
export type VendorHealth = z.infer<typeof vendorHealthSchema>;
