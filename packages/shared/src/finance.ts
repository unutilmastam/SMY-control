/**
 * Moliya (B17, docs/10 §A): kassalar, to'lovlar (FIFO taqsimlash, storno), qarzdorlar,
 * xarajatlar, foyda, akt-sverka. Pul — butun so'm (CLAUDE.md §6).
 */
import { z } from 'zod';
import { moneySchema } from './catalog';
import { Role } from './roles';

/* ------------------------------------------------------------------ konstantalar */

export const CASH_ACCOUNT_TYPES = ['CASH', 'BANK', 'ONLINE'] as const;
export type CashAccountType = (typeof CASH_ACCOUNT_TYPES)[number];

export const CASH_MOVEMENT_TYPES = [
  'IN_PAYMENT',
  'IN_COURIER',
  'OUT_EXPENSE',
  'TRANSFER_IN',
  'TRANSFER_OUT',
  'ADJUST',
  'REVERSAL',
] as const;
export type CashMovementType = (typeof CASH_MOVEMENT_TYPES)[number];

/** Kassaga qabul qilinadigan to'lov usullari ("Qarzga" — to'lov emas). */
export const RECEIVE_METHODS = ['CASH', 'TRANSFER', 'ONLINE'] as const;
export type ReceiveMethod = (typeof RECEIVE_METHODS)[number];

export const RECEIVE_LEDGER_TYPE = {
  CASH: 'PAYMENT_CASH',
  TRANSFER: 'PAYMENT_TRANSFER',
  ONLINE: 'PAYMENT_ONLINE',
} as const satisfies Record<ReceiveMethod, string>;

/** Qarz eskirishi guruhlari (docs/10 §A1). */
export const AGING_BUCKETS = ['0-7', '8-30', '31-60', '60+'] as const;
export type AgingBucket = (typeof AGING_BUCKETS)[number];

export function agingBucket(days: number): AgingBucket {
  if (days <= 7) return '0-7';
  if (days <= 30) return '8-30';
  if (days <= 60) return '31-60';
  return '60+';
}

/** Standart xarajat kategoriyalari (docs/10 §A5) — seed va birinchi ishga tushishda. */
export const DEFAULT_EXPENSE_CATEGORIES = [
  { name: "Yoqilg'i", icon: 'fuel' },
  { name: 'Kuryer ish haqi', icon: 'wallet' },
  { name: "Transport ta'miri", icon: 'wrench' },
  { name: 'Qadoq / tara', icon: 'package' },
  { name: 'Ijara', icon: 'building' },
  { name: 'Kommunal', icon: 'zap' },
  { name: 'Reklama', icon: 'megaphone' },
  { name: 'Boshqa', icon: 'circle' },
] as const;

export const EXPENSE_ICONS = [
  'fuel',
  'wallet',
  'wrench',
  'package',
  'building',
  'zap',
  'megaphone',
  'circle',
] as const;
export type ExpenseIcon = (typeof EXPENSE_ICONS)[number];

/** Standart kassalar — birinchi ishga tushishda yaratiladi. */
export const DEFAULT_CASH_ACCOUNTS = [
  { name: 'Asosiy naqd kassa', type: 'CASH' },
  { name: 'Bank hisob raqami', type: 'BANK' },
] as const satisfies readonly { name: string; type: CashAccountType }[];

/* ------------------------------------------------------------------ ruxsatlar (docs/10) */

export interface FinanceAccess {
  /** full — hammasi; partial — faqat to'lovlar va qarzdorlar (MANAGER). */
  view: 'full' | 'partial' | null;
  receive: boolean;
  reverse: boolean;
  expense: boolean;
  cash: boolean;
  limit: boolean;
}

const NONE: FinanceAccess = {
  view: null,
  receive: false,
  reverse: false,
  expense: false,
  cash: false,
  limit: false,
};

export function financeAccess(role: Role | null | undefined): FinanceAccess {
  switch (role) {
    case Role.ADMIN:
    case Role.ACCOUNTANT:
      return {
        view: 'full',
        receive: true,
        reverse: true,
        expense: true,
        cash: true,
        limit: true,
      };
    case Role.MANAGER:
      return { ...NONE, view: 'partial', receive: true };
    case Role.OWNER:
      return { ...NONE, view: 'full' };
    default:
      return NONE;
  }
}

export const FINANCE_VIEW_ROLES = [Role.ADMIN, Role.ACCOUNTANT, Role.OWNER] as const;
export const FINANCE_PARTIAL_ROLES = [...FINANCE_VIEW_ROLES, Role.MANAGER] as const;
export const FINANCE_EDIT_ROLES = [Role.ADMIN, Role.ACCOUNTANT] as const;
export const FINANCE_RECEIVE_ROLES = [Role.ADMIN, Role.ACCOUNTANT, Role.MANAGER] as const;

/* ------------------------------------------------------------------ FIFO taqsimlash */

export interface OpenOrder {
  orderId: string;
  /** To'lanmagan qoldiq (> 0). */
  due: number;
}

export interface Allocation {
  orderId: string;
  amount: number;
}

/**
 * To'lovni eng eski qarzdan boshlab taqsimlaydi (docs/10 §A2). `open` — eskidan yangiga.
 * Ortib qolgan summa — avans (`unallocated`), magazin balansida musbat qoladi.
 */
export function allocateFifo(
  open: readonly OpenOrder[],
  amount: number,
): { allocations: Allocation[]; unallocated: number } {
  let left = amount;
  const allocations: Allocation[] = [];
  for (const o of open) {
    if (left <= 0) break;
    if (o.due <= 0) continue;
    const take = Math.min(o.due, left);
    allocations.push({ orderId: o.orderId, amount: take });
    left -= take;
  }
  return { allocations, unallocated: left };
}

export type ManualAllocationError = 'UNKNOWN_ORDER' | 'OVER_DUE' | 'OVER_AMOUNT' | 'DUPLICATE';

/** Qo'lda taqsimlashni tekshiradi: buyurtma ochiq, qoldiqdan oshmaydi, jami ≤ to'lov. */
export function checkManualAllocation(
  open: readonly OpenOrder[],
  items: readonly Allocation[],
  amount: number,
): ManualAllocationError | null {
  const byId = new Map(open.map((o) => [o.orderId, o.due]));
  const seen = new Set<string>();
  let sum = 0;
  for (const it of items) {
    if (seen.has(it.orderId)) return 'DUPLICATE';
    seen.add(it.orderId);
    const due = byId.get(it.orderId);
    if (due === undefined) return 'UNKNOWN_ORDER';
    if (it.amount > due) return 'OVER_DUE';
    sum += it.amount;
  }
  return sum > amount ? 'OVER_AMOUNT' : null;
}

/** To'lov holati: to'langan summa bo'yicha. */
export function paymentStatusOf(total: number, paid: number): 'UNPAID' | 'PARTIAL' | 'PAID' {
  if (paid >= total) return 'PAID';
  return paid > 0 ? 'PARTIAL' : 'UNPAID';
}

/** Magazin qarzi (balans manfiy bo'lsa — moduli). */
export function debtOf(balance: number): number {
  return balance < 0 ? -balance : 0;
}

/* ------------------------------------------------------------------ davr */

export const FINANCE_PERIODS = ['today', 'week', 'month', 'quarter', 'custom'] as const;
export type FinancePeriod = (typeof FINANCE_PERIODS)[number];

export const isoDaySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Sana YYYY-MM-DD');

export const financeRangeQuerySchema = z.object({
  from: isoDaySchema.optional(),
  to: isoDaySchema.optional(),
});
export type FinanceRangeQuery = z.infer<typeof financeRangeQuerySchema>;

/* ------------------------------------------------------------------ sozlamalar */

export const financeSettingsSchema = z.object({
  /** To'lov muddati (kun): yetkazilgandan shuncha kun o'tsa — "muddati o'tgan". */
  creditTermDays: z.number().int().min(1).max(365),
  /** Qarz shuncha kundan eski bo'lsa "Qarzga" yopiladi; null — o'chiq (docs/10 §A3). */
  creditBlockDays: z.number().int().min(1).max(365).nullable(),
});
export type FinanceSettings = z.infer<typeof financeSettingsSchema>;
export const DEFAULT_FINANCE_SETTINGS: FinanceSettings = {
  creditTermDays: 14,
  creditBlockDays: null,
};

/* ------------------------------------------------------------------ kassalar */

export const cashAccountSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  type: z.enum(CASH_ACCOUNT_TYPES),
  isActive: z.boolean(),
  /** Joriy qoldiq (manfiy bo'lishi mumkin emas — server tekshiradi). */
  balance: z.number().int(),
});
export type CashAccount = z.infer<typeof cashAccountSchema>;

export const cashAccountInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  type: z.enum(CASH_ACCOUNT_TYPES),
});
export const cashAccountPatchSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    isActive: z.boolean(),
  })
  .partial();

export const cashMovementSchema = z.object({
  id: z.number().int().positive(),
  accountId: z.number().int().positive(),
  accountName: z.string(),
  type: z.enum(CASH_MOVEMENT_TYPES),
  /** + kirim / − chiqim. */
  amount: z.number().int(),
  note: z.string().nullable(),
  /** Bog'langan narsa: magazin nomi, xarajat kategoriyasi, reys... */
  ref: z.string().nullable(),
  createdByName: z.string().nullable(),
  createdAt: z.string(),
});
export type CashMovement = z.infer<typeof cashMovementSchema>;

export const cashMovementQuerySchema = financeRangeQuerySchema.extend({
  accountId: z.coerce.number().int().positive().optional(),
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const cashMovementListSchema = z.object({
  items: z.array(cashMovementSchema),
  nextBefore: z.number().int().nullable(),
});

export const cashTransferInputSchema = z
  .object({
    fromId: z.number().int().positive(),
    toId: z.number().int().positive(),
    amount: moneySchema.min(1),
    note: z.string().trim().max(255).optional(),
  })
  .refine((v) => v.fromId !== v.toId, { error: 'Kassalar bir xil', path: ['toId'] });

export const cashClosingPreviewSchema = z.object({
  accountId: z.number().int().positive(),
  date: isoDaySchema,
  opening: z.number().int(),
  totalIn: z.number().int(),
  totalOut: z.number().int(),
  closing: z.number().int(),
  closed: z.boolean(),
});
export type CashClosingPreview = z.infer<typeof cashClosingPreviewSchema>;

export const cashClosingSchema = cashClosingPreviewSchema.extend({
  id: z.number().int().positive(),
  accountName: z.string(),
  counted: z.number().int(),
  diff: z.number().int(),
  note: z.string().nullable(),
  closedByName: z.string().nullable(),
  createdAt: z.string(),
});
export type CashClosing = z.infer<typeof cashClosingSchema>;

export const cashClosingInputSchema = z.object({
  accountId: z.number().int().positive(),
  date: isoDaySchema,
  /** Sanab chiqilgan haqiqiy summa. */
  counted: z.number().int().min(0),
  note: z.string().trim().max(255).optional(),
});

/** Kuryer qo'lidagi naqd — reys bo'yicha (docs/10 §A4). */
export const courierCashTripSchema = z.object({
  tripId: z.string(),
  courierName: z.string(),
  date: isoDaySchema,
  orders: z.number().int(),
  expected: moneySchema,
});
export type CourierCashTrip = z.infer<typeof courierCashTripSchema>;

export const handoverInputSchema = z.object({
  /** Haqiqatda qabul qilingan summa (bo'lmasa — kutilgan). */
  counted: moneySchema.optional(),
  accountId: z.number().int().positive().optional(),
  note: z.string().trim().max(255).optional(),
});

/* ------------------------------------------------------------------ B64: xodimlar naqdi va qarzi */

/** Kuryerdan boshqa xodim (agent, omborchi ...) qo'lidagi, kassaga topshirilmagan naqd. */
export const staffCashHolderSchema = z.object({
  userId: z.string(),
  name: z.string(),
  role: z.string(),
  expected: moneySchema,
  /** Nechta to'lov (buyurtmada olingan / qarzdan). */
  entries: z.number().int(),
  since: z.string(),
});
export type StaffCashHolder = z.infer<typeof staffCashHolderSchema>;

export const staffDebtItemSchema = z.object({
  id: z.string(),
  amount: moneySchema,
  paid: moneySchema,
  note: z.string(),
  createdAt: z.string(),
});

/** Xodim qarzi (naqd topshirishda kam bergan). `outstanding` — qolgan qarz. */
export const staffDebtSchema = z.object({
  userId: z.string(),
  name: z.string(),
  role: z.string(),
  outstanding: moneySchema,
  items: z.array(staffDebtItemSchema),
});
export type StaffDebt = z.infer<typeof staffDebtSchema>;

export const staffDebtPayInputSchema = z.object({
  amount: moneySchema.min(1),
  accountId: z.number().int().positive().optional(),
  note: z.string().trim().max(255).optional(),
});
export type StaffDebtPayInput = z.infer<typeof staffDebtPayInputSchema>;

/* ------------------------------------------------------------------ to'lovlar */

/** `z.union` (discriminatedUnion emas): u admin asosiy bundle’ini 0,7 KB ga og‘irlashtiradi. */
export const allocationInputSchema = z.union([
  z.object({ mode: z.literal('FIFO') }),
  z.object({
    mode: z.literal('MANUAL'),
    items: z.array(z.object({ orderId: z.string().min(1), amount: moneySchema.min(1) })).max(100),
  }),
]);

export const paymentInputSchema = z.object({
  shopId: z.string().min(1),
  amount: moneySchema.min(1),
  method: z.enum(RECEIVE_METHODS),
  accountId: z.number().int().positive(),
  note: z.string().trim().max(255).optional(),
  allocation: allocationInputSchema.default({ mode: 'FIFO' }),
});
export type PaymentInput = z.input<typeof paymentInputSchema>;

export const paymentReverseInputSchema = z.object({
  reason: z.string().trim().min(3, 'Sababni yozing').max(255),
});

export const paymentSchema = z.object({
  id: z.number().int().positive(),
  shopId: z.string(),
  shopName: z.string(),
  amount: z.number().int(),
  /** null — kuryer yetkazishda olgan naqd. */
  method: z.enum(RECEIVE_METHODS),
  accountName: z.string().nullable(),
  orders: z.array(z.string()),
  note: z.string().nullable(),
  createdByName: z.string().nullable(),
  createdAt: z.string(),
  /** Kuryer orqali (buyurtma topshirilganda) — storno qilinmaydi. */
  viaCourier: z.boolean(),
  reversed: z.boolean(),
  reverseReason: z.string().nullable(),
});
export type Payment = z.infer<typeof paymentSchema>;

export const paymentListQuerySchema = financeRangeQuerySchema.extend({
  shopId: z.string().optional(),
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const paymentListSchema = z.object({
  items: z.array(paymentSchema),
  nextBefore: z.number().int().nullable(),
  total: z.number().int(),
});

export const paymentResultSchema = z.object({
  payment: paymentSchema,
  debt: moneySchema,
  advance: moneySchema,
});

export const openOrderSchema = z.object({
  id: z.string(),
  number: z.string(),
  deliveredAt: z.string().nullable(),
  total: moneySchema,
  paid: moneySchema,
  due: moneySchema,
});
export type OpenOrderRow = z.infer<typeof openOrderSchema>;

export const shopDebtSchema = z.object({
  shopId: z.string(),
  shopName: z.string(),
  debt: moneySchema,
  advance: moneySchema,
  creditLimit: moneySchema,
  creditBlocked: z.boolean(),
  openOrders: z.array(openOrderSchema),
});
export type ShopDebt = z.infer<typeof shopDebtSchema>;

/* ------------------------------------------------------------------ qarzdorlar */

export const DEBTOR_FILTERS = ['all', 'overdue', 'overLimit', 'blocked'] as const;
export type DebtorFilter = (typeof DEBTOR_FILTERS)[number];

export const debtorQuerySchema = z.object({
  filter: z.enum(DEBTOR_FILTERS).default('all'),
  q: z.string().trim().max(80).optional(),
  region: z.string().trim().max(60).optional(),
});

export const debtorSchema = z.object({
  shopId: z.string(),
  shopName: z.string(),
  ownerName: z.string(),
  phone: z.string(),
  region: z.string(),
  district: z.string(),
  agentName: z.string().nullable(),
  debt: moneySchema,
  creditLimit: moneySchema,
  creditBlocked: z.boolean(),
  /** Eng eski to'lanmagan buyurtma yetkazilgan vaqt. */
  oldestDueAt: z.string().nullable(),
  oldestDays: z.number().int().nullable(),
  lastPaymentAt: z.string().nullable(),
  overdue: z.boolean(),
  overLimit: z.boolean(),
});
export type Debtor = z.infer<typeof debtorSchema>;

export const debtorListSchema = z.object({
  items: z.array(debtorSchema),
  totalDebt: moneySchema,
  overdueDebt: moneySchema,
});

export const debtorLimitInputSchema = z
  .object({ creditLimit: moneySchema, creditBlocked: z.boolean() })
  .partial();

export const debtorRemindResultSchema = z.object({ sent: z.number().int() });

/* ------------------------------------------------------------------ xarajatlar */

export const expenseCategorySchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  icon: z.enum(EXPENSE_ICONS),
  isActive: z.boolean(),
});
export type ExpenseCategory = z.infer<typeof expenseCategorySchema>;

export const expenseCategoryInputSchema = z.object({
  name: z.string().trim().min(2).max(60),
  icon: z.enum(EXPENSE_ICONS).default('circle'),
});
export const expenseCategoryPatchSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    icon: z.enum(EXPENSE_ICONS),
    isActive: z.boolean(),
  })
  .partial();

export const expenseSchema = z.object({
  id: z.number().int().positive(),
  categoryId: z.number().int().positive(),
  categoryName: z.string(),
  icon: z.enum(EXPENSE_ICONS),
  accountId: z.number().int().positive(),
  accountName: z.string(),
  amount: moneySchema,
  spentAt: isoDaySchema,
  note: z.string().nullable(),
  receiptUrl: z.string().nullable(),
  createdByName: z.string().nullable(),
  createdAt: z.string(),
  cancelled: z.boolean(),
});
export type Expense = z.infer<typeof expenseSchema>;

export const expenseInputSchema = z.object({
  categoryId: z.number().int().positive(),
  accountId: z.number().int().positive(),
  amount: moneySchema.min(1),
  spentAt: isoDaySchema,
  note: z.string().trim().max(255).optional(),
  /** `POST /admin/expenses/receipt` qaytargan kalit. */
  receiptKey: z
    .string()
    .regex(/^expenses\/[0-9A-HJKMNP-TV-Z]{26}\.(webp|jpg|png)$/)
    .optional(),
});

export const expenseQuerySchema = financeRangeQuerySchema.extend({
  categoryId: z.coerce.number().int().positive().optional(),
});

export const expenseListSchema = z.object({
  items: z.array(expenseSchema),
  total: moneySchema,
  byCategory: z.array(
    z.object({
      categoryId: z.number().int(),
      name: z.string(),
      icon: z.enum(EXPENSE_ICONS),
      amount: moneySchema,
      prevAmount: moneySchema,
    }),
  ),
});

export const expenseCancelInputSchema = z.object({
  reason: z.string().trim().min(3).max(255),
});

/* ------------------------------------------------------------------ umumiy (dashboard) */

export const financeOverviewSchema = z.object({
  from: isoDaySchema,
  to: isoDaySchema,
  kpi: z.object({
    /** Davrda yetkazilgan buyurtmalar summasi. */
    revenue: moneySchema,
    /** Davrda qabul qilingan to'lovlar (storno chegirilgan). */
    paid: moneySchema,
    debtTotal: moneySchema,
    overdueDebt: moneySchema,
    cashOnHand: z.number().int(),
    courierHolding: moneySchema,
    /** Davr sof natijasi: to'lovlar emas — tushum − tannarx − xarajat; tannarx yo'q bo'lsa null. */
    net: z.number().int().nullable(),
  }),
  series: z.array(
    z.object({
      date: isoDaySchema,
      revenue: moneySchema,
      paid: moneySchema,
      /** Kun oxiridagi sof debitorlik (barcha magazinlar). */
      receivable: z.number().int(),
    }),
  ),
  aging: z.array(
    z.object({ bucket: z.enum(AGING_BUCKETS), amount: moneySchema, shops: z.number().int() }),
  ),
  methods: z.array(z.object({ method: z.enum(RECEIVE_METHODS), amount: moneySchema })),
  topDebtors: z.array(z.object({ shopId: z.string(), shopName: z.string(), debt: moneySchema })),
});
export type FinanceOverview = z.infer<typeof financeOverviewSchema>;

/* ------------------------------------------------------------------ foyda */

export const profitSchema = z.object({
  from: isoDaySchema,
  to: isoDaySchema,
  revenue: moneySchema,
  discounts: moneySchema,
  /** Tannarx — hamma sotilgan mahsulotda `cost_price` bo'lsa; aks holda null (taxmin qilinmaydi). */
  cost: moneySchema.nullable(),
  gross: z.number().int().nullable(),
  expenses: moneySchema,
  net: z.number().int().nullable(),
  costMissing: z.array(z.object({ productId: z.string(), name: z.string() })),
  byProduct: z.array(
    z.object({
      productId: z.string(),
      name: z.string(),
      flavor: z.string(),
      packs: z.number().int(),
      revenue: moneySchema,
      cost: moneySchema.nullable(),
      margin: z.number().int().nullable(),
    }),
  ),
  byAgent: z.array(
    z.object({
      agentId: z.string().nullable(),
      name: z.string(),
      orders: z.number().int(),
      revenue: moneySchema,
      paid: moneySchema,
    }),
  ),
});
export type Profit = z.infer<typeof profitSchema>;

/* ------------------------------------------------------------------ akt-sverka */

export const RECONCILIATION_KINDS = ['ORDER', 'PAYMENT', 'REVERSAL', 'ADJUSTMENT'] as const;

export const reconciliationQuerySchema = z.object({
  from: isoDaySchema,
  to: isoDaySchema,
});

export const reconciliationSchema = z.object({
  shop: z.object({ id: z.string(), name: z.string(), ownerName: z.string(), phone: z.string() }),
  from: isoDaySchema,
  to: isoDaySchema,
  /** Davr boshidagi qoldiq: − qarz, + avans. */
  opening: z.number().int(),
  rows: z.array(
    z.object({
      date: z.string(),
      kind: z.enum(RECONCILIATION_KINDS),
      ref: z.string(),
      /** Qarz (buyurtma) — musbat son. */
      debit: moneySchema,
      /** To'lov — musbat son. */
      credit: moneySchema,
      balance: z.number().int(),
    }),
  ),
  totalDebit: moneySchema,
  totalCredit: moneySchema,
  closing: z.number().int(),
});
export type Reconciliation = z.infer<typeof reconciliationSchema>;

/** Akt-sverka satrlarini hisoblaydi: boshlang'ich qoldiqdan yozuvlar bo'yicha. */
export function buildReconciliationRows(
  opening: number,
  entries: readonly {
    date: string;
    kind: Reconciliation['rows'][number]['kind'];
    ref: string;
    amount: number;
  }[],
): Pick<Reconciliation, 'rows' | 'totalDebit' | 'totalCredit' | 'closing'> {
  let balance = opening;
  let totalDebit = 0;
  let totalCredit = 0;
  const rows = entries.map((e) => {
    balance += e.amount;
    const debit = e.amount < 0 ? -e.amount : 0;
    const credit = e.amount > 0 ? e.amount : 0;
    totalDebit += debit;
    totalCredit += credit;
    return { date: e.date, kind: e.kind, ref: e.ref, debit, credit, balance };
  });
  return { rows, totalDebit, totalCredit, closing: balance };
}

/* ------------------------------------------------------------------ magazin moliyasi (Diler) */

export const shopFinanceSchema = z.object({
  debt: moneySchema,
  advance: moneySchema,
  creditLimit: moneySchema,
  available: moneySchema,
  creditBlocked: z.boolean(),
  rows: z.array(
    z.object({
      date: z.string(),
      kind: z.enum(RECONCILIATION_KINDS),
      ref: z.string(),
      amount: z.number().int(),
    }),
  ),
});
export type ShopFinance = z.infer<typeof shopFinanceSchema>;

/* ------------------------------------------------------------------ hisobotlar */

export const FINANCE_REPORTS = [
  'cash-daily',
  'revenue',
  'shops',
  'aging',
  'expenses',
  'courier-cash',
  'profit',
] as const;
export type FinanceReport = (typeof FINANCE_REPORTS)[number];

export const financeReportQuerySchema = financeRangeQuerySchema.extend({
  format: z.enum(['pdf', 'xlsx']).default('xlsx'),
});
