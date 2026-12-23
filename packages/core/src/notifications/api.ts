import {
  meTelegramLinkSchema,
  meTelegramSchema,
  notificationListSchema,
  pushConfigSchema,
  type AppId,
  type NotificationsReadInput,
  type PushSubscribeInput,
} from '@smy/shared';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import type { AuthSession } from '../auth/session';

export const NOTIFICATIONS_KEY = ['notifications'] as const;
export const ME_TELEGRAM_KEY = ['me', 'telegram'] as const;
/** Qo'ng'iroqcha hisoblagichi — fon so'rovi (docs/12 §5). */
export const BADGE_POLL_MS = 60_000;
const PAGE = 30;

export function notificationBadgeQuery(session: AuthSession) {
  return queryOptions({
    queryKey: [...NOTIFICATIONS_KEY, 'badge'],
    queryFn: ({ signal }) =>
      session.request('/notifications?limit=1', notificationListSchema, { signal }),
    refetchInterval: BADGE_POLL_MS,
    staleTime: 15_000,
  });
}

export function notificationListQuery(session: AuthSession) {
  return infiniteQueryOptions({
    queryKey: [...NOTIFICATIONS_KEY, 'list'],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      session.request(
        `/notifications?limit=${PAGE}${pageParam ? `&before=${pageParam}` : ''}`,
        notificationListSchema,
        { signal },
      ),
    getNextPageParam: (last) =>
      last.items.length < PAGE ? undefined : last.items[last.items.length - 1]?.id,
  });
}

export function markNotificationsRead(session: AuthSession, body: NotificationsReadInput) {
  return session.request('/notifications/read', null, { method: 'POST', body });
}

/** Bildirishnoma bosilganda ochiladigan ichki yo'l (ilova bo'yicha). */
export function notificationHref(app: AppId, orderId: string | null): string | null {
  if (!orderId) return null;
  const id = encodeURIComponent(orderId);
  switch (app) {
    case 'diler':
    case 'admin':
      return `/orders/${id}`;
    case 'ombor':
      return `/pick/${id}`;
    case 'kuryer':
      return `/task/${id}`;
    default:
      return null;
  }
}

/* ----------------------------------------------------------------- Push (docs/12 §5) */

export type PushSupport = 'ok' | 'unsupported' | 'ios-install';

function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
}

/** iPhone'da push faqat bosh ekranga o'rnatilgan PWA'da ishlaydi (docs/08). */
export function pushSupport(): PushSupport {
  if (typeof window === 'undefined') return 'unsupported';
  const has = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (isIos() && !isStandalone()) return 'ios-install';
  return has ? 'ok' : 'unsupported';
}

function b64urlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function bytesToB64url(buf: ArrayBuffer | null): string {
  if (!buf) return '';
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function sameKey(a: ArrayBuffer | null, b: Uint8Array): boolean {
  if (!a) return true; // brauzer kalitni ko'rsatmasa — tekshirmaymiz
  const x = new Uint8Array(a);
  return x.length === b.length && x.every((v, i) => v === b[i]);
}

export async function currentPushSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== 'ok') return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export class PushError extends Error {
  constructor(readonly code: 'denied' | 'not-configured' | 'unsupported') {
    super(code);
  }
}

/** Ruxsat so'raydi, obuna bo'ladi va serverga yuboradi. */
export async function enablePush(session: AuthSession): Promise<void> {
  if (pushSupport() !== 'ok') throw new PushError('unsupported');
  // iPhone (Safari) ruxsat oynasini faqat bosishning o'zida ko'rsatadi — tarmoq
  // so'rovidan OLDIN so'raladi, aks holda oyna chiqmay "rad etildi" bo'ladi.
  const perm =
    Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (perm !== 'granted') throw new PushError('denied');
  const { publicKey } = await session.request('/push/config', pushConfigSchema);
  if (!publicKey) throw new PushError('not-configured');
  const reg = await navigator.serviceWorker.ready;
  const key = b64urlToBytes(publicKey);
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub.options.applicationServerKey, key)) {
    // Server kaliti almashgan — eski obuna endi ishlamaydi.
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const body: PushSubscribeInput = {
    endpoint: sub.endpoint,
    keys: { p256dh: bytesToB64url(sub.getKey('p256dh')), auth: bytesToB64url(sub.getKey('auth')) },
  };
  await session.request('/push/subscribe', null, { method: 'POST', body });
}

export async function disablePush(session: AuthSession): Promise<void> {
  const sub = await currentPushSubscription();
  if (!sub) return;
  await session
    .request('/push/subscribe', null, { method: 'DELETE', body: { endpoint: sub.endpoint } })
    .catch(() => undefined);
  await sub.unsubscribe();
}

/* ----------------------------------------------------------------- Telegram (shaxsiy) */

export function meTelegramQuery(session: AuthSession) {
  return queryOptions({
    queryKey: ME_TELEGRAM_KEY,
    queryFn: ({ signal }) => session.request('/me/telegram', meTelegramSchema, { signal }),
  });
}

export function createTelegramLink(session: AuthSession) {
  return session.request('/me/telegram/link', meTelegramLinkSchema, { method: 'POST' });
}

export function unlinkTelegram(session: AuthSession) {
  return session.request('/me/telegram', null, { method: 'DELETE' });
}
