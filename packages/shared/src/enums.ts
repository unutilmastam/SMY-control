/**
 * Baza enumlari — docs/03-MALUMOTLAR-BAZASI.md. Drizzle sxemasi va Zod sxemalari
 * shu kortejlardan foydalanadi (yagona manba).
 */
/** v2 (docs/00 §3): DEALER → AGENT (savdo agenti), + ACCOUNTANT, VENDOR. */
export const ROLE_VALUES = [
  'AGENT',
  'ADMIN',
  'MANAGER',
  'ACCOUNTANT',
  'OWNER',
  'WAREHOUSE',
  'COURIER',
  'VENDOR',
] as const;

export const ORDER_STATUS_VALUES = [
  'NEW',
  'CONFIRMED',
  'PICKING',
  'PICK_ISSUE',
  'READY',
  'ASSIGNED',
  'ACCEPTED',
  'ON_THE_WAY',
  'DELIVERED',
  'FAILED',
  'REJECTED',
  'CANCELLED',
] as const;

export const LOCALES = ['uz', 'uz-Cyrl', 'ru'] as const;
export type Locale = (typeof LOCALES)[number];

export const COURIER_STATUSES = ['FREE', 'BUSY', 'OFF'] as const;
export type CourierStatus = (typeof COURIER_STATUSES)[number];

/** Magazin holati (v2: `shops`, docs/00 §6). */
export const SHOP_STATUSES = ['ACTIVE', 'BLOCKED'] as const;
export type ShopStatus = (typeof SHOP_STATUSES)[number];

/** Magazin ma'lumotini o'zgartirish so'rovi (boshqa dilerning magazini, B09). */
export const SHOP_CHANGE_REQUEST_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type ShopChangeRequestStatus = (typeof SHOP_CHANGE_REQUEST_STATUSES)[number];

/** Magazin manzili aniqligi (Yandex geokoder `precision` + qo'lda). */
export const GEO_PRECISIONS = [
  'exact',
  'number',
  'near',
  'range',
  'street',
  'other',
  'manual',
] as const;
export type GeoPrecision = (typeof GEO_PRECISIONS)[number];

/** Buyurtma manbasi: diler (agent) yoki admin. */
/** B71: `LEDGER` — daftardagi (qog'ozdagi) eski savdo, agent kiritgan; darhol yetkazilgan. */
export const ORDER_SOURCES = ['AGENT', 'ADMIN', 'LEDGER'] as const;
export type OrderSource = (typeof ORDER_SOURCES)[number];

export const PAYMENT_METHODS = ['CASH', 'TRANSFER', 'CREDIT', 'ONLINE'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['UNPAID', 'PARTIAL', 'PAID'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const STOCK_MOVEMENT_TYPES = [
  'IN',
  'OUT',
  'RESERVE',
  'UNRESERVE',
  'ADJUST',
  'RETURN',
] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const ORDER_FILE_KINDS = [
  'PROOF_PHOTO',
  'SIGNATURE',
  'PACKED_PHOTO',
  'INVOICE_PDF',
] as const;
export type OrderFileKind = (typeof ORDER_FILE_KINDS)[number];

export const TRIP_STATUSES = ['PLANNED', 'ACTIVE', 'DONE'] as const;
export type TripStatus = (typeof TRIP_STATUSES)[number];

export const LEDGER_ENTRY_TYPES = [
  'ORDER_DEBIT',
  'PAYMENT_CASH',
  'PAYMENT_TRANSFER',
  'PAYMENT_ONLINE',
  'ADJUSTMENT',
  'REFUND',
  /** Storno (B17): asl to'lovning teskarisi, `reversal_of_id` bilan. */
  'REVERSAL',
] as const;
export type LedgerEntryType = (typeof LEDGER_ENTRY_TYPES)[number];

/** Faoliyat jurnali (docs/15 §A2) — har muhim amal o'sha tranzaksiyada yoziladi. */
export const ACTIVITY_ACTIONS = [
  'ORDER_CREATED',
  'ORDER_EDITED',
  'ORDER_CANCELLED',
  'ORDER_CONTINUED',
  'SHOP_CREATED',
  'SHOP_UPDATED',
  'PICK_STARTED',
  'PICK_DONE',
  'COURIER_ASSIGNED',
  'DELIVERED',
  'FAILED',
  'PAYMENT_RECEIVED',
  /** B57: qarz muddati uzaytirildi. */
  'DEBT_EXTENDED',
  'RECEIPT_GIVEN',
  'LOGIN',
  'SHIFT_START',
  'SHIFT_END',
] as const;
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];
