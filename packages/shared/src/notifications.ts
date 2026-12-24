import { z } from 'zod';

/**
 * Bildirishnomalar va Telegram bot (B16, docs/01 §8, docs/12).
 * Ilova ichidagi qo'ng'iroqcha + web-push + Telegram (shaxsiy va guruhlar).
 */

/** Buyurtma va tizim hodisalari (matritsa — docs/01 §8). */
export const NOTIFICATION_EVENTS = [
  'ORDER_NEW',
  'ORDER_CONFIRMED',
  'ORDER_REJECTED',
  'WAREHOUSE_TASK',
  'PICK_ISSUE',
  'ORDER_READY',
  'COURIER_ASSIGNED',
  'ON_THE_WAY',
  'DELIVERED',
  'FAILED',
  'ORDER_STALE',
  'ACCEPT_LATE',
  'LOW_STOCK',
  'DAILY_ADMIN',
  'DAILY_WAREHOUSE',
] as const;
export type NotificationEvent = (typeof NOTIFICATION_EVENTS)[number];

/** Telegram guruh vazifalari (docs/12 §1.3). `USER` — shaxsiy chat. */
export const CHAT_PURPOSES = ['ADMINS', 'WAREHOUSE', 'COURIERS', 'FINANCE'] as const;
export type ChatPurpose = (typeof CHAT_PURPOSES)[number];
export const TELEGRAM_CHAT_PURPOSES = [...CHAT_PURPOSES, 'USER'] as const;
export type TelegramChatPurpose = (typeof TELEGRAM_CHAT_PURPOSES)[number];

/** Hodisa → guruh (standart; admin "Bildirishnoma sozlamalari" da o'zgartiradi). */
export const DEFAULT_EVENT_ROUTES: Readonly<Record<NotificationEvent, readonly ChatPurpose[]>> = {
  ORDER_NEW: ['ADMINS'],
  ORDER_CONFIRMED: [],
  ORDER_REJECTED: [],
  WAREHOUSE_TASK: ['WAREHOUSE'],
  PICK_ISSUE: ['ADMINS'],
  ORDER_READY: [],
  COURIER_ASSIGNED: ['COURIERS'],
  ON_THE_WAY: [],
  DELIVERED: ['FINANCE'],
  FAILED: ['ADMINS'],
  ORDER_STALE: ['ADMINS'],
  ACCEPT_LATE: ['ADMINS'],
  LOW_STOCK: ['WAREHOUSE'],
  DAILY_ADMIN: ['ADMINS'],
  DAILY_WAREHOUSE: ['WAREHOUSE'],
};

/** Admin sozlamasida ko'rsatiladigan juftliklar (hodisa × guruh). */
export function routeKey(event: NotificationEvent, purpose: ChatPurpose): string {
  return `${event}:${purpose}`;
}

/**
 * Kim oladi (docs/01 §8): `push` — ilova + push; `telegram` — shaxsiy Telegram ham.
 * Agent, omborchi, kuryer o'z xabarlarini shaxsiy botda ham oladi (docs/12 §3);
 * admin/menejer shaxsiy botda faqat matritsadagi "TG" hodisalarni oladi (guruh asosiy).
 */
export type RecipientGroup = 'AGENT' | 'ADMINS' | 'WAREHOUSE' | 'COURIER';
export interface EventRule {
  readonly to: readonly RecipientGroup[];
  /** Admin/menejerga shaxsiy Telegram ham (matritsadagi "Push + TG"). */
  readonly adminTelegram: boolean;
}
export const EVENT_RULES: Readonly<Record<NotificationEvent, EventRule>> = {
  ORDER_NEW: { to: ['ADMINS'], adminTelegram: true },
  ORDER_CONFIRMED: { to: ['AGENT'], adminTelegram: false },
  ORDER_REJECTED: { to: ['AGENT'], adminTelegram: false },
  WAREHOUSE_TASK: { to: ['WAREHOUSE'], adminTelegram: false },
  PICK_ISSUE: { to: ['ADMINS', 'AGENT'], adminTelegram: true },
  ORDER_READY: { to: ['AGENT', 'ADMINS'], adminTelegram: false },
  COURIER_ASSIGNED: { to: ['AGENT', 'COURIER'], adminTelegram: false },
  ON_THE_WAY: { to: ['AGENT'], adminTelegram: false },
  DELIVERED: { to: ['AGENT', 'ADMINS'], adminTelegram: false },
  FAILED: { to: ['AGENT', 'ADMINS'], adminTelegram: true },
  ORDER_STALE: { to: ['ADMINS'], adminTelegram: true },
  ACCEPT_LATE: { to: ['ADMINS'], adminTelegram: true },
  LOW_STOCK: { to: ['ADMINS', 'WAREHOUSE'], adminTelegram: false },
  DAILY_ADMIN: { to: [], adminTelegram: false },
  DAILY_WAREHOUSE: { to: [], adminTelegram: false },
};

/** Eslatmalar (docs/12 §3, ROADMAP B16). */
export const STALE_NEW_MIN = 30;
export const ACCEPT_LATE_MIN = 15;
/** Kunlik hisobotlar (Asia/Tashkent soati). */
export const DAILY_ADMIN_HOUR = 20;
export const DAILY_WAREHOUSE_HOUR = 8;

/** Telegram: bir martalik kodlar. */
export const LINK_CODE_TTL_MIN = 10;
export const GROUP_CODE_TTL_MIN = 60;
/** Outbox: qayta urinishlar. */
export const OUTBOX_MAX_ATTEMPTS = 5;

/** Bot tokeni (`123456789:AA...`). */
export const TELEGRAM_TOKEN_RE = /^\d{5,12}:[\w-]{30,60}$/;

/** Inline tugma: `o:<orderId>:<amal>:<nonce>` (≤ 64 bayt, docs/12 §4). */
export const ORDER_ACTIONS = {
  confirm: 'c',
  reject: 'r',
  back: 'b',
  accept: 'k',
} as const;
export type OrderAction = (typeof ORDER_ACTIONS)[keyof typeof ORDER_ACTIONS];

/** Rad etish sabablari (botdagi tayyor variantlar; erkin matn — ilovada). */
export const BOT_REJECT_REASONS = [
  'Qarz limiti oshgan',
  'Mahsulot yetarli emas',
  "Magazin ma'lumoti noto'g'ri",
  'Takroriy buyurtma',
] as const;

export interface OrderCallback {
  orderId: string;
  /** `c`, `r`, `b`, `k` yoki rad sababi `r0`..`r3`. */
  action: string;
  nonce: string;
}

const CB_RE = /^o:([0-9A-HJKMNP-TV-Z]{26}):(c|r|b|k|r[0-9]):([A-Za-z0-9_-]{8,24})$/;

export function encodeOrderCallback(cb: OrderCallback): string {
  const s = `o:${cb.orderId}:${cb.action}:${cb.nonce}`;
  // Hamma belgilar ASCII — uzunlik = bayt.
  if (s.length > 64) throw new Error('callback_data > 64 bayt');
  return s;
}

export function parseOrderCallback(data: string): OrderCallback | null {
  const m = CB_RE.exec(data);
  if (!m?.[1] || !m[2] || !m[3]) return null;
  return { orderId: m[1], action: m[2], nonce: m[3] };
}

/** `/ulash BRF-7K2Q` (guruhda `/ulash@bot KOD` ham). */
export const GROUP_CODE_RE = /^BRF-[A-HJ-NP-Z2-9]{4}$/;
export function parseCommand(text: string): { cmd: string; arg: string } | null {
  const m = /^\/([a-z_]+)(?:@\w+)?(?:\s+(.*))?$/is.exec(text.trim());
  if (!m?.[1]) return null;
  return { cmd: m[1].toLowerCase(), arg: (m[2] ?? '').trim() };
}

/* ------------------------------------------------------------------ API sxemalari */

export const notificationItemSchema = z.object({
  id: z.number().int().positive(),
  type: z.string(),
  title: z.string(),
  body: z.string().nullable(),
  orderId: z.string().nullable(),
  /** S3 (SMY): bosilganda ochiladigan ichki yo'l. */
  link: z.string().nullable().default(null),
  readAt: z.string().nullable(),
  createdAt: z.string(),
});
export type NotificationItem = z.infer<typeof notificationItemSchema>;

export const notificationListSchema = z.object({
  items: z.array(notificationItemSchema),
  unread: z.number().int().min(0),
});
export type NotificationList = z.infer<typeof notificationListSchema>;

export const notificationQuerySchema = z.object({
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export const notificationsReadSchema = z.union([
  z.object({ ids: z.array(z.number().int().positive()).min(1).max(200) }),
  z.object({ all: z.literal(true) }),
]);
export type NotificationsReadInput = z.infer<typeof notificationsReadSchema>;

export const pushConfigSchema = z.object({ publicKey: z.string().nullable() });
export type PushConfig = z.infer<typeof pushConfigSchema>;

export const pushSubscribeSchema = z.object({
  endpoint: z.url().max(500).startsWith('https://'),
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{80,100}$/),
    auth: z.string().regex(/^[\w-]{16,30}$/),
  }),
});
export type PushSubscribeInput = z.infer<typeof pushSubscribeSchema>;

export const pushUnsubscribeSchema = z.object({ endpoint: z.url().max(500) });

/** Push xabar (service worker o'qiydi). */
export const pushPayloadSchema = z.object({
  title: z.string(),
  body: z.string().optional(),
  url: z.string(),
  tag: z.string().optional(),
  /** Kuryerga yangi topshiriq — ovozli/takrorlanuvchi (docs/01 §8). */
  loud: z.boolean().optional(),
});
export type PushPayload = z.infer<typeof pushPayloadSchema>;

/* ------------------------------------------------------------------ Telegram (admin) */

export const TELEGRAM_BOT_STATUSES = ['DISCONNECTED', 'CONNECTED', 'ERROR'] as const;
export type TelegramBotStatus = (typeof TELEGRAM_BOT_STATUSES)[number];

export const telegramChatSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().nullable(),
  type: z.enum(['PRIVATE', 'GROUP', 'SUPERGROUP']),
  purpose: z.enum(TELEGRAM_CHAT_PURPOSES),
  linkedAt: z.string(),
});
export type TelegramChat = z.infer<typeof telegramChatSchema>;

export const telegramRouteSchema = z.object({
  event: z.enum(NOTIFICATION_EVENTS),
  purpose: z.enum(CHAT_PURPOSES),
  enabled: z.boolean(),
});
export type TelegramRoute = z.infer<typeof telegramRouteSchema>;

export const telegramStatusSchema = z.object({
  status: z.enum(TELEGRAM_BOT_STATUSES),
  /** Shifrlash kaliti serverda sozlanganmi (yo'q bo'lsa token qabul qilinmaydi). */
  configured: z.boolean(),
  bot: z.object({ id: z.number().int(), username: z.string(), name: z.string() }).nullable(),
  tokenLast4: z.string().nullable(),
  lastError: z.string().nullable(),
  lastUpdateAt: z.string().nullable(),
  connectedAt: z.string().nullable(),
  groups: z.array(telegramChatSchema),
  linkedUsers: z.number().int().min(0),
  outbox: z.object({
    pending: z.number().int().min(0),
    failed24h: z.number().int().min(0),
    sent24h: z.number().int().min(0),
  }),
  routes: z.array(telegramRouteSchema),
});
export type TelegramStatus = z.infer<typeof telegramStatusSchema>;

export const telegramTokenSchema = z.object({
  token: z.string().trim().regex(TELEGRAM_TOKEN_RE, 'Token formati noto‘g‘ri'),
});

export const telegramTestSchema = z.object({ purpose: z.enum(TELEGRAM_CHAT_PURPOSES) });

export const telegramGroupCodeInput = z.object({ purpose: z.enum(CHAT_PURPOSES) });
export const telegramGroupCodeSchema = z.object({
  code: z.string(),
  purpose: z.enum(CHAT_PURPOSES),
  expiresAt: z.string(),
  botUsername: z.string(),
});
export type TelegramGroupCode = z.infer<typeof telegramGroupCodeSchema>;

export const telegramRoutesInput = z.object({ routes: z.array(telegramRouteSchema).max(200) });

/* ------------------------------------------------------------------ Telegram (foydalanuvchi) */

export const meTelegramSchema = z.object({
  /** Zavod boti ulanganmi (yo'q bo'lsa — "Admin hali botni ulamagan"). */
  available: z.boolean(),
  botUsername: z.string().nullable(),
  connected: z.boolean(),
  username: z.string().nullable(),
});
export type MeTelegram = z.infer<typeof meTelegramSchema>;

export const meTelegramLinkSchema = z.object({
  url: z.url(),
  expiresAt: z.string(),
});
export type MeTelegramLink = z.infer<typeof meTelegramLinkSchema>;

/* ------------------------------------------------------------------ B27: rol kalitlari (docs/16 §8) */

/**
 * Hodim turi kaliti: hamma kuryerlarga bitta, agentlarga bitta, omborchilarga bitta, adminga alohida.
 * Kalit faqat hodim turini aniqlaydi — bog'lanish uchun Telegram raqami ilovadagi raqamga mos kelishi shart.
 */
export const TELEGRAM_KEY_ROLES = ['ADMIN', 'AGENT', 'WAREHOUSE', 'COURIER'] as const;
export type TelegramKeyRole = (typeof TELEGRAM_KEY_ROLES)[number];
export const TELEGRAM_KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** `XXXX-XXXX-XXXX` (12 belgi, ~60 bit). */
export const TELEGRAM_KEY_RE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
/** Kalitdan keyin telefon ulashish uchun vaqt. */
export const TELEGRAM_KEY_TTL_MIN = 10;
/** Bitta chatdan noto'g'ri kalit urinishlari → blok (daqiqa). */
export const TELEGRAM_KEY_MAX_FAILS = 5;
export const TELEGRAM_KEY_BLOCK_MIN = 60;
/** Telegram bot faqat 48 soatdan yangi xabarlarini o'chira oladi — zaxira bilan 47. */
export const TELEGRAM_PURGE_HOURS = 47;

/** Yozilgan matndan kalit (bo'shliq, chiziqcha, kichik harf — farqi yo'q); noto'g'ri bo'lsa null. */
export function normalizeTelegramKey(input: string): string | null {
  const raw = input.toUpperCase().replace(/[\s-]/g, '');
  if (raw.length !== 12) return null;
  const key = `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8)}`;
  return TELEGRAM_KEY_RE.test(key) ? key : null;
}

export const telegramRoleKeySchema = z.object({
  role: z.enum(TELEGRAM_KEY_ROLES),
  /** null — hali yaratilmagan. */
  key: z.string().nullable(),
  rotatedAt: z.string().nullable(),
});
export type TelegramRoleKey = z.infer<typeof telegramRoleKeySchema>;
export const telegramRoleKeyListSchema = z.array(telegramRoleKeySchema);

export const telegramLinkedUserSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  role: z.string(),
  username: z.string().nullable(),
  phone: z.string().nullable(),
  /** Bog'langan paytdagi raqam (kalit orqali); ilova havolasi bilan ulanganda null. */
  linkedPhone: z.string().nullable(),
  /** Ilovadagi raqam bog'langandan keyin o'zgargan — qayta tasdiqlash kerak. */
  phoneChanged: z.boolean(),
  linkedAt: z.string().nullable(),
});
export type TelegramLinkedUser = z.infer<typeof telegramLinkedUserSchema>;
export const telegramLinkedUserListSchema = z.array(telegramLinkedUserSchema);

/** Shaxsiy Telegram xabarlari: hodisa × hodim turi (R27). */
export const PERSONAL_TARGETS = ['ADMINS', 'AGENT', 'WAREHOUSE', 'COURIER'] as const;
export type PersonalTarget = (typeof PERSONAL_TARGETS)[number];

/** Standart: hodisa shu turga umuman bormasa — null (sozlanmaydi). */
export function defaultPersonalRoute(
  event: NotificationEvent,
  target: PersonalTarget,
): boolean | null {
  const rule = EVENT_RULES[event];
  if (!rule.to.includes(target)) return null;
  return target === 'ADMINS' ? rule.adminTelegram : true;
}

export const telegramPersonalRouteSchema = z.object({
  event: z.enum(NOTIFICATION_EVENTS),
  target: z.enum(PERSONAL_TARGETS),
  enabled: z.boolean(),
});
export type TelegramPersonalRoute = z.infer<typeof telegramPersonalRouteSchema>;
export const telegramPersonalRoutesInput = z.object({
  routes: z.array(telegramPersonalRouteSchema).max(200),
});

export const telegramPurgeSchema = z.object({
  deleted: z.number().int().min(0),
  failed: z.number().int().min(0),
});
export type TelegramPurge = z.infer<typeof telegramPurgeSchema>;
