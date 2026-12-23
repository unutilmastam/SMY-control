import { failedOrderListSchema, orderDetailSchema } from '@smy/shared';
import { queryOptions } from '@tanstack/react-query';
import type { AuthSession } from '../../auth/session';

/** B100: "Yetkazilmaganlar" (admin/menejer/ombor — hammasi, agent — o'ziniki). */
export const FAILED_KEY = ['orders', 'failed'] as const;

export const failedOrdersQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: FAILED_KEY,
    queryFn: ({ signal }) => session.request('/orders/failed', failedOrderListSchema, { signal }),
    refetchInterval: 60_000,
  });

/**
 * B101 qayta yuborish: yangi kun belgilanadi (holat FAILED qoladi) — shundan keyin ombor
 * "Tayyor" bosadi.
 */
export function resendOrder(
  session: AuthSession,
  id: string,
  deliveryDate: string,
  version: number,
) {
  return session.request(`/orders/${encodeURIComponent(id)}/reschedule`, orderDetailSchema, {
    method: 'POST',
    body: { deliveryDate, version },
    headers: { 'if-match': String(version) },
  });
}

const pad = (n: number) => String(n).padStart(2, '0');
/** Toshkent bo'yicha bugundan `plus` kun keyingi sana (YYYY-MM-DD). */
export function tashkentDayPlus(plus: number, now: Date = new Date()): string {
  const t = new Date(now.getTime() + 5 * 3_600_000 + plus * 86_400_000);
  return `${String(t.getUTCFullYear())}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** "2026-12-23" → "23.12.2026". */
export function formatDay(iso: string): string {
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}.${m}.${y}` : iso;
}

const dtFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});
export const formatFailAt = (iso: string) => dtFmt.format(new Date(iso));
