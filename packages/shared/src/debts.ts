import { z } from 'zod';
import { moneySchema } from './catalog';
import { ROLE_VALUES } from './enums';
import { RECEIVE_METHODS, isoDaySchema } from './finance';
import { Role } from './roles';

/**
 * B57: "Qarzlar" bo'limi (Admin, Ombor, Agent). Qarz — yetkazilgan, to'liq to'lanmagan buyurtma
 * qoldig'i (`orders.total − paid_amount`). Har birining to'lov muddati bor: standart —
 * yetkazilgan kun + `creditTermDays`, uzaytirilsa — `orders.debt_due_on`.
 * Tarix — jurnal (`ledger_entries`: kim, qachon, qancha) + muddat o'zgarishlari (`debt_events`).
 */
export const DEBT_VIEW_ROLES = [
  Role.ADMIN,
  Role.MANAGER,
  Role.ACCOUNTANT,
  Role.OWNER,
  Role.WAREHOUSE,
  Role.AGENT,
] as const;
/** Pul qabul qilish va muddatni uzaytirish (OWNER — faqat ko'radi). */
export const DEBT_EDIT_ROLES = [
  Role.ADMIN,
  Role.MANAGER,
  Role.ACCOUNTANT,
  Role.WAREHOUSE,
  Role.AGENT,
] as const;
/** Pulni kassaga darhol kiritadiganlar; omborchi va agent — qo'lida (keyin topshiradi). */
export const DEBT_CASHIER_ROLES = [Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT] as const;

export function isDebtCashier(role: string): boolean {
  return (DEBT_CASHIER_ROLES as readonly string[]).includes(role);
}

export const DEBT_FILTERS = ['all', 'overdue', 'soon'] as const;
export type DebtFilter = (typeof DEBT_FILTERS)[number];
/** "Muddati yaqin" — shuncha kun ichida. */
export const DEBT_SOON_DAYS = 3;

export const debtListQuerySchema = z.object({
  filter: z.enum(DEBT_FILTERS).default('all'),
  q: z.string().trim().max(80).optional(),
});
export type DebtListQuery = z.input<typeof debtListQuerySchema>;

export const debtorRowSchema = z.object({
  shopId: z.string(),
  shopName: z.string(),
  ownerName: z.string(),
  phone: z.string(),
  agentName: z.string().nullable(),
  debt: moneySchema,
  /** Eng yaqin to'lov muddati (YYYY-MM-DD, Toshkent). */
  dueOn: z.string().nullable(),
  /** Muddatgacha qolgan kun (manfiy — o'tib ketgan). */
  daysLeft: z.number().int().nullable(),
  overdue: z.boolean(),
  openCount: z.number().int().nonnegative(),
});
export type DebtorRow = z.infer<typeof debtorRowSchema>;

export const debtListSchema = z.object({
  items: z.array(debtorRowSchema),
  totalDebt: moneySchema,
  overdueDebt: moneySchema,
  count: z.number().int().nonnegative(),
});
export type DebtList = z.infer<typeof debtListSchema>;

const personSchema = z.object({ name: z.string(), role: z.enum(ROLE_VALUES) }).nullable();

export const openDebtSchema = z.object({
  orderId: z.string(),
  number: z.string(),
  createdAt: z.string(),
  deliveredAt: z.string().nullable(),
  /** Buyurtmani yozgan (agent / admin). */
  createdBy: personSchema,
  /** Yetkazgan kuryer. */
  courier: personSchema,
  total: moneySchema,
  paid: moneySchema,
  due: moneySchema,
  dueOn: z.string(),
  daysLeft: z.number().int(),
  overdue: z.boolean(),
  /** Muddat uzaytirilganmi. */
  extended: z.boolean(),
});
export type OpenDebt = z.infer<typeof openDebtSchema>;

export const DEBT_HISTORY_KINDS = ['DEBT', 'PAYMENT', 'REVERSAL', 'ADJUSTMENT', 'EXTEND'] as const;
export type DebtHistoryKind = (typeof DEBT_HISTORY_KINDS)[number];

export const debtHistoryItemSchema = z.object({
  id: z.string(),
  kind: z.enum(DEBT_HISTORY_KINDS),
  /** DEBT — qarz (+), PAYMENT — to'lov; summa doim musbat. */
  amount: moneySchema.nullable(),
  orderNumber: z.string().nullable(),
  /** To'lov usuli / qayerga (kassa yoki "qo'lida"). */
  method: z.string().nullable(),
  note: z.string().nullable(),
  by: personSchema,
  at: z.string(),
  dueFrom: z.string().nullable(),
  dueTo: z.string().nullable(),
});
export type DebtHistoryItem = z.infer<typeof debtHistoryItemSchema>;

export const debtDetailSchema = z.object({
  shopId: z.string(),
  shopName: z.string(),
  ownerName: z.string(),
  phone: z.string(),
  address: z.string(),
  agentName: z.string().nullable(),
  debt: moneySchema,
  advance: moneySchema,
  creditLimit: moneySchema,
  dueOn: z.string().nullable(),
  overdue: z.boolean(),
  open: z.array(openDebtSchema),
  history: z.array(debtHistoryItemSchema),
  /** Pul qabul qilinadigan kassalar (faqat admin, menejer, buxgalter uchun; boshqalarga bo'sh). */
  accounts: z.array(z.object({ id: z.number().int().positive(), name: z.string() })),
});
export type DebtDetail = z.infer<typeof debtDetailSchema>;

export const debtPayInputSchema = z.object({
  amount: moneySchema.min(1, { error: 'Summani kiriting' }),
  method: z.enum(RECEIVE_METHODS).default('CASH'),
  /** Faqat shu buyurtma qarziga (bo'lmasa — eng eskisidan boshlab). */
  orderId: z.string().optional(),
  /** Kassa (admin, menejer, buxgalter uchun majburiy). */
  accountId: z.number().int().positive().optional(),
  note: z.string().trim().max(255).optional(),
});
export type DebtPayInput = z.input<typeof debtPayInputSchema>;

export const debtExtendInputSchema = z.object({
  /** Bitta buyurtma; bo'lmasa — barcha ochiq qarzlar. */
  orderId: z.string().optional(),
  dueOn: isoDaySchema,
  note: z.string().trim().max(255).optional(),
});
export type DebtExtendInput = z.input<typeof debtExtendInputSchema>;

/** YYYY-MM-DD ga n kun qo'shadi (UTC kalendar). */
export function addIsoDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Ikki sana orasidagi kunlar (b − a). */
export function isoDaysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** Toshkent kalendar kuni (UTC+5). */
export function tashkentIsoDay(d: Date): string {
  return new Date(d.getTime() + 5 * 3_600_000).toISOString().slice(0, 10);
}

/** Buyurtma qarzining to'lov muddati: uzaytirilgan bo'lsa — o'sha, aks holda yetkazilgan + N kun. */
export function debtDueOn(
  deliveredAt: Date | null,
  createdAt: Date,
  override: string | null,
  termDays: number,
): string {
  if (override) return override;
  return addIsoDays(tashkentIsoDay(deliveredAt ?? createdAt), termDays);
}
