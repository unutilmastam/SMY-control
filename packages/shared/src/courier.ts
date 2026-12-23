import { z } from 'zod';
import { measureUnitSchema, moneySchema } from './catalog';
import { ORDER_STATUS_VALUES, PAYMENT_METHODS, PAYMENT_STATUSES } from './enums';
import { latSchema, lngSchema } from './shops';

/**
 * Kuryer ilovasi (B14, docs/02 §4.5, docs/06 §4): topshiriqlar, yetkazish, kassa.
 * Holat o'zgarishi order-machine orqali (`POST /orders/:id/transition`) — bu yerda faqat
 * kuryerga xos ma'lumot shakllari.
 */

/** "Yetkazilmadi" sabablari (docs/02 §4.5). `OTHER` — izoh majburiy. */
export const FAIL_REASONS = ['CLOSED', 'NO_ANSWER', 'REFUSED', 'WRONG_ADDRESS', 'OTHER'] as const;
export type FailReason = (typeof FAIL_REASONS)[number];

/** Imzo talabi (admin sozlamasi `courier_signature_mode`). */
export const SIGNATURE_MODES = ['off', 'optional', 'required'] as const;
export type SignatureMode = (typeof SIGNATURE_MODES)[number];

/** Kuryer sozlamalari (admin): migratsiya `INSERT IGNORE` bilan yozadi. */
export const COURIER_SETTING_DEFAULTS = {
  /** true — "Qabul qilish" darhol "Yo'lga chiqdim" ham (bitta qadam, docs/02 §4.5). */
  courier_accept_is_departure: false,
  courier_signature_mode: 'optional',
  /** true — "Topshirdim" da rasm majburiy. */
  courier_photo_required: false,
} as const;

export const courierConfigSchema = z.object({
  acceptIsDeparture: z.boolean(),
  signatureMode: z.enum(SIGNATURE_MODES),
  photoRequired: z.boolean(),
  /** Admin yetkazish chekini yoqqanmi (docs/14). */
  receiptEnabled: z.boolean(),
});
export type CourierConfig = z.infer<typeof courierConfigSchema>;

/** Kuryer ko'radigan holatlar (faol). */
export const COURIER_ACTIVE_STATUSES = ['ASSIGNED', 'ACCEPTED', 'ON_THE_WAY'] as const;

/** Taxminiy og'irlik: litr ≈ kg + idish/blok 8%. */
export function estimateWeightKg(lines: readonly { volumeMl: number; pieces: number }[]): number {
  const litres = lines.reduce((s, l) => s + (l.volumeMl * l.pieces) / 1000, 0);
  return Math.round(litres * 1.08);
}

/** Olinadigan naqd: faqat CASH va hali to'lanmagan qismi. */
export function cashToCollect(o: {
  paymentMethod: string;
  total: number;
  paidAmount: number;
}): number {
  return o.paymentMethod === 'CASH' ? Math.max(o.total - o.paidAmount, 0) : 0;
}

/* ------------------------------------------------------------------ topshiriq */

export const courierTaskSchema = z.object({
  id: z.string(),
  number: z.string(),
  status: z.enum(ORDER_STATUS_VALUES),
  shopName: z.string(),
  ownerFullName: z.string(),
  ownerPhone: z.string(),
  addressText: z.string(),
  landmark: z.string().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  deliveryDate: z.string(),
  deliverySlot: z.string(),
  /** Yetkazish oralig'i o'tib ketgan (Toshkent vaqti). */
  late: z.boolean(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  paymentStatus: z.enum(PAYMENT_STATUSES),
  total: moneySchema,
  cashToCollect: moneySchema,
  totalPacks: z.number().int(),
  totalPieces: z.number().int(),
  weightKg: z.number().int(),
  agentName: z.string().nullable(),
  agentPhone: z.string().nullable(),
  comment: z.string().nullable(),
  version: z.number().int(),
  /** Mahsulot rasmlari (200px, ko'pi bilan 3 ta) — ro'yxat kartasidagi kichik rasmlar. */
  thumbs: z.array(z.string()).default([]),
});
export type CourierTask = z.infer<typeof courierTaskSchema>;

export const courierTaskItemSchema = z.object({
  productId: z.string(),
  name: z.string(),
  volumeMl: z.number().int(),
  measureUnit: measureUnitSchema.default('ml'),
  imageUrl: z.string(),
  qtyPacks: z.number().int(),
  qtyLoose: z.number().int().default(0),
  packSize: z.number().int(),
  unitPrice: moneySchema,
  /** B75: bonus (bepul) qatori. */
  isBonus: z.boolean().optional(),
});
export type CourierTaskItem = z.infer<typeof courierTaskItemSchema>;

export const courierTaskDetailSchema = courierTaskSchema.extend({
  items: z.array(courierTaskItemSchema),
  allowedTransitions: z.array(z.enum(ORDER_STATUS_VALUES)),
  /** Shu buyurtmaga yaratilgan yetkazish cheki kodi (bo'lsa). */
  deliveredAt: z.string().nullable(),
  cashCollected: moneySchema.nullable(),
  failReason: z.string().nullable(),
});
export type CourierTaskDetail = z.infer<typeof courierTaskDetailSchema>;

export const courierTasksSchema = z.object({
  items: z.array(courierTaskSchema),
  courierStatus: z.enum(['FREE', 'BUSY', 'OFF']),
  config: courierConfigSchema,
  /** Bugun qo'ldagi naqd (topshirilmagan). */
  cashOnHand: moneySchema,
  /** Kuzatuvga rozilik berilganmi ("Ishdaman" dan oldin bir marta). */
  trackingConsent: z.boolean(),
  serverTime: z.string(),
  /**
   * B29: oxirgi 7 kun (bugun — oxirgisi, Toshkent kuni) — yetkazilgan buyurtmalar soni va
   * yig'ilgan naqd. Bosh sahifadagi "Kunlik statistika". Eski server — bo'sh.
   */
  week: z
    .array(z.object({ date: z.string(), delivered: z.number().int().min(0), cash: moneySchema }))
    .default([]),
});
export type CourierTasks = z.infer<typeof courierTasksSchema>;

/* ------------------------------------------------------------------ o'tish ma'lumoti */

/** Kuryer o'tishlariga qo'shiladigan joylashuv (ixtiyoriy — ruxsat berilmasa ham ishlaydi). */
export const courierGeoSchema = z.object({
  lat: latSchema,
  lng: lngSchema,
  accuracyM: z.number().min(0).max(100_000).optional(),
});
export type CourierGeo = z.input<typeof courierGeoSchema>;

/**
 * `DELIVERED` — qator bo'yicha haqiqatda topshirilgan miqdor (kam bo'lsa — qolgani omborga
 * qaytadi). `units` — donada (yangi); `qty` — blokda (eski ilova / offline navbatdagi yozuvlar).
 */
export const deliveredLineSchema = z
  .object({
    productId: z.string().min(1),
    qty: z.number().int().min(0).max(100_000).optional(),
    units: z.number().int().min(0).max(10_000_000).optional(),
  })
  .refine((l) => l.qty !== undefined || l.units !== undefined, { error: 'miqdor yo‘q' });
export type DeliveredLine = z.input<typeof deliveredLineSchema>;

/* ------------------------------------------------------------------ kassa, tarix, holat */

export const courierCashSchema = z.object({
  date: z.string(),
  total: moneySchema,
  /** Adminga topshirilmagan qismi. */
  onHand: moneySchema,
  handedOver: z.boolean(),
  orders: z.array(
    z.object({
      id: z.string(),
      number: z.string(),
      shopName: z.string(),
      amount: moneySchema,
      expected: moneySchema,
      deliveredAt: z.string(),
      handedOver: z.boolean(),
    }),
  ),
});
export type CourierCash = z.infer<typeof courierCashSchema>;

export const courierHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

export const courierHistorySchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      number: z.string(),
      status: z.enum(ORDER_STATUS_VALUES),
      shopName: z.string(),
      addressText: z.string(),
      total: moneySchema,
      cashCollected: moneySchema.nullable(),
      paymentMethod: z.enum(PAYMENT_METHODS),
      at: z.string(),
      failReason: z.string().nullable(),
    }),
  ),
  page: z.number().int(),
  hasMore: z.boolean(),
});
export type CourierHistory = z.infer<typeof courierHistorySchema>;

export const courierStatusBodySchema = z.object({
  status: z.enum(['FREE', 'OFF']),
  /** "Ishdaman" birinchi marta: kuzatuv haqida ogohlantirishga rozilik (docs/11 §9). */
  consent: z.literal(true).optional(),
});
export type CourierStatusBody = z.infer<typeof courierStatusBodySchema>;

/** Rasm/imzo yuklash javobi. */
export const courierFileSchema = z.object({ key: z.string(), url: z.string() });

/** Yetkazish oynasi tugashiga qolgan daqiqa ("09:00-13:00" → 13:00, Toshkent = UTC+5). */
export function minutesUntilSlotEnd(date: string, slot: string, now: Date): number | null {
  const m = /-(\d{2}):(\d{2})$/.exec(slot);
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m || !d) return null;
  const endUtc = Date.UTC(
    Number(d[1]),
    Number(d[2]) - 1,
    Number(d[3]),
    Number(m[1]) - 5,
    Number(m[2]),
  );
  return Math.floor((endUtc - now.getTime()) / 60_000);
}

/** Kuryer kartasida qizil: faol buyurtmaning yetkazish oynasi tugagan. */
export function isCourierLate(
  o: { status: string; deliveryDate: string; deliverySlot: string },
  now: Date,
): boolean {
  if (!(COURIER_ACTIVE_STATUSES as readonly string[]).includes(o.status)) return false;
  const left = minutesUntilSlotEnd(o.deliveryDate, o.deliverySlot, now);
  return left !== null && left < 0;
}

export const courierCashQuerySchema = z.object({
  /** Toshkent kuni; bo'lmasa — bugun. */
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

/** Admin: reys naqdini kuryerdan qabul qildi. */
export const tripHandoverResultSchema = z.object({
  id: z.string(),
  cashTotal: moneySchema,
  handedOverAt: z.string(),
});
