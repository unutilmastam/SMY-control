import type { AuthSession } from '../auth/session';
import { receiptSchema, type ReceiptKind, type ReceiptMethod } from '@smy/shared';

/** Chek yaratish (docs/14): diler — ORDER, kuryer — DELIVERY. */
export function createReceipt(session: AuthSession, orderId: string, kind: ReceiptKind = 'ORDER') {
  return session.request(`/orders/${encodeURIComponent(orderId)}/receipts`, receiptSchema, {
    method: 'POST',
    body: { kind },
  });
}

/** Statistika uchun (docs/14 §5): xato bo'lsa jim — chek baribir berilgan. */
export function markPrinted(session: AuthSession, receiptId: string, method: ReceiptMethod) {
  return session
    .request(`/receipts/${encodeURIComponent(receiptId)}/printed`, null, {
      method: 'POST',
      body: { method },
    })
    .catch(() => undefined);
}

export function publicReceiptUrl(path: string): string {
  return `${window.location.origin}${path}`;
}
