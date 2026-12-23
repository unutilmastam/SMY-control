/**
 * B77: nakladnoylar — tartib raqami (1, 2, 3 ...), qidirish va zavod direktori uchun reestr.
 */
import { z } from 'zod';
import { ORDER_STATUS_VALUES } from './enums';
import { isoDaySchema } from './finance';
import { measureUnitSchema } from './catalog';

const money = z.number().int();

export const invoiceListQuerySchema = z.object({
  /** Raqam (12) — shu raqamdagi nakladnoy; matn — magazin nomi yoki buyurtma raqami. */
  q: z.string().trim().max(60).optional(),
  /** Sahifalash: shu raqamdan kichiklari. */
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
export type InvoiceListQuery = z.infer<typeof invoiceListQuerySchema>;

export const invoiceListItemSchema = z.object({
  orderId: z.string(),
  invoiceNo: z.number().int(),
  number: z.string(),
  createdAt: z.string(),
  shopName: z.string(),
  agentName: z.string().nullable(),
  packs: z.number().int(),
  total: money,
  status: z.enum(ORDER_STATUS_VALUES),
});
export type InvoiceListItem = z.infer<typeof invoiceListItemSchema>;

export const invoiceListSchema = z.object({
  items: z.array(invoiceListItemSchema),
  /** Keyingi sahifa uchun `before` (yo'q bo'lsa — oxiri). */
  next: z.number().int().nullable(),
});
export type InvoiceList = z.infer<typeof invoiceListSchema>;

/** Reestr davri — eng ko'pi bilan 366 kun. */
export const INVOICE_REGISTER_MAX_DAYS = 366;

export const invoiceRegisterQuerySchema = z
  .object({
    from: isoDaySchema,
    to: isoDaySchema,
    format: z.enum(['json', 'xlsx', 'pdf']).default('json'),
  })
  .refine((q) => q.from <= q.to, { error: 'Sana oralig‘i noto‘g‘ri', path: ['to'] })
  .refine(
    (q) =>
      (Date.parse(`${q.to}T00:00:00Z`) - Date.parse(`${q.from}T00:00:00Z`)) / 86_400_000 <
      INVOICE_REGISTER_MAX_DAYS,
    { error: 'Davr 1 yildan oshmasin', path: ['from'] },
  );
export type InvoiceRegisterQuery = z.infer<typeof invoiceRegisterQuerySchema>;

export const invoiceRegisterSchema = z.object({
  from: isoDaySchema,
  to: isoDaySchema,
  invoices: z.array(invoiceListItemSchema),
  /** Mahsulot bo'yicha jami (ta'm × hajm). */
  products: z.array(
    z.object({
      productId: z.string(),
      name: z.string(),
      volumeMl: z.number().int(),
      measureUnit: measureUnitSchema,
      packs: z.number().int(),
      loose: z.number().int(),
      bonusPacks: z.number().int(),
      sum: money,
    }),
  ),
  totals: z.object({
    invoices: z.number().int(),
    shops: z.number().int(),
    packs: z.number().int(),
    discount: money,
    sum: money,
  }),
});
export type InvoiceRegister = z.infer<typeof invoiceRegisterSchema>;

/** Reestrga kirmaydigan holatlar (bekor qilingan / rad etilgan). */
export const INVOICE_REGISTER_EXCLUDED = ['REJECTED', 'CANCELLED'] as const;

/* ------------------------------------------------------------------ B89: bonuslar */

/** B89: berilgan bonuslar reestri — davr (oy) bo'yicha, `format=json|xlsx|pdf`. */
export const bonusReportQuerySchema = invoiceRegisterQuerySchema;
export type BonusReportQuery = InvoiceRegisterQuery;

export const bonusReportOrderSchema = z.object({
  orderId: z.string(),
  invoiceNo: z.number().int().nullable(),
  number: z.string(),
  createdAt: z.string(),
  shopName: z.string(),
  agentName: z.string().nullable(),
  status: z.enum(ORDER_STATUS_VALUES),
  /** Shu buyurtmadagi jami bonus bloklar. */
  packs: z.number().int(),
  lines: z.array(
    z.object({
      productId: z.string(),
      name: z.string(),
      volumeMl: z.number().int(),
      measureUnit: measureUnitSchema,
      packs: z.number().int(),
      /** B91: bir blok narxi (shu buyurtmadagi pullik qatordan; topilmasa 0). */
      unitPrice: money,
      /** B91: bonus qiymati = blok × narx (bepul berilgan mahsulot summasi). */
      value: money,
    }),
  ),
  /** B91: shu buyurtma bonusining jami qiymati. */
  value: money,
});
export type BonusReportOrder = z.infer<typeof bonusReportOrderSchema>;

export const bonusReportSchema = z.object({
  from: isoDaySchema,
  to: isoDaySchema,
  orders: z.array(bonusReportOrderSchema),
  /** Mahsulot bo'yicha jami bonus bloklar. */
  products: z.array(
    z.object({
      productId: z.string(),
      name: z.string(),
      volumeMl: z.number().int(),
      measureUnit: measureUnitSchema,
      packs: z.number().int(),
      orders: z.number().int(),
      value: money,
    }),
  ),
  totals: z.object({
    orders: z.number().int(),
    shops: z.number().int(),
    packs: z.number().int(),
    value: money,
  }),
});
export type BonusReport = z.infer<typeof bonusReportSchema>;
