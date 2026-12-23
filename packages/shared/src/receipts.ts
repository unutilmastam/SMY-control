import { z } from 'zod';
import { moneySchema } from './catalog';
import { ORDER_STATUS_VALUES, PAYMENT_METHODS } from './enums';
import { receiptCodeSchema } from './orders';

/**
 * Cheklar (docs/14) — fiskal emas. Snapshot yaratilganda muzlatiladi (keyin o'zgarmaydi).
 */
export const RECEIPT_KINDS = ['ORDER', 'DELIVERY'] as const;
export type ReceiptKind = (typeof RECEIPT_KINDS)[number];

export const RECEIPT_METHODS = ['SHARE_IMAGE', 'LINK', 'BT_PRINTER', 'PDF'] as const;
export type ReceiptMethod = (typeof RECEIPT_METHODS)[number];

export const RECEIPT_WIDTHS = [58, 80] as const;
export type ReceiptWidth = (typeof RECEIPT_WIDTHS)[number];

export const receiptLineSchema = z.object({
  name: z.string(),
  qtyPacks: z.number().int(),
  /** Blokdan ortiq dona (eski cheklarda yo'q → 0). */
  qtyLoose: z.number().int().default(0),
  packSize: z.number().int(),
  unitPrice: moneySchema,
  lineTotal: moneySchema,
});
export type ReceiptLine = z.infer<typeof receiptLineSchema>;

export const receiptSnapshotSchema = z.object({
  kind: z.enum(RECEIPT_KINDS),
  orderNumber: z.string(),
  /** ISO vaqt (chek yaratilgan payt). */
  issuedAt: z.string(),
  company: z.object({ name: z.string(), phone: z.string().nullable() }),
  shop: z.object({
    name: z.string(),
    ownerFullName: z.string(),
    addressText: z.string(),
  }),
  lines: z.array(receiptLineSchema),
  totalPacks: z.number().int(),
  totalPieces: z.number().int(),
  total: moneySchema,
  paymentMethod: z.enum(PAYMENT_METHODS),
  deliveryDate: z.string(),
  deliverySlot: z.string(),
  agentName: z.string().nullable(),
  courierName: z.string().nullable(),
  /** Yetkazish chekida (B12): olingan naqd, qarz qoldig'i, qabul qilgan. */
  cashCollected: moneySchema.nullable(),
  debtAfter: moneySchema.nullable(),
  receivedBy: z.string().nullable(),
  footerText: z.string(),
});
export type ReceiptSnapshot = z.infer<typeof receiptSnapshotSchema>;

export const receiptSchema = z.object({
  id: z.string(),
  kind: z.enum(RECEIPT_KINDS),
  code: receiptCodeSchema,
  /** Ommaviy havola yo'li: `/c/<code>` (domen frontendda qo'shiladi). */
  path: z.string(),
  snapshot: receiptSnapshotSchema,
  createdAt: z.string(),
});
export type Receipt = z.infer<typeof receiptSchema>;

export const receiptCreateSchema = z.object({ kind: z.enum(RECEIPT_KINDS) });
export const receiptPrintedSchema = z.object({ method: z.enum(RECEIPT_METHODS) });

/** GET /public/receipts/:code — faqat chek va (yo'lda bo'lsa) holat. */
export const publicReceiptSchema = z.object({
  snapshot: receiptSnapshotSchema,
  status: z.enum(ORDER_STATUS_VALUES),
});
export type PublicReceipt = z.infer<typeof publicReceiptSchema>;

export const RECEIPT_NOT_FISCAL = 'Fiskal chek emas · Ma‘lumot uchun';

export function receiptPath(code: string): string {
  return `/c/${code}`;
}

/** Admin → Tizim sozlamalari → Cheklar (docs/14 §5). */
export const receiptSettingsSchema = z.object({
  enabledAgent: z.boolean(),
  enabledCourier: z.boolean(),
  /** Chek sarlavhasidagi telefon; bo'sh — ko'rsatilmaydi. */
  phone: z.string().trim().max(30),
  footerText: z.string().trim().max(120),
  defaultWidth: z.union([z.literal(58), z.literal(80)]),
});
export type ReceiptSettings = z.infer<typeof receiptSettingsSchema>;
export const receiptSettingsPatchSchema = receiptSettingsSchema.partial();
export type ReceiptSettingsPatch = z.input<typeof receiptSettingsPatchSchema>;
