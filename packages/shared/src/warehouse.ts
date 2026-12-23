import { z } from 'zod';
import { lastEventSchema } from './admin-orders';
import { listResponseSchema, localizedNameSchema, measureUnitSchema, moneySchema } from './catalog';
import { COURIER_STATUSES, ORDER_SOURCES, ORDER_STATUS_VALUES, PAYMENT_METHODS } from './enums';
import { OrderStatus } from './order-status';

/**
 * Ombor (B12; docs/00 §4-5, docs/02 §4.3, docs/06 Ombor): navbat, kunlik yig'ish ro'yxati,
 * yig'ish (picked_qty), kamomad, tayyor, kuryerga berish, qoldiq va kirim.
 */

/* ------------------------------------------------------------------ navbat */

/** Ombor navbatidagi holatlar. NEW — faqat `require_admin_confirmation = false` bo'lsa. */
export const WAREHOUSE_QUEUE_STATUSES: readonly OrderStatus[] = [
  OrderStatus.NEW,
  OrderStatus.CONFIRMED,
  OrderStatus.PICKING,
  OrderStatus.PICK_ISSUE,
  OrderStatus.READY,
  OrderStatus.ASSIGNED,
  OrderStatus.FAILED,
];

/** Navbat tablari (planshetda). */
export const WAREHOUSE_TABS = ['pick', 'ready', 'handed'] as const;
export type WarehouseTab = (typeof WAREHOUSE_TABS)[number];

export const WAREHOUSE_TAB_STATUSES: Record<WarehouseTab, readonly OrderStatus[]> = {
  /** Yig'ish kerak: yangi, tasdiqlangan, yig'ilmoqda, kamomad. */
  pick: [OrderStatus.NEW, OrderStatus.CONFIRMED, OrderStatus.PICKING, OrderStatus.PICK_ISSUE],
  /** Kuryerga berish kerak: tayyor va qaytgan (yetkazilmadi). */
  ready: [OrderStatus.READY, OrderStatus.FAILED],
  /** Kuryerga berilgan (hali qabul qilmagan) — almashtirish mumkin. */
  handed: [OrderStatus.ASSIGNED],
};

export function warehouseTabOf(status: OrderStatus): WarehouseTab | null {
  for (const tab of WAREHOUSE_TABS) {
    if (WAREHOUSE_TAB_STATUSES[tab].includes(status)) return tab;
  }
  return null;
}

/* ------------------------------------------------------------------ B51: yuborilganlar */

/** Ombordan chiqqan (kuryerga berilgan) buyurtmalar — "Yuborilganlar" tarixi. */
export const WAREHOUSE_SENT_TABS = ['active', 'delivered', 'problem'] as const;
export type WarehouseSentTab = (typeof WAREHOUSE_SENT_TABS)[number];

export const WAREHOUSE_SENT_TAB_STATUSES: Record<WarehouseSentTab, readonly OrderStatus[]> = {
  /** Kuryerda: berildi, qabul qildi, yo'lda. */
  active: [OrderStatus.ASSIGNED, OrderStatus.ACCEPTED, OrderStatus.ON_THE_WAY],
  delivered: [OrderStatus.DELIVERED],
  /** Yetkazilmadi / magazin rad etdi. */
  problem: [OrderStatus.FAILED, OrderStatus.REJECTED],
};

export const WAREHOUSE_SENT_STATUSES: readonly OrderStatus[] = [
  ...WAREHOUSE_SENT_TAB_STATUSES.active,
  ...WAREHOUSE_SENT_TAB_STATUSES.delivered,
  ...WAREHOUSE_SENT_TAB_STATUSES.problem,
];

/**
 * Kechikish: yetkazish oynasi boshlanishiga `LATE_MINUTES` dan kam qolgan (yoki o'tgan) va hali
 * tayyor emas. `slot` — "09:00-13:00", `date` — Toshkent kuni, `now` — UTC.
 */
export const LATE_MINUTES = 60;

export function minutesUntilSlot(date: string, slot: string, now: Date): number | null {
  const m = /^(\d{2}):(\d{2})/.exec(slot);
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m || !d) return null;
  // Toshkent = UTC+5 (yozgi vaqt yo'q).
  const startUtc = Date.UTC(
    Number(d[1]),
    Number(d[2]) - 1,
    Number(d[3]),
    Number(m[1]) - 5,
    Number(m[2]),
  );
  return Math.floor((startUtc - now.getTime()) / 60_000);
}

export function isLate(
  o: { status: OrderStatus; deliveryDate: string; deliverySlot: string },
  now: Date,
): boolean {
  if (!WAREHOUSE_TAB_STATUSES.pick.includes(o.status)) return false;
  const left = minutesUntilSlot(o.deliveryDate, o.deliverySlot, now);
  return left !== null && left < LATE_MINUTES;
}

export const warehouseQueueQuerySchema = z.object({
  /** Yetkazish sanasi (`YYYY-MM-DD`); bo'lmasa — barcha faollar. */
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});
export type WarehouseQueueQuery = z.input<typeof warehouseQueueQuerySchema>;

const personSchema = z.object({ id: z.string(), name: z.string() });

export const warehouseOrderCardSchema = z.object({
  id: z.string(),
  number: z.string(),
  status: z.enum(ORDER_STATUS_VALUES),
  shopName: z.string(),
  addressText: z.string(),
  deliveryDate: z.string(),
  deliverySlot: z.string(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  totalPacks: z.number().int(),
  lines: z.number().int(),
  /** Belgilangan (picked_qty = qty) qatorlar soni. */
  pickedLines: z.number().int(),
  comment: z.string().nullable(),
  courier: personSchema.nullable(),
  late: z.boolean(),
  lastEvent: lastEventSchema.nullable(),
  version: z.number().int(),
  allowedTransitions: z.array(z.enum(ORDER_STATUS_VALUES)),
  /** Mahsulot rasmlari (200px, ko'pi bilan 3 ta) — ro'yxat kartasidagi kichik rasmlar. */
  thumbs: z.array(z.string()).default([]),
});
export type WarehouseOrderCard = z.infer<typeof warehouseOrderCardSchema>;

export const warehouseQueueSchema = z.object({
  items: z.array(warehouseOrderCardSchema),
  /** true — NEW lar navbatda ko'rinmaydi (admin tasdig'i majburiy). */
  requireAdminConfirmation: z.boolean(),
  serverTime: z.string(),
});
export type WarehouseQueue = z.infer<typeof warehouseQueueSchema>;

/* ------------------------------------------------------------------ kunlik jami */

export const pickListQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const pickListLineSchema = z.object({
  productId: z.string(),
  name: localizedNameSchema.pick({ uz: true, ru: true }),
  imageUrl: z.string(),
  flavor: z.string(),
  volumeMl: z.number().int(),
  measureUnit: measureUnitSchema.default('ml'),
  location: z.string().nullable(),
  /** Shu kunga hali yig'ilmagan buyurtmalardagi jami blok. */
  packs: z.number().int(),
  /** ... va qo'shimcha dona (bloklarga aylantirilmagan yig'indi). */
  loose: z.number().int().default(0),
  packSize: z.number().int().default(1),
  orders: z.number().int(),
  /** Qoldiq — DONADA (formatUnits bilan ko'rsatiladi). */
  onHand: z.number().int(),
  available: z.number().int(),
});
export type PickListLine = z.infer<typeof pickListLineSchema>;

export const pickListSchema = z.object({
  date: z.string(),
  lines: z.array(pickListLineSchema),
  totalPacks: z.number().int(),
  orders: z.number().int(),
});
export type PickList = z.infer<typeof pickListSchema>;

/* ------------------------------------------------------------------ yig'ish */

export const PACKED_PHOTO_MAX_BYTES = 2 * 1024 * 1024;

export const warehouseOrderLineSchema = z.object({
  productId: z.string(),
  name: localizedNameSchema.pick({ uz: true, ru: true }),
  imageUrl: z.string(),
  flavor: z.string(),
  volumeMl: z.number().int(),
  measureUnit: measureUnitSchema.default('ml'),
  packSize: z.number().int(),
  qtyPacks: z.number().int(),
  qtyLoose: z.number().int().default(0),
  pickedQty: z.number().int().nullable(),
  pickedLoose: z.number().int().nullable().default(null),
  pickNote: z.string().nullable(),
  /** B75: bonus (bepul) qatori — to'liq yig'iladi. */
  isBonus: z.boolean().optional(),
  location: z.string().nullable(),
  /** Qoldiq — donada. */
  onHand: z.number().int(),
});
export type WarehouseOrderLine = z.infer<typeof warehouseOrderLineSchema>;

export const warehouseOrderDetailSchema = warehouseOrderCardSchema.extend({
  shopPhone: z.string(),
  landmark: z.string().nullable(),
  agentName: z.string().nullable(),
  items: z.array(warehouseOrderLineSchema),
  packedPhotoUrl: z.string().nullable(),
  events: z.array(
    z.object({
      to: z.enum(ORDER_STATUS_VALUES),
      actorName: z.string().nullable(),
      note: z.string().nullable(),
      at: z.string(),
    }),
  ),
});
export type WarehouseOrderDetail = z.infer<typeof warehouseOrderDetailSchema>;

/* ------------------------------------------------------------------ kuryerlar */

export const warehouseCourierSchema = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  vehicle: z.string().nullable(),
  /** B53: kuryer rasmi. */
  avatarUrl: z.string().nullable().default(null),
  status: z.enum(COURIER_STATUSES).nullable(),
  /** Hozir kuryerdagi faol buyurtmalar (ASSIGNED, ACCEPTED, ON_THE_WAY). */
  activeOrders: z.number().int(),
  activePacks: z.number().int(),
  deliveredToday: z.number().int(),
});
export type WarehouseCourier = z.infer<typeof warehouseCourierSchema>;
export const warehouseCourierListSchema = z.object({ items: z.array(warehouseCourierSchema) });

/* ------------------------------------------------------------------ qoldiq */

export const stockQuerySchema = z.object({
  q: z.string().trim().max(60).optional(),
  low: z.coerce.boolean().optional(),
});

export const stockRowSchema = z.object({
  productId: z.string(),
  name: localizedNameSchema.pick({ uz: true, ru: true }),
  imageUrl: z.string(),
  flavor: z.string(),
  volumeMl: z.number().int(),
  measureUnit: measureUnitSchema.default('ml'),
  packSize: z.number().int(),
  isActive: z.boolean(),
  /** Qoldiq, band, mavjud, minimal daraja — hammasi DONADA (blok = packSize dona). */
  onHand: z.number().int(),
  reserved: z.number().int(),
  available: z.number().int(),
  minLevel: z.number().int(),
  location: z.string().nullable(),
  /** available < min_level. */
  low: z.boolean(),
});
export type StockRow = z.infer<typeof stockRowSchema>;
export const stockListSchema = z.object({ items: z.array(stockRowSchema) });
export type StockList = z.infer<typeof stockListSchema>;

/** Qo'lda harakat: `IN` — kirim (ishlab chiqarishdan, > 0), `ADJUST` — tuzatish (±, sabab majburiy). */
export const MANUAL_STOCK_TYPES = ['IN', 'ADJUST'] as const;
export type ManualStockType = (typeof MANUAL_STOCK_TYPES)[number];

export const stockMovementInputSchema = z
  .object({
    productId: z.string().min(1),
    type: z.enum(MANUAL_STOCK_TYPES),
    /** Donada (ekranda blok + dona kiritiladi). */
    qty: z
      .number()
      .int()
      .min(-100_000)
      .max(100_000)
      .refine((n) => n !== 0, 'nol bo‘lmasin'),
    note: z.string().trim().max(255).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.type === 'IN' && v.qty < 0) {
      ctx.addIssue({ code: 'custom', path: ['qty'], message: 'kirim musbat bo‘lsin' });
    }
    if (v.type === 'ADJUST' && !v.note) {
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'tuzatish sababi majburiy' });
    }
  });
export type StockMovementInput = z.input<typeof stockMovementInputSchema>;

export const stockMovementsQuerySchema = z.object({
  productId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const stockMovementSchema = z.object({
  id: z.number().int(),
  productId: z.string(),
  productName: z.string(),
  type: z.string(),
  qty: z.number().int(),
  orderNumber: z.string().nullable(),
  userName: z.string().nullable(),
  note: z.string().nullable(),
  at: z.string(),
});
export type StockMovement = z.infer<typeof stockMovementSchema>;
export const stockMovementListSchema = listResponseSchema(stockMovementSchema);
export type StockMovementList = z.infer<typeof stockMovementListSchema>;

/* ------------------------------------------------------------------ B51: yuborilganlar */

export const warehouseSentQuerySchema = z.object({
  tab: z.enum(WAREHOUSE_SENT_TABS).default('active'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
export type WarehouseSentQuery = z.input<typeof warehouseSentQuerySchema>;

export const warehouseSentCourierSchema = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  vehicle: z.string().nullable(),
  avatarUrl: z.string().nullable(),
});

export const warehouseSentCardSchema = z.object({
  id: z.string(),
  number: z.string(),
  status: z.enum(ORDER_STATUS_VALUES),
  shopName: z.string(),
  addressText: z.string(),
  total: moneySchema,
  totalPacks: z.number().int(),
  courier: warehouseSentCourierSchema.nullable(),
  /** Kuryerga berilgan / yo'lga chiqqan / yetkazilgan vaqt (ISO, UTC). */
  assignedAt: z.string().nullable(),
  departedAt: z.string().nullable(),
  deliveredAt: z.string().nullable(),
  /** Yetkazishda rasm yoki imzo olingan. */
  hasProof: z.boolean(),
  /** B71: `LEDGER` — daftardan kiritilgan eski savdo (kuryersiz). */
  source: z.enum(ORDER_SOURCES).optional(),
});
export type WarehouseSentCard = z.infer<typeof warehouseSentCardSchema>;
export const warehouseSentListSchema = listResponseSchema(warehouseSentCardSchema);
export type WarehouseSentList = z.infer<typeof warehouseSentListSchema>;

/* ------------------------------------------------------------------ rekvizitlar (nakladnoy) */

/** Nakladnoy sarlavhasi (docs/02 §4.3). Haqiqiy rekvizitlar BARFF dan kelguncha — MOCK. */
export const companyRequisitesSchema = z.object({
  name: z.string().trim().min(1).max(120),
  inn: z.string().trim().max(14),
  address: z.string().trim().max(255),
  phone: z.string().trim().max(40),
  bank: z.string().trim().max(120),
  account: z.string().trim().max(30),
  mfo: z.string().trim().max(10),
  /** Zavod / ombor nuqtasi — Magazinlar xaritasidagi "Zavod" qatlami (B18, docs/10 §B). */
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
});
export type CompanyRequisites = z.infer<typeof companyRequisitesSchema>;

export const DEFAULT_COMPANY_REQUISITES: CompanyRequisites = {
  name: 'MOCK "BARFF" MCHJ',
  inn: '000000000',
  address: 'MOCK manzil',
  phone: '',
  bank: 'MOCK bank',
  account: '00000000000000000000',
  mfo: '00000',
};

/* ------------------------------------------------------------------ B52: kamomad xabari */

/** Ombor kamomadi haqida adminga xabar: mahsulot(lar) + izoh. */
export const SHORTAGE_REPORT_MAX_ITEMS = 30;

export const shortageReportInputSchema = z
  .object({
    items: z
      .array(
        z.object({
          productId: z.string().min(1).max(26),
          /** Yetishmayotgan blok. */
          qtyPacks: z.number().int().min(1).max(100_000),
        }),
      )
      .max(SHORTAGE_REPORT_MAX_ITEMS)
      .default([]),
    note: z.string().trim().max(1000).nullable().default(null),
  })
  .refine((v) => v.items.length > 0 || (v.note !== null && v.note.length > 0), {
    error: 'Mahsulot yoki izoh kiriting',
    path: ['note'],
  })
  .refine((v) => new Set(v.items.map((i) => i.productId)).size === v.items.length, {
    error: 'Mahsulot takrorlangan',
    path: ['items'],
  });
export type ShortageReportInput = z.input<typeof shortageReportInputSchema>;

export const SHORTAGE_REPORT_STATUSES = ['NEW', 'SEEN'] as const;

export const shortageReportSchema = z.object({
  id: z.string(),
  items: z.array(z.object({ productId: z.string(), name: z.string(), qtyPacks: z.number().int() })),
  note: z.string().nullable(),
  status: z.enum(SHORTAGE_REPORT_STATUSES),
  createdByName: z.string(),
  createdAt: z.string(),
  seenByName: z.string().nullable(),
  seenAt: z.string().nullable(),
});
export type ShortageReport = z.infer<typeof shortageReportSchema>;

export const shortageReportListSchema = listResponseSchema(shortageReportSchema).extend({
  /** Admin hali ko'rmaganlar soni. */
  unseen: z.number().int(),
});
export type ShortageReportList = z.infer<typeof shortageReportListSchema>;

export const shortageReportsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
