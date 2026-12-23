import {
  CHAT_BADGE_POLL_MS,
  CHAT_THREAD_POLL_MS,
  chatMessageListSchema,
  chatMessageSchema,
  chatThreadListSchema,
  type ChatReadInput,
  type ChatSendInput,
  type ChatThread,
  type Role,
} from '@smy/shared';
import { queryOptions } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import type { AuthSession } from '../auth/session';

export const CHAT_KEY = ['chat'] as const;

/** Sarlavha belgisi va tepadan tushadigan xabar — umumiy so'rov (B54). */
export function chatThreadsQuery(session: AuthSession, enabled = true) {
  return queryOptions({
    queryKey: [...CHAT_KEY, 'threads'],
    queryFn: ({ signal }) => session.request('/chat/threads', chatThreadListSchema, { signal }),
    refetchInterval: CHAT_BADGE_POLL_MS,
    staleTime: 5_000,
    enabled,
  });
}

export function chatMessagesQuery(session: AuthSession, thread: string) {
  return queryOptions({
    queryKey: [...CHAT_KEY, 'messages', thread],
    queryFn: ({ signal }) =>
      session.request(
        `/chat/messages?thread=${encodeURIComponent(thread)}&limit=100`,
        chatMessageListSchema,
        { signal },
      ),
    refetchInterval: CHAT_THREAD_POLL_MS,
    enabled: thread.length > 0,
  });
}

export function sendChatMessage(session: AuthSession, body: ChatSendInput) {
  return session.request('/chat/messages', chatMessageSchema, { method: 'POST', body });
}

export function markChatRead(session: AuthSession, body: ChatReadInput) {
  return session.request('/chat/read', null, { method: 'POST', body });
}

/** Chat VENDOR (SMY) uchun yo'q. */
export function chatAllowed(role: Role | undefined): boolean {
  return role !== undefined && role !== 'VENDOR';
}

export function chatHref(thread: string): string {
  return `/chat/${encodeURIComponent(thread)}`;
}

/** Suhbat nomi: «Barchaga», «Kuryerlar», yoki suhbatdosh ismi. */
export function threadTitle(t: TFunction, th: Pick<ChatThread, 'kind' | 'role' | 'peer'>): string {
  if (th.kind === 'all') return t('chat.toAll');
  if (th.kind === 'role' && th.role) return t(`chat.roleGroup.${th.role}`);
  return th.peer?.name ?? '';
}

const timeFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  hour: '2-digit',
  minute: '2-digit',
});
const dayFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
});

export function chatTime(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  return dayFmt.format(d) === dayFmt.format(now) ? timeFmt.format(d) : dayFmt.format(d);
}

export function chatClock(iso: string): string {
  return timeFmt.format(new Date(iso));
}

export function chatDay(iso: string): string {
  return dayFmt.format(new Date(iso));
}
