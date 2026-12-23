import {
  stockListSchema,
  stockMovementListSchema,
  stockRowSchema,
  type StockMovementInput,
} from '@smy/shared';
import { queryOptions } from '@tanstack/react-query';
import type { AuthSession } from '../auth/session';

/** Qoldiq (B12): Ombor ilovasi va Admin → Ombor bo'limi uchun umumiy. */
export const STOCK_KEY = ['stock'] as const;

export interface StockFilter {
  q: string;
  low: boolean;
}

export function stockPath(f: StockFilter): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set('q', f.q.trim());
  if (f.low) p.set('low', 'true');
  const s = p.toString();
  return s ? `/stock?${s}` : '/stock';
}

export const stockQuery = (session: AuthSession, f: StockFilter) =>
  queryOptions({
    queryKey: [...STOCK_KEY, 'list', f],
    queryFn: ({ signal }) => session.request(stockPath(f), stockListSchema, { signal }),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    placeholderData: (prev) => prev,
  });

export const stockMovementsQuery = (session: AuthSession, productId: string) =>
  queryOptions({
    queryKey: [...STOCK_KEY, 'movements', productId],
    queryFn: ({ signal }) =>
      session.request(
        `/stock/movements?productId=${encodeURIComponent(productId)}&limit=50`,
        stockMovementListSchema,
        { signal },
      ),
  });

export function addStockMovement(session: AuthSession, body: StockMovementInput) {
  return session.request('/stock/movements', stockRowSchema, { method: 'POST', body });
}
