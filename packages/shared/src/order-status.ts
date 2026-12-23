import type { ORDER_STATUS_VALUES } from './enums';

/**
 * Buyurtma holatlari — docs/02-JARAYON-VA-ROLLAR.md §2.
 * Holat o'tishlari faqat order-machine.ts orqali (B03).
 */
export const OrderStatus = {
  NEW: 'NEW',
  CONFIRMED: 'CONFIRMED',
  PICKING: 'PICKING',
  PICK_ISSUE: 'PICK_ISSUE',
  READY: 'READY',
  ASSIGNED: 'ASSIGNED',
  ACCEPTED: 'ACCEPTED',
  ON_THE_WAY: 'ON_THE_WAY',
  DELIVERED: 'DELIVERED',
  FAILED: 'FAILED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
} as const satisfies Record<(typeof ORDER_STATUS_VALUES)[number], string>;

export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export const ORDER_STATUSES = Object.values(OrderStatus) as readonly OrderStatus[];
