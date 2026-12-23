import { OrderStatus } from './order-status';

/**
 * Holat → rang tokeni (`--st-<tone>` / `--st-<tone>-bg`) va o'zbekcha nom.
 * Manba: docs/02-JARAYON-VA-ROLLAR.md §2. StatusBadge va boshqa joylar shu xaritadan foydalanadi.
 * Tarjimalar (ru, uz-Cyrl) — B16 da i18n orqali.
 */
export type StatusTone =
  | 'new'
  | 'confirmed'
  | 'picking'
  | 'issue'
  | 'ready'
  | 'assigned'
  | 'accepted'
  | 'way'
  | 'done'
  | 'failed'
  | 'rejected'
  | 'cancelled';

export interface OrderStatusMeta {
  readonly label: string;
  readonly tone: StatusTone;
  /** Jarayon davom etmoqda — nuqta pulsatsiya qiladi. */
  readonly live: boolean;
  /** Yakuniy holat — boshqa o'tish yo'q. */
  readonly final: boolean;
}

export const ORDER_STATUS_META = {
  [OrderStatus.NEW]: { label: 'Yangi', tone: 'new', live: false, final: false },
  [OrderStatus.CONFIRMED]: { label: 'Tasdiqlandi', tone: 'confirmed', live: false, final: false },
  [OrderStatus.PICKING]: { label: "Yig'ilmoqda", tone: 'picking', live: true, final: false },
  [OrderStatus.PICK_ISSUE]: { label: 'Kamomad bor', tone: 'issue', live: false, final: false },
  [OrderStatus.READY]: { label: 'Tayyor', tone: 'ready', live: false, final: false },
  [OrderStatus.ASSIGNED]: {
    label: 'Kuryerga berildi',
    tone: 'assigned',
    live: false,
    final: false,
  },
  [OrderStatus.ACCEPTED]: {
    label: 'Kuryer qabul qildi',
    tone: 'accepted',
    live: false,
    final: false,
  },
  [OrderStatus.ON_THE_WAY]: { label: "Yo'lda", tone: 'way', live: true, final: false },
  [OrderStatus.DELIVERED]: { label: 'Yetkazildi', tone: 'done', live: false, final: true },
  [OrderStatus.FAILED]: { label: 'Yetkazilmadi', tone: 'failed', live: false, final: false },
  [OrderStatus.REJECTED]: { label: 'Rad etildi', tone: 'rejected', live: false, final: true },
  [OrderStatus.CANCELLED]: { label: 'Bekor qilindi', tone: 'cancelled', live: false, final: true },
} as const satisfies Record<OrderStatus, OrderStatusMeta>;

/** To'lov belgisi (PaymentBadge): to'langan / naqd olinadi / qarzga. */
export const PaymentBadgeKind = {
  PAID: 'PAID',
  CASH: 'CASH',
  CREDIT: 'CREDIT',
} as const;

export type PaymentBadgeKind = (typeof PaymentBadgeKind)[keyof typeof PaymentBadgeKind];

export interface PaymentBadgeMeta {
  readonly label: string;
  readonly tone: 'paid' | 'cash' | 'credit';
}

export const PAYMENT_BADGE_META = {
  [PaymentBadgeKind.PAID]: { label: "To'langan", tone: 'paid' },
  [PaymentBadgeKind.CASH]: { label: 'Naqd olinadi', tone: 'cash' },
  [PaymentBadgeKind.CREDIT]: { label: 'Qarzga', tone: 'credit' },
} as const satisfies Record<PaymentBadgeKind, PaymentBadgeMeta>;
