import { isApiError } from '../api/errors';
import { OUTBOX_STORE, run } from './idb';

/**
 * Yuborilmaganlar navbati (docs/13 §9): internet yo'qligida olingan buyurtma va yangi magazinlar
 * IndexedDB'da saqlanadi va internet qaytganda tartib bilan yuboriladi. `id` — clientId (ULID),
 * server shu bo'yicha idempotent: ikki marta yuborilsa ham bitta yozuv.
 *
 * Magazin avval yuboriladi; buyurtma `shopClientId` bilan keladi — server uni o'zi topadi
 * (client_id almashtirish serverda, docs/13 §9).
 */
export type OutboxKind = 'shop' | 'order';
export type OutboxState = 'pending' | 'failed';

export interface OutboxEntry {
  id: string;
  kind: OutboxKind;
  /** Kimniki — boshqa foydalanuvchi kirsa, uning nomidan yuborilmaydi. */
  userId: string;
  body: unknown;
  /** Ro'yxatda ko'rinadigan nom (magazin nomi). */
  label: string;
  amount: number | null;
  /** Buyurtma offline yaratilgan magazinga bog'liq bo'lsa — o'sha magazin clientId. */
  dependsOn: string | null;
  createdAt: number;
  attempts: number;
  state: OutboxState;
  error: { code: string; message: string } | null;
}

export type NewOutboxEntry = Omit<OutboxEntry, 'createdAt' | 'attempts' | 'state' | 'error'>;

const listeners = new Set<() => void>();

function notify(): void {
  for (const l of listeners) l();
}

export function subscribeOutbox(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export async function outboxAll(): Promise<OutboxEntry[]> {
  const rows = (await run<OutboxEntry[]>('readonly', (s) => s.getAll(), OUTBOX_STORE)) ?? [];
  return rows.sort((a, b) => a.createdAt - b.createdAt);
}

export async function outboxList(userId: string): Promise<OutboxEntry[]> {
  return (await outboxAll()).filter((e) => e.userId === userId);
}

async function put(e: OutboxEntry): Promise<void> {
  await run('readwrite', (s) => s.put(e), OUTBOX_STORE);
}

export async function outboxAdd(e: NewOutboxEntry, now = Date.now()): Promise<OutboxEntry> {
  const entry: OutboxEntry = { ...e, createdAt: now, attempts: 0, state: 'pending', error: null };
  await put(entry);
  notify();
  return entry;
}

export async function outboxRemove(id: string): Promise<void> {
  await run('readwrite', (s) => s.delete(id), OUTBOX_STORE);
  notify();
}

/** "Qayta urinish": xato holatini tozalaydi. */
export async function outboxRetry(id: string): Promise<void> {
  const all = await outboxAll();
  const e = all.find((x) => x.id === id);
  if (!e) return;
  await put({ ...e, state: 'pending', error: null });
  notify();
}

/** Faqat testlar uchun. */
export async function outboxClearForTests(): Promise<void> {
  await run('readwrite', (s) => s.clear(), OUTBOX_STORE);
  notify();
}

export interface FlushResult {
  sent: OutboxEntry[];
  failed: OutboxEntry[];
  /** Internet yo'q — qolganlari keyin. */
  offline: boolean;
}

let flushing: Promise<FlushResult> | null = null;

/**
 * Navbatni yuborish. Bir vaqtda bitta (ikki marta bosish / online + ochilish birga kelsa).
 * Tarmoq xatosi — to'xtaydi, yozuvlar qoladi. Server rad etsa (4xx) — `failed`, foydalanuvchi
 * "Yuborilmaganlar" ekranida ko'radi. Magazini yuborilmagan buyurtma kutadi.
 */
export function flushOutbox(
  userId: string,
  send: (e: OutboxEntry) => Promise<void>,
): Promise<FlushResult> {
  flushing ??= (async () => {
    const result: FlushResult = { sent: [], failed: [], offline: false };
    try {
      const entries = (await outboxList(userId)).filter((e) => e.state === 'pending');
      // Magazinlar oldin.
      entries.sort((a, b) =>
        a.kind === b.kind ? a.createdAt - b.createdAt : a.kind === 'shop' ? -1 : 1,
      );
      const waiting = new Set(
        (await outboxList(userId)).filter((e) => e.kind === 'shop').map((e) => e.id),
      );
      for (const e of entries) {
        if (e.dependsOn && waiting.has(e.dependsOn)) continue;
        try {
          await send(e);
          await run('readwrite', (s) => s.delete(e.id), OUTBOX_STORE);
          waiting.delete(e.id);
          result.sent.push(e);
        } catch (err) {
          if (!isApiError(err) || err.isNetwork || err.status >= 500 || err.status === 401) {
            // Internet/server vaqtincha — keyin qayta.
            await put({ ...e, attempts: e.attempts + 1 });
            result.offline = true;
            break;
          }
          const failed: OutboxEntry = {
            ...e,
            attempts: e.attempts + 1,
            state: 'failed',
            error: { code: err.code, message: err.message },
          };
          await put(failed);
          result.failed.push(failed);
        }
      }
    } finally {
      flushing = null;
      notify();
    }
    return result;
  })();
  return flushing;
}
