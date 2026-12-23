import {
  debtDetailSchema,
  debtListSchema,
  type DebtExtendInput,
  type DebtFilter,
  type DebtPayInput,
} from '@smy/shared';
import { queryOptions } from '@tanstack/react-query';
import type { AuthSession } from '../auth/session';

export const DEBTS_KEY = ['debts'] as const;

export function debtListQuery(session: AuthSession, filter: DebtFilter, q: string) {
  const params = new URLSearchParams({ filter });
  if (q.trim()) params.set('q', q.trim());
  return queryOptions({
    queryKey: [...DEBTS_KEY, 'list', filter, q.trim()],
    queryFn: ({ signal }) =>
      session.request(`/debts?${params.toString()}`, debtListSchema, { signal }),
    staleTime: 15_000,
  });
}

export function debtDetailQuery(session: AuthSession, shopId: string) {
  return queryOptions({
    queryKey: [...DEBTS_KEY, 'detail', shopId],
    queryFn: ({ signal }) =>
      session.request(`/debts/${encodeURIComponent(shopId)}`, debtDetailSchema, { signal }),
    enabled: shopId.length > 0,
  });
}

export function payDebt(session: AuthSession, shopId: string, body: DebtPayInput) {
  return session.request(`/debts/${encodeURIComponent(shopId)}/pay`, debtDetailSchema, {
    method: 'POST',
    body,
  });
}

export function extendDebt(session: AuthSession, shopId: string, body: DebtExtendInput) {
  return session.request(`/debts/${encodeURIComponent(shopId)}/extend`, debtDetailSchema, {
    method: 'POST',
    body,
  });
}

const dayFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'UTC',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const dateTimeFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** "2026-12-20" → "20.12.2026". */
export function fmtDay(day: string): string {
  return dayFmt.format(new Date(`${day}T00:00:00Z`));
}

export function fmtDateTime(iso: string): string {
  return dateTimeFmt.format(new Date(iso));
}
