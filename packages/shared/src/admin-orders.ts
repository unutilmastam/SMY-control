import { z } from 'zod';
import { listResponseSchema, moneySchema } from './catalog';
import { ORDER_STATUS_VALUES, PAYMENT_METHODS, PAYMENT_STATUSES, ROLE_VALUES } from './enums';
import { orderDetailSchema, orderSummarySchema } from './orders';
import { OrderStatus } from './order-status';

/**
 * Admin: buyurtmalarni nazorat qilish va tasdiqlash (B11; docs/00 §4-5, docs/02 §4.2, docs/06).
 */

/* ------------------------------------------------------------------ qoldiq (band qilish) */

/**
 * Qoldiq band turgan holatlar: tasdiqlangandan yetkazilguncha. FAILED — yuk omborga qaytadi va
 * qayta yetkaziladi (→ READY), shuning uchun band qoladi.
 */
export const STOCK_HELD_STATUSES: readonly OrderStatus[] = [
  OrderStatus.CONFIRMED,
  OrderStatus.PICKING,
  OrderStatus.PICK_ISSUE,
  OrderStatus.READY,
  OrderStatus.ASSIGNED,
  OrderStatus.ACCEPTED,
  OrderStatus.ON_THE_WAY,
  OrderStatus.FAILED,
];

/**
 * Holat o'zgarganda qoldiqqa ta'sir:
 * `reserve` — `reserved += qty`; `release` — `reserved -= qty`;
 * `consume` — yetkazildi: `on_hand -= qty`, `reserved -= qty`;
 * `consumeUnreserved` — band qilinmagan buyurtma (majburiy tuzatish) yetkazildi: faqat `on_hand -= qty`.
 */
export type StockEffect = 'reserve' | 'release' | 'consume' | 'consumeUnreserved' | null;

export function stockEffect(from: OrderStatus, to: OrderStatus): StockEffect {
  const was = STOCK_HELD_STATUSES.includes(from);
  const will = STOCK_HELD_STATUSES.includes(to);
  if (to === OrderStatus.DELIVERED && from !== OrderStatus.DELIVERED) {
    return was ? 'consume' : 'consumeUnreserved';
  }
  if (!was && will) return 'reserve';
  if (was && !will) return 'release';
  return null;
}

/** Bir qator bo'yicha kamomad (409 `STOCK_NOT_ENOUGH` → `details.lines`). */
export const stockShortageSchema = z.object({
  productId: z.string(),
  name: z.string(),
  /** Donada. */
  need: z.number().int(),
  available: z.number().int(),
  packSize: z.number().int().default(1),
});
export type StockShortage = z.infer<typeof stockShortageSchema>;

/* ------------------------------------------------------------------ Kanban */

export const KANBAN_COLUMNS = ['NEW', 'CONFIRMED', 'PICKING', 'READY', 'ON_THE_WAY'] as const;
export type KanbanColumn = (typeof KANBAN_COLUMNS)[number];

/** Qaysi holat qaysi ustunda (FAILED — qayta jo'natish kerak → "Tayyor"). */
export const KANBAN_STATUSES: Record<KanbanColumn, readonly OrderStatus[]> = {
  NEW: [OrderStatus.NEW],
  CONFIRMED: [OrderStatus.CONFIRMED],
  PICKING: [OrderStatus.PICKING, OrderStatus.PICK_ISSUE],
  READY: [OrderStatus.READY, OrderStatus.FAILED],
  ON_THE_WAY: [OrderStatus.ASSIGNED, OrderStatus.ACCEPTED, OrderStatus.ON_THE_WAY],
};

export function kanbanColumnOf(status: OrderStatus): KanbanColumn | null {
  for (const col of KANBAN_COLUMNS) {
    if (KANBAN_STATUSES[col].includes(status)) return col;
  }
  return null;
}

/** Faol (yakunlanmagan) holatlar — admin tahrirlay oladi. */
export const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = KANBAN_COLUMNS.flatMap(
  (c) => KANBAN_STATUSES[c],
);

/* ------------------------------------------------------------------ ro'yxat */

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const statusList = z
  .string()
  .max(200)
  .transform((v) => v.split(',').filter(Boolean))
  .pipe(z.array(z.enum(ORDER_STATUS_VALUES)).max(ORDER_STATUS_VALUES.length));

export const ADMIN_ORDER_VIEWS = ['active', 'all'] as const;

/** GET /admin/orders. `view=active` — faqat faol holatlar (Kanban). */
export const adminOrdersQuerySchema = z.object({
  view: z.enum(ADMIN_ORDER_VIEWS).default('active'),
  status: statusList.optional(),
  /** Yetkazish sanasi oralig'i (Toshkent). */
  dateFrom: isoDay.optional(),
  dateTo: isoDay.optional(),
  agentId: z.string().max(40).optional(),
  courierId: z.string().max(40).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  /** Raqam, magazin nomi, egasi yoki telefon. */
  q: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(300).default(200),
});
export type AdminOrdersQuery = z.input<typeof adminOrdersQuerySchema>;

const personSchema = z.object({ id: z.string(), name: z.string() });

export const lastEventSchema = z.object({
  to: z.enum(ORDER_STATUS_VALUES),
  actorName: z.string().nullable(),
  actorRole: z.enum(ROLE_VALUES).nullable(),
  at: z.string(),
  /** B101: oxirgi hodisa "qayta yuborildi" bo'lsa — yangi kun (ombor "Tayyor" bosa oladi). */
  rescheduledTo: z.string().nullable().optional(),
});
export type LastEvent = z.infer<typeof lastEventSchema>;

/** Kanban kartasi / jadval qatori. */
export const adminOrderCardSchema = orderSummarySchema.extend({
  agent: personSchema.nullable(),
  courier: personSchema.nullable(),
  paymentStatus: z.enum(PAYMENT_STATUSES),
  /** Buyurtma magazindan uzoqda olingan (GPS, `order_far_from_shop_m`). */
  farFromShop: z.boolean(),
  /** Kim oxirgi harakat qildi ("Ombor qabul qildi — Bobur, 09:31"). */
  lastEvent: lastEventSchema.nullable(),
  version: z.number().int(),
});
export type AdminOrderCard = z.infer<typeof adminOrderCardSchema>;

export const adminOrderListSchema = listResponseSchema(adminOrderCardSchema).extend({
  /** Filtr uchun: dilerlar va kuryerlar. */
  agents: z.array(personSchema),
  couriers: z.array(personSchema),
  serverTime: z.string(),
});
export type AdminOrderList = z.infer<typeof adminOrderListSchema>;

/* ------------------------------------------------------------------ tafsilot */

export const adminOrderStockSchema = z.object({
  productId: z.string(),
  onHand: z.number().int(),
  reserved: z.number().int(),
  /** Bu buyurtma uchun ishlatish mumkin: on_hand − reserved (+ shu buyurtma band qilgani). */
  available: z.number().int(),
  /** Shu buyurtma uchun band qilingan (holat band turgan bo'lsa). */
  heldByOrder: z.number().int(),
});
export type AdminOrderStock = z.infer<typeof adminOrderStockSchema>;

export const adminOrderDetailSchema = z.object({
  order: orderDetailSchema,
  shop: z.object({
    debt: moneySchema,
    creditLimit: moneySchema,
    /** Qarzga ochiq buyurtmalar bilan birga — qolgan limit. */
    creditAvailable: moneySchema,
    ordersCount: z.number().int(),
    extraPhone: z.string().nullable(),
    landmark: z.string().nullable(),
    status: z.string(),
  }),
  agent: z.object({ id: z.string(), name: z.string(), phone: z.string().nullable() }).nullable(),
  distanceM: z.number().int().nullable(),
  farFromShop: z.boolean(),
  adminNote: z.string().nullable(),
  stock: z.array(adminOrderStockSchema),
  /** Admin har doim tahrirlay oladi (faol holatda). */
  editable: z.boolean(),
  /** Majburiy holat tuzatish (faqat ADMIN). */
  canForce: z.boolean(),
  requireAdminConfirmation: z.boolean(),
});
export type AdminOrderDetail = z.infer<typeof adminOrderDetailSchema>;

/* ------------------------------------------------------------------ amallar */

/** POST /orders/:id/force-status — faqat ADMIN, sabab majburiy, audit yoziladi. */
export const orderForceStatusSchema = z.object({
  to: z.enum(ORDER_STATUS_VALUES),
  reason: z.string().trim().min(3).max(500),
  version: z.number().int().positive(),
});
export type OrderForceStatus = z.input<typeof orderForceStatusSchema>;

/** PATCH /admin/orders/:id/note — ichki izoh (dilerga ko'rinmaydi). */
export const adminOrderNoteSchema = z.object({
  note: z
    .string()
    .trim()
    .max(500)
    .transform((v) => (v === '' ? null : v))
    .nullable(),
});
export type AdminOrderNote = z.input<typeof adminOrderNoteSchema>;
