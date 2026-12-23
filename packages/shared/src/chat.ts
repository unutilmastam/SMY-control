import { z } from 'zod';
import { ROLE_VALUES } from './enums';

/**
 * B54: ichki chat — xodimlar bir-biriga xabar yozadi.
 * Suhbat kaliti (`thread`):
 *  - `all` — barcha xodimlarga;
 *  - `role:COURIER` — bitta rol (kuryerlar, omborchilar, agentlar …);
 *  - `dm:<idA>:<idB>` — ikki kishi (publicId lar alifbo tartibida).
 * VENDOR (SMY) chatda qatnashmaydi.
 */
export const CHAT_ROLES = [
  'ADMIN',
  'MANAGER',
  'WAREHOUSE',
  'COURIER',
  'ACCOUNTANT',
  'OWNER',
  'AGENT',
] as const satisfies readonly (typeof ROLE_VALUES)[number][];
export type ChatRole = (typeof CHAT_ROLES)[number];

export const CHAT_BODY_MAX = 1000;
/** Ochiq suhbatda yangi xabarlarni tekshirish oralig'i. */
export const CHAT_THREAD_POLL_MS = 5_000;
/** Sarlavhadagi chat belgisi — yangi xabarlarni tekshirish oralig'i. */
export const CHAT_BADGE_POLL_MS = 15_000;

const ULID = '[0-9A-HJKMNP-TV-Z]{26}';
const THREAD_RE = new RegExp(`^(all|role:(${CHAT_ROLES.join('|')})|dm:${ULID}:${ULID})$`);

export const chatThreadKeySchema = z.string().regex(THREAD_RE, { error: "Noto'g'ri suhbat" });

export type ChatTarget =
  { kind: 'all' } | { kind: 'role'; role: ChatRole } | { kind: 'user'; a: string; b: string };

/** Suhbat kalitini tahlil qiladi; noto'g'ri bo'lsa — null. */
export function parseChatThread(key: string): ChatTarget | null {
  if (!THREAD_RE.test(key)) return null;
  if (key === 'all') return { kind: 'all' };
  if (key.startsWith('role:')) return { kind: 'role', role: key.slice(5) as ChatRole };
  const [, a = '', b = ''] = key.split(':');
  if (a === b || a > b) return null;
  return { kind: 'user', a, b };
}

/** Ikki kishilik suhbat kaliti (tartib — doim bir xil). */
export function dmThreadKey(me: string, other: string): string {
  return me < other ? `dm:${me}:${other}` : `dm:${other}:${me}`;
}

export function roleThreadKey(role: ChatRole): string {
  return `role:${role}`;
}

/** Ikki kishilik suhbatdagi suhbatdosh (men emas). */
export function dmPeerId(key: string, me: string): string | null {
  const t = parseChatThread(key);
  if (t?.kind !== 'user') return null;
  if (t.a === me) return t.b;
  if (t.b === me) return t.a;
  return null;
}

export const chatPersonSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.enum(ROLE_VALUES),
  avatarUrl: z.string().nullable(),
});
export type ChatPerson = z.infer<typeof chatPersonSchema>;

export const chatMessageSchema = z.object({
  id: z.number().int(),
  thread: z.string(),
  body: z.string(),
  createdAt: z.string(),
  sender: chatPersonSchema,
  mine: z.boolean(),
});
export type ChatMessage = z.infer<typeof chatMessageSchema>;

export const chatThreadSchema = z.object({
  key: z.string(),
  kind: z.enum(['all', 'role', 'user']),
  role: z.enum(ROLE_VALUES).nullable(),
  /** Ikki kishilik suhbatda — suhbatdosh. */
  peer: chatPersonSchema.nullable(),
  last: chatMessageSchema.nullable(),
  unread: z.number().int().nonnegative(),
});
export type ChatThread = z.infer<typeof chatThreadSchema>;

export const chatThreadListSchema = z.object({
  items: z.array(chatThreadSchema),
  /** Barcha suhbatlardagi o'qilmaganlar. */
  unread: z.number().int().nonnegative(),
});
export type ChatThreadList = z.infer<typeof chatThreadListSchema>;

export const chatMessagesQuerySchema = z.object({
  thread: chatThreadKeySchema,
  /** Shu id dan eskilari (yuqoriga varaqlash). */
  before: z.coerce.number().int().positive().optional(),
  /** Shu id dan yangilari (ochiq suhbatni yangilash). */
  after: z.coerce.number().int().nonnegative().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type ChatMessagesQuery = z.input<typeof chatMessagesQuerySchema>;

export const chatMessageListSchema = z.object({
  items: z.array(chatMessageSchema),
  hasMore: z.boolean(),
  /** Suhbat sarlavhasi uchun (suhbat hali bo'sh bo'lsa ham). */
  thread: chatThreadSchema.omit({ last: true, unread: true }),
});
export type ChatMessageList = z.infer<typeof chatMessageListSchema>;

export const chatSendSchema = z.object({
  thread: chatThreadKeySchema,
  body: z
    .string()
    .trim()
    .min(1, { error: "Xabar bo'sh" })
    .max(CHAT_BODY_MAX, { error: 'Xabar juda uzun' }),
});
export type ChatSendInput = z.input<typeof chatSendSchema>;

export const chatReadSchema = z.object({
  thread: chatThreadKeySchema,
  upToId: z.number().int().nonnegative(),
});
export type ChatReadInput = z.input<typeof chatReadSchema>;
