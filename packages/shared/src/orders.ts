import { lineTotalOf, totalUnits } from './qty';
import { z } from 'zod';
import { BONUS_RULE_DEFAULT, bonusRuleSchema } from './bonus';
import { DISCOUNT_RULE_DEFAULT, discountRuleSchema } from './discount';
import { listResponseSchema, localizedNameSchema, measureUnitSchema, moneySchema } from './catalog';
import {
  ORDER_SOURCES,
  ORDER_STATUS_VALUES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  ROLE_VALUES,
} from './enums';
import { courierGeoSchema, deliveredLineSchema, FAIL_REASONS } from './courier';
import { latSchema, lngSchema, shopSchema, ulidSchema } from './shops';
import { addDays, tashkentDate, type CalendarDate } from './subscription';

/**
 * Diler buyurtmasi (docs/13 §5, §8, §9, §11; B10).
 * Pul — butun so'm; sana — `YYYY-MM-DD` (Toshkent); vaqt — ISO UTC.
 */

/* ------------------------------------------------------------------ sozlamalar */

/** Diler tanlay oladigan to'lov usullari (ONLINE — keyinroq). */
export const AGENT_PAYMENT_METHODS = ['CASH', 'CREDIT', 'TRANSFER'] as const;
export type AgentPaymentMethod = (typeof AGENT_PAYMENT_METHODS)[number];

/**
 * B40: agent buyurtma olayotganda magazindan hozir olgan pul (naqd yoki karta).
 * Qolgani — `paymentMethod` bo'yicha: CASH — kuryer oladi, CREDIT — qarz, TRANSFER — o'tkazma.
 */
export const PREPAY_METHODS = ['CASH', 'CARD'] as const;
export type PrepayMethod = (typeof PREPAY_METHODS)[number];
export const prepaidInputSchema = z.object({
  method: z.enum(PREPAY_METHODS),
  amount: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
});
export type PrepaidInput = z.infer<typeof prepaidInputSchema>;

/** Qolgan summa (≥ 0). */
export function restToPay(total: number, paid: number): number {
  return Math.max(total - paid, 0);
}

/** Bir buyurtmadagi eng ko'p qator va bir qatordagi eng ko'p blok. */
export const ORDER_MAX_LINES = 100;
export const ORDER_MAX_PACKS = 9_999;
/** Bitta qatorda dona (blokdan ortig'i, server blokka aylantiradi). */
export const ORDER_MAX_LOOSE = 9_999;
/** Yetkazish sanasi necha kun oldinga tanlanadi. */
export const DELIVERY_MAX_DAYS_AHEAD = 14;
/** Offline buyurtma necha soatdan keyin "eskirgan" hisoblanadi (narx muzlatish chegarasi). */
export const OFFLINE_ORDER_MAX_AGE_H = 72;

/** Offline narx qoidasi (docs/13 §9): "keshdagi narx muzlatilsin" yoki "joriy narx". */
export const OFFLINE_PRICE_POLICIES = ['current', 'cached'] as const;
export type OfflinePricePolicy = (typeof OFFLINE_PRICE_POLICIES)[number];

const slotSchema = z.string().regex(/^\d{2}:\d{2}-\d{2}:\d{2}$/);
const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'sana: YYYY-MM-DD');

/** Rasmiylashtirish uchun sozlamalar (GET /agent/config; offline keshda). */
export const agentConfigSchema = z.object({
  deliverySlots: z.array(slotSchema),
  /** "17:00" — shundan keyin "Bugun" tanlanmaydi. */
  orderCutoffTime: z.string().regex(/^\d{2}:\d{2}$/),
  /** 1 = dushanba … 7 = yakshanba. */
  workingDays: z.array(z.number().int().min(1).max(7)),
  minOrderAmount: moneySchema.nullable(),
  receiptEnabled: z.boolean(),
  receiptFooterText: z.string(),
  /** Chek qog'ozi kengligi (admin standarti, mm). */
  receiptWidth: z.union([z.literal(58), z.literal(80)]),
  offlinePricePolicy: z.enum(OFFLINE_PRICE_POLICIES),
  /** Tez izoh chiplari (docs/13 §5.4). */
  commentChips: z.array(z.string()),
  /** B75: bonus qoidasi (`enabled` — admin ruxsati). */
  // B82: eski (B75/B81) keshdagi ko'rinish — standart (o'chiq), keyingi yangilanishda tuzaladi.
  bonus: bonusRuleSchema.catch(BONUS_RULE_DEFAULT),
  /** B76: chegirma qoidasi (`enabled` — admin yoqqan). */
  discount: discountRuleSchema.default(DISCOUNT_RULE_DEFAULT),
});
export type AgentConfig = z.infer<typeof agentConfigSchema>;

/* ------------------------------------------------------------------ sana */

export function toIsoDay(d: CalendarDate): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(d.y)}-${pad(d.m)}-${pad(d.d)}`;
}

export function parseIsoDay(s: string): CalendarDate | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const date = { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  const back = new Date(Date.UTC(date.y, date.m - 1, date.d));
  if (back.getUTCMonth() !== date.m - 1 || back.getUTCDate() !== date.d) return null;
  return date;
}

/** ISO hafta kuni: 1 = dushanba … 7 = yakshanba. */
export function isoWeekday(d: CalendarDate): number {
  const w = new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay();
  return w === 0 ? 7 : w;
}

/** Toshkent vaqti bo'yicha "HH:MM" — `now` shu vaqtdan o'tganmi. */
export function isPastCutoff(now: Date, cutoff: string): boolean {
  const [h = 0, m = 0] = cutoff.split(':').map(Number);
  const t = new Date(now.getTime() + 5 * 60 * 60 * 1000);
  return t.getUTCHours() * 60 + t.getUTCMinutes() >= h * 60 + m;
}

export interface DeliveryDay {
  date: string;
  /** 0 — bugun, 1 — ertaga ... */
  offset: number;
  available: boolean;
  /** Mavjud emas sababi. */
  reason: 'cutoff' | 'dayOff' | null;
}

/** Yetkazish sanalari (bugundan `days` kun): qabul vaqti o'tgan bugun va dam olish kunlari o'chiq. */
export function deliveryDays(
  now: Date,
  cfg: Pick<AgentConfig, 'orderCutoffTime' | 'workingDays'>,
  days = DELIVERY_MAX_DAYS_AHEAD + 1,
): DeliveryDay[] {
  const today = tashkentDate(now);
  const pastCutoff = isPastCutoff(now, cfg.orderCutoffTime);
  return Array.from({ length: days }, (_, offset) => {
    const d = addDays(today, offset);
    const dayOff = cfg.workingDays.length > 0 && !cfg.workingDays.includes(isoWeekday(d));
    const reason = offset === 0 && pastCutoff ? 'cutoff' : dayOff ? 'dayOff' : null;
    return { date: toIsoDay(d), offset, available: reason === null, reason };
  });
}

/** Birinchi mavjud yetkazish kuni (standart tanlov). */
export function firstDeliveryDay(
  now: Date,
  cfg: Pick<AgentConfig, 'orderCutoffTime' | 'workingDays'>,
): string | null {
  return deliveryDays(now, cfg).find((d) => d.available)?.date ?? null;
}

/**
 * Server tekshiruvi: sana mavjudmi. Offline buyurtma uchun "bugun" qurilmadagi vaqt bo'yicha
 * (`offlineCreatedAt`) hisoblanadi, lekin o'tib ketgan sana qabul qilinmaydi.
 */
export function isDeliveryDayAllowed(
  date: string,
  now: Date,
  cfg: Pick<AgentConfig, 'orderCutoffTime' | 'workingDays'>,
  takenAt: Date = now,
): boolean {
  const today = toIsoDay(tashkentDate(now));
  if (date < today) return false;
  return deliveryDays(takenAt, cfg).some((d) => d.date === date && d.available);
}

/* ------------------------------------------------------------------ raqam va kod */

/** BRF-YYMMDD-NNNN (Toshkent sanasi, kunlik tartib raqami). */
export function formatOrderNumber(date: CalendarDate, seq: number): string {
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `BRF-${pad(date.y % 100)}${pad(date.m)}${pad(date.d)}-${pad(seq, 4)}`;
}

export const orderNumberSchema = z.string().regex(/^BRF-\d{6}-\d{4,}$/);

/** Ommaviy chek kodi: 10 belgi, Crockford base32 (I, L, O, U yo'q). */
export const receiptCodeSchema = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{10}$/);

/* ------------------------------------------------------------------ yaratish */

export const orderItemInputSchema = z
  .object({
    productId: z.string().min(1).max(40),
    /** Butun blok. */
    qtyPacks: z.number().int().min(0).max(ORDER_MAX_PACKS),
    /** Qo'shimcha dona (blokdan ortig'i; ≥ packSize bo'lsa server blokka aylantiradi). */
    qtyLoose: z.number().int().min(0).max(ORDER_MAX_LOOSE).default(0),
    /** Qurilmadagi (keshdagi) 1 blok narxi — narx farqini aniqlash uchun. */
    expectedUnitPrice: moneySchema.optional(),
  })
  .refine((i) => i.qtyPacks + i.qtyLoose > 0, { error: 'miqdor 0' });
export type OrderItemInput = z.infer<typeof orderItemInputSchema>;

const orderBodyBase = z.object({
  items: z
    .array(orderItemInputSchema)
    .min(1)
    .max(ORDER_MAX_LINES)
    .refine((items) => new Set(items.map((i) => i.productId)).size === items.length, {
      error: 'mahsulot takrorlangan',
    }),
  deliveryDate: isoDay,
  deliverySlot: slotSchema,
  paymentMethod: z.enum(AGENT_PAYMENT_METHODS),
  comment: z
    .string()
    .trim()
    .max(500)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
  /** B75: shu buyurtmaga bonus berilsinmi (miqdorni server hisoblaydi; admin ruxsati shart). */
  applyBonus: z.boolean().optional(),
  /** B81: "barcha mahsulot birga" usulida bonus qaysi mahsulotdan (bo'lmasa — eng ko'p olingani). */
  bonusProductId: z.string().min(1).max(40).optional(),
});

/**
 * POST /orders. `shopId` yoki `shopClientId` (offline yaratilgan magazin, docs/13 §9).
 * `clientId` (ULID) — idempotentlik kaliti: ikki marta yuborilsa ham bitta buyurtma.
 */
export const orderCreateSchema = orderBodyBase
  .extend({
    clientId: ulidSchema,
    shopId: z.string().min(1).max(40).optional(),
    shopClientId: ulidSchema.optional(),
    createdLat: latSchema.optional(),
    createdLng: lngSchema.optional(),
    /** Qurilmada olingan haqiqiy vaqt (offline). */
    offlineCreatedAt: z.iso.datetime({ offset: true }).optional(),
    /** B40: hozir olingan pul (qisman yoki to'liq). Faqat yaratishda. */
    prepaid: prepaidInputSchema.optional(),
  })
  .refine((v) => Boolean(v.shopId) !== Boolean(v.shopClientId), {
    error: 'shopId yoki shopClientId (bittasi)',
    path: ['shopId'],
  })
  .refine((v) => (v.createdLat === undefined) === (v.createdLng === undefined), {
    error: 'createdLat va createdLng birga',
    path: ['createdLat'],
  });
export type OrderCreate = z.input<typeof orderCreateSchema>;

/** B71: daftardan kiritiladigan savdo — eng uzog'i shuncha kun oldin. */
export const LEDGER_ORDER_MAX_AGE_DAYS = 1100;

/**
 * B71: POST /orders/ledger — daftardagi eski savdo (faqat AGENT). Oddiy buyurtmadek saqlanadi,
 * lekin darhol yetkazilgan (`source = LEDGER`): ombor yig'maydi, kuryerga bormaydi, qoldiq
 * o'zgarmaydi. `soldOn` — qog'ozdagi sana (bugundan keyin emas).
 * To'lov: CASH/TRANSFER — to'liq to'langan; CREDIT — qarz, `prepaid` — o'sha kuni olingan qismi.
 */
export const ledgerOrderCreateSchema = z
  .object({
    clientId: ulidSchema,
    shopId: z.string().min(1).max(40).optional(),
    shopClientId: ulidSchema.optional(),
    soldOn: isoDay,
    items: orderBodyBase.shape.items,
    paymentMethod: z.enum(AGENT_PAYMENT_METHODS),
    prepaid: prepaidInputSchema.optional(),
    comment: orderBodyBase.shape.comment,
    /** B96: bonus daftardan kiritishda ham (admin ruxsati bo'lsa, miqdorni server hisoblaydi). */
    applyBonus: orderBodyBase.shape.applyBonus,
    bonusProductId: orderBodyBase.shape.bonusProductId,
  })
  .refine((v) => Boolean(v.shopId) !== Boolean(v.shopClientId), {
    error: 'shopId yoki shopClientId (bittasi)',
    path: ['shopId'],
  })
  .refine((v) => v.paymentMethod === 'CREDIT' || v.prepaid === undefined, {
    error: 'prepaid faqat CREDIT bilan',
    path: ['prepaid'],
  });
export type LedgerOrderCreate = z.input<typeof ledgerOrderCreateSchema>;

/** B71: `soldOn` ruxsat etilgan oraliqdami (Toshkent sanasi bo'yicha, bugun ham mumkin). */
export function isLedgerDayAllowed(day: string, now: Date): boolean {
  const today = toIsoDay(tashkentDate(now));
  const min = toIsoDay(
    tashkentDate(new Date(now.getTime() - LEDGER_ORDER_MAX_AGE_DAYS * 86_400_000)),
  );
  return day <= today && day >= min;
}

/** PATCH /orders/:id — faqat NEW holatda (Diler — o'z buyurtmasi). */
export const orderUpdateSchema = orderBodyBase.extend({
  /** Optimistik bloklash: o'qilgan versiya. */
  version: z.number().int().positive(),
  /** ADMIN/MANAGER: tasdiqlangan buyurtmada qoldiq yetmasa ham saqlash. */
  allowShortage: z.boolean().optional(),
});
export type OrderUpdate = z.input<typeof orderUpdateSchema>;

/** POST /orders/:id/transition */
/** Yig'ish varag'i qatori (B12: `PICK_ISSUE` / `READY` payload). */
export const pickLineInputSchema = z.object({
  productId: z.string().min(1),
  /** Yig'ilgan blok (eski). `pickedUnits` berilsa — u ustun. */
  pickedQty: z.number().int().min(0).max(100_000).optional(),
  /** Yig'ilgan jami dona. */
  pickedUnits: z.number().int().min(0).max(10_000_000).optional(),
  note: z.string().trim().max(255).optional(),
});
export type PickLineInput = z.input<typeof pickLineInputSchema>;

export const orderTransitionSchema = z.object({
  to: z.enum(ORDER_STATUS_VALUES),
  note: z.string().trim().max(500).optional(),
  version: z.number().int().positive().optional(),
  /** ADMIN/MANAGER: qoldiq yetmasa ham tasdiqlash (kamomad `meta.shortage` ga yoziladi). */
  allowShortage: z.boolean().optional(),
  /** B12: `PICK_ISSUE` (majburiy) va `READY` — har qator uchun yig'ilgan miqdor. */
  items: z.array(pickLineInputSchema).max(200).optional(),
  /** B12: `ASSIGNED` — kuryer (public id). */
  courierId: z.string().min(1).optional(),
  /** B12: `READY` — tayyor yuk rasmi (`POST /orders/:id/packed-photo` kaliti), ixtiyoriy. */
  photoKey: z.string().max(80).optional(),
  /** B14 kuryer: o'tish paytidagi joylashuv (`order_events.lat/lng`). */
  geo: courierGeoSchema.optional(),
  /** B14 `DELIVERED` (naqd): olingan summa; kutilgandan farq qilsa `note` majburiy. */
  cashCollected: moneySchema.optional(),
  /** B14 `DELIVERED`: dalil rasmi (`POST /courier/proof-photos`) va imzo (`POST /courier/signatures`). */
  proofPhotoKey: z.string().max(80).optional(),
  signatureKey: z.string().max(80).optional(),
  /** B14 `DELIVERED`: qabul qilgan shaxs (chekda). */
  receivedBy: z.string().trim().max(80).optional(),
  /** B14 `DELIVERED`: haqiqatda topshirilgan bloklar (kam bo'lsa qolgani omborga qaytadi). */
  delivered: z.array(deliveredLineSchema).max(200).optional(),
  /** B14 `FAILED`: sabab (kuryer uchun majburiy). */
  failReason: z.enum(FAIL_REASONS).optional(),
});
export type OrderTransition = z.input<typeof orderTransitionSchema>;

/** B101 `POST /orders/:id/reschedule`: yetkazilmagan buyurtmani yangi kunga qayta yuborish. */
export const orderRescheduleSchema = z.object({
  deliveryDate: isoDay,
  version: z.number().int().optional(),
});
export type OrderReschedule = z.infer<typeof orderRescheduleSchema>;

/* ------------------------------------------------------------------ javoblar */

export const orderItemSchema = z.object({
  productId: z.string(),
  name: localizedNameSchema.pick({ uz: true, ru: true }),
  slug: z.string(),
  volumeMl: z.number().int(),
  measureUnit: measureUnitSchema.default('ml'),
  imageUrl: z.string(),
  qtyPacks: z.number().int(),
  /** Blokdan ortiq dona (0 … packSize−1). */
  qtyLoose: z.number().int().default(0),
  packSize: z.number().int(),
  /** 1 blok narxi (dona narxi = unitPrice ÷ packSize). */
  unitPrice: moneySchema,
  lineTotal: moneySchema,
  /** Ombor yig'gan blok (PICK_ISSUE da farq ko'rinadi). */
  pickedQty: z.number().int().nullable(),
  /** Ombor yig'gan ortiqcha dona. */
  pickedLoose: z.number().int().nullable().default(null),
  pickNote: z.string().nullable(),
  /** B75: bonus qatori (narxi 0, server qo'shgan). */
  isBonus: z.boolean().optional(),
});
export type OrderItem = z.infer<typeof orderItemSchema>;

/** B100: oxirgi "Yetkazilmadi" — sabab, kuryer izohi, kim va qachon. */
export const orderFailureSchema = z.object({
  reason: z.enum(FAIL_REASONS).nullable(),
  note: z.string().nullable(),
  courierName: z.string().nullable(),
  at: z.string(),
  /** B101: admin/agent qayta yuborgan kun — shundan keyingina ombor "Tayyor" bosadi. */
  rescheduledTo: z.string().nullable().default(null),
  rescheduledBy: z.string().nullable().default(null),
  /** B101: joriy foydalanuvchi qayta yubora oladimi (admin, menejer, o'z buyurtmasi — agent). */
  canReschedule: z.boolean().default(false),
});
export type OrderFailure = z.infer<typeof orderFailureSchema>;

export const orderEventSchema = z.object({
  from: z.enum(ORDER_STATUS_VALUES).nullable(),
  to: z.enum(ORDER_STATUS_VALUES),
  actorName: z.string().nullable(),
  actorRole: z.enum(ROLE_VALUES).nullable(),
  note: z.string().nullable(),
  /** Narx farqi, avtomatik qadam va h.k. */
  meta: z.record(z.string(), z.unknown()).nullable(),
  at: z.string(),
});
export type OrderEvent = z.infer<typeof orderEventSchema>;

export const orderShopRefSchema = shopSchema.pick({
  id: true,
  name: true,
  ownerFullName: true,
  ownerPhone: true,
  addressText: true,
  lat: true,
  lng: true,
});

/** Ro'yxat kartasi (docs/13 §8). */
export const orderSummarySchema = z.object({
  id: z.string(),
  number: z.string(),
  /** B77: nakladnoy tartib raqami (o'zgarmas). Eski test ma'lumotlarida bo'lmasligi mumkin. */
  invoiceNo: z.number().int().nullable().optional(),
  status: z.enum(ORDER_STATUS_VALUES),
  shopId: z.string(),
  shopName: z.string(),
  total: moneySchema,
  totalPacks: z.number().int(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  deliveryDate: z.string(),
  deliverySlot: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  /** Idempotentlik kaliti — outbox yozuvini server buyurtmasiga bog'lash uchun. */
  clientId: z.string().nullable(),
  /** B71: `LEDGER` — daftardan kiritilgan eski savdo. */
  source: z.enum(ORDER_SOURCES).optional(),
  /** Mahsulot rasmlari (200px, ko'pi bilan 3 ta) — ro'yxat kartasidagi kichik rasmlar. */
  thumbs: z.array(z.string()).default([]),
});
export type OrderSummary = z.infer<typeof orderSummarySchema>;

export const deliveryProofSchema = z.object({
  photoUrl: z.string().nullable(),
  signatureUrl: z.string().nullable(),
  receivedBy: z.string().nullable(),
  at: z.string(),
});
export type DeliveryProof = z.infer<typeof deliveryProofSchema>;

export const orderDetailSchema = orderSummarySchema.extend({
  shop: orderShopRefSchema,
  items: z.array(orderItemSchema),
  events: z.array(orderEventSchema),
  subtotal: moneySchema,
  discount: moneySchema,
  paymentStatus: z.enum(PAYMENT_STATUSES),
  /** B40: to'langan summa (oldindan + kuryer + kassaga). */
  paidAmount: moneySchema.optional(),
  comment: z.string().nullable(),
  rejectReason: z.string().nullable(),
  /** B100: holat `FAILED` bo'lsa — nima uchun yetkazilmagani. */
  failure: orderFailureSchema.nullable().optional(),
  agentName: z.string().nullable(),
  courier: z
    .object({
      name: z.string(),
      phone: z.string().nullable(),
      /** B51: mashina raqami va rasmi (ombor "Yuborilganlar"). */
      vehicle: z.string().nullable().optional(),
      avatarUrl: z.string().nullable().optional(),
    })
    .nullable(),
  offlineCreatedAt: z.string().nullable(),
  receiptCode: z.string().nullable(),
  version: z.number().int(),
  /** Joriy foydalanuvchi bajara oladigan o'tishlar (tugmalar). */
  allowedTransitions: z.array(z.enum(ORDER_STATUS_VALUES)),
  /** NEW va o'z buyurtmasi — tahrir mumkin. */
  canEdit: z.boolean(),
  /** Offline narx farqi bo'lgan qatorlar (dilerga ko'rsatiladi). */
  priceChanges: z.array(
    z.object({ productId: z.string(), expected: moneySchema, actual: moneySchema }),
  ),
  /** B39: kuryer topshirganda olgan yuk rasmi va qabul qiluvchi imzosi (DELIVERED). */
  deliveryProof: deliveryProofSchema.nullable().optional(),
});
export type OrderDetail = z.infer<typeof orderDetailSchema>;

export const orderListSchema = listResponseSchema(orderSummarySchema);
export type OrderList = z.infer<typeof orderListSchema>;

/** B100: "Yetkazilmaganlar" ro'yxati (admin/menejer/ombor — hammasi, agent — o'ziniki). */
export const failedOrderSchema = z.object({
  id: z.string(),
  number: z.string(),
  invoiceNo: z.number().int().nullable(),
  shopName: z.string(),
  shopPhone: z.string().nullable(),
  agentName: z.string().nullable(),
  total: moneySchema,
  deliveryDate: z.string(),
  failure: orderFailureSchema,
});
export type FailedOrder = z.infer<typeof failedOrderSchema>;
export const failedOrderListSchema = z.object({ items: z.array(failedOrderSchema) });
export type FailedOrderList = z.infer<typeof failedOrderListSchema>;

export const AGENT_ORDER_TABS = ['today', 'active', 'all'] as const;
export type AgentOrderTab = (typeof AGENT_ORDER_TABS)[number];

export const agentOrdersQuerySchema = z.object({
  tab: z.enum(AGENT_ORDER_TABS).default('all'),
  shopId: z.string().max(40).optional(),
  status: z.enum(ORDER_STATUS_VALUES).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
export type AgentOrdersQuery = z.input<typeof agentOrdersQuerySchema>;

/* ------------------------------------------------------------------ bosh ekran va statistika */

export const agentTodaySchema = z.object({
  orders: z.number().int(),
  amount: moneySchema,
  newShops: z.number().int(),
  delivered: z.number().int(),
});
export type AgentToday = z.infer<typeof agentTodaySchema>;

export const agentHomeSchema = z.object({
  today: agentTodaySchema,
  /** Faol buyurtmalar (oxirgi 5 ta). */
  active: z.array(orderSummarySchema),
  activeCount: z.number().int(),
  /** `?lat&lng` berilsa — eng yaqin 3 ta magazin. */
  nearby: z.array(shopSchema),
  /** Oxirgi 7 kun savdosi (eskidan → bugun), bosh ekrandagi kichik grafik uchun. */
  week: z.array(moneySchema).default([]),
  /** B41: kechagi ko'rsatkichlar (o'sish foizi uchun). */
  yesterday: agentTodaySchema.optional(),
  /** B41: oxirgi 7 kun — har kun (eskidan → bugun), planshet grafiklari uchun. */
  days: z.array(agentTodaySchema.extend({ date: z.string() })).default([]),
  /** B89: agent bergan bonuslar (blok) — bugun va shu oy (oy boshidan), shu oydagi buyurtmalar. */
  bonus: z
    .object({
      today: z.number().int(),
      month: z.number().int(),
      monthOrders: z.number().int(),
      /** B91: bonus qiymati (so'm) — shu oy va bugun. */
      monthValue: moneySchema.default(0),
      todayValue: moneySchema.default(0),
    })
    .default({ today: 0, month: 0, monthOrders: 0, monthValue: 0, todayValue: 0 }),
});
export type AgentHome = z.infer<typeof agentHomeSchema>;

export const STATS_PERIODS = ['day', 'week', 'month'] as const;
export type StatsPeriod = (typeof STATS_PERIODS)[number];

export const agentStatsSchema = z.object({
  period: z.enum(STATS_PERIODS),
  from: z.string(),
  to: z.string(),
  orders: z.number().int(),
  amount: moneySchema,
  newShops: z.number().int(),
  delivered: z.number().int(),
  /** Kunlik qatorlar (grafik). */
  days: z.array(z.object({ date: z.string(), orders: z.number().int(), amount: moneySchema })),
});
export type AgentStats = z.infer<typeof agentStatsSchema>;

/** GET /shops/:id/frequent-products — "Oldingi buyurtmalar" va "Takrorlash". */
export const frequentProductsSchema = z.object({
  /** Ko'p olinganlar (90 kun), kamayish tartibida. */
  productIds: z.array(z.string()),
  /** Oxirgi buyurtma tarkibi ("Takrorlash"). */
  lastOrder: z
    .object({
      number: z.string(),
      createdAt: z.string(),
      items: z.array(
        z.object({
          productId: z.string(),
          qtyPacks: z.number().int(),
          qtyLoose: z.number().int().default(0),
        }),
      ),
    })
    .nullable(),
});
export type FrequentProducts = z.infer<typeof frequentProductsSchema>;

/** GET /sync?since= — offline kesh uchun o'zgarganlar (docs/13 §9). */
export const syncSchema = z.object({
  shops: z.array(shopSchema),
  removedShops: z.array(z.string()),
  orders: z.array(orderSummarySchema),
  config: agentConfigSchema,
  serverTime: z.string(),
});
export type SyncResponse = z.infer<typeof syncSchema>;

/* ------------------------------------------------------------------ hisob-kitob */

export interface PricedLine {
  qtyPacks: number;
  qtyLoose?: number;
  packSize: number;
  /** 1 blok narxi. */
  unitPrice: number;
}

export function orderTotals(lines: readonly PricedLine[]): {
  packs: number;
  pieces: number;
  total: number;
} {
  let packs = 0;
  let pieces = 0;
  let total = 0;
  for (const l of lines) {
    const loose = l.qtyLoose ?? 0;
    packs += l.qtyPacks;
    pieces += totalUnits(l.qtyPacks, loose, l.packSize);
    total += lineTotalOf(l.qtyPacks, loose, l.unitPrice, l.packSize);
  }
  return { packs, pieces, total };
}

/** Qarzga: qoldiq = limit − (qarz + yetkazilmagan qarzga buyurtmalar). */
export function creditAvailable(creditLimit: number, debt: number, pendingCredit = 0): number {
  return Math.max(0, creditLimit - debt - pendingCredit);
}
