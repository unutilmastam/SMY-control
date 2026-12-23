import { z } from 'zod';
import { COURIER_STATUSES, ORDER_STATUS_VALUES, PAYMENT_METHODS, TRIP_STATUSES } from './enums';
import { OrderStatus } from './order-status';
import { ulidSchema } from './shops';
import { LATE_MINUTES, minutesUntilSlot } from './warehouse';

/**
 * Admin dispetcher (B13; docs/02 §4.4, docs/06 `/admin/dispatch`): tayyor buyurtmalar, xarita
 * nuqtalari, kuryerlar (holat, yuklama) va reyslar (`delivery_trips` — bir kuryerning bir kundagi
 * bir nechta buyurtmasi).
 */

/** Dispetcherning chap ustuni: kuryerga berilishi kerak bo'lganlar. */
export const DISPATCH_QUEUE_STATUSES: readonly OrderStatus[] = [
  OrderStatus.READY,
  OrderStatus.FAILED,
];

/** Reysdagi hali tugamagan buyurtmalar (kuryer yuklamasi). */
export const TRIP_ACTIVE_STATUSES: readonly OrderStatus[] = [
  OrderStatus.ASSIGNED,
  OrderStatus.ACCEPTED,
  OrderStatus.ON_THE_WAY,
];

/** Bir so'rovda biriktiriladigan buyurtmalar chegarasi. */
export const DISPATCH_ASSIGN_MAX = 30;

/**
 * Kechikish (dispetcher uchun): oyna boshlanishiga `LATE_MINUTES` dan kam qolgan, buyurtma esa
 * hali kuryerga berilmagan.
 */
export function isDispatchLate(
  o: { status: OrderStatus; deliveryDate: string; deliverySlot: string },
  now: Date,
): boolean {
  if (!DISPATCH_QUEUE_STATUSES.includes(o.status)) return false;
  const left = minutesUntilSlot(o.deliveryDate, o.deliverySlot, now);
  return left !== null && left < LATE_MINUTES;
}

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const dispatchQuerySchema = z.object({
  /** Toshkent kuni: shu kungacha (o'tganlari ham) yetkazilishi kerak bo'lganlar. */
  date: dateSchema,
});
export type DispatchQuery = z.input<typeof dispatchQuerySchema>;

export const dispatchOrderSchema = z.object({
  id: z.string(),
  number: z.string(),
  status: z.enum(ORDER_STATUS_VALUES),
  shopName: z.string(),
  addressText: z.string(),
  lat: z.number(),
  lng: z.number(),
  deliveryDate: z.string(),
  deliverySlot: z.string(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  total: z.number().int(),
  totalPacks: z.number().int(),
  late: z.boolean(),
  courierId: z.string().nullable(),
  tripId: z.string().nullable(),
  version: z.number().int(),
});
export type DispatchOrder = z.infer<typeof dispatchOrderSchema>;

export const dispatchCourierSchema = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  vehicle: z.string().nullable(),
  status: z.enum(COURIER_STATUSES).nullable(),
  /** Faol buyurtmalar (ASSIGNED, ACCEPTED, ON_THE_WAY). */
  activeOrders: z.number().int(),
  activePacks: z.number().int(),
  deliveredToday: z.number().int(),
});
export type DispatchCourier = z.infer<typeof dispatchCourierSchema>;

export const dispatchTripSchema = z.object({
  id: z.string(),
  courierId: z.string(),
  date: z.string(),
  status: z.enum(TRIP_STATUSES),
  startedAt: z.string().nullable(),
  orders: z.array(dispatchOrderSchema),
  totalPacks: z.number().int(),
  /** Naqd olinadigan jami (to'lov usuli CASH bo'lgan faol buyurtmalar). */
  cashToCollect: z.number().int(),
});
export type DispatchTrip = z.infer<typeof dispatchTripSchema>;

export const dispatchBoardSchema = z.object({
  queue: z.array(dispatchOrderSchema),
  couriers: z.array(dispatchCourierSchema),
  trips: z.array(dispatchTripSchema),
  serverTime: z.string(),
});
export type DispatchBoard = z.infer<typeof dispatchBoardSchema>;

export const dispatchAssignInputSchema = z.object({
  courierId: ulidSchema,
  orders: z
    .array(z.object({ id: ulidSchema, version: z.number().int().positive() }))
    .min(1)
    .max(DISPATCH_ASSIGN_MAX)
    .refine((a) => new Set(a.map((o) => o.id)).size === a.length, {
      error: 'Buyurtmalar takrorlangan',
    }),
});
export type DispatchAssignInput = z.infer<typeof dispatchAssignInputSchema>;

export const orderAssignInputSchema = z.object({
  courierId: ulidSchema,
  version: z.number().int().positive(),
});
export type OrderAssignInput = z.infer<typeof orderAssignInputSchema>;

export const dispatchAssignResultSchema = z.object({
  /** Biriktirilgan buyurtmalar tushgan reys (hech biri o'tmasa — null). */
  tripId: z.string().nullable(),
  assigned: z.array(z.string()),
  failed: z.array(z.object({ id: z.string(), code: z.string(), message: z.string() })),
});
export type DispatchAssignResult = z.infer<typeof dispatchAssignResultSchema>;
