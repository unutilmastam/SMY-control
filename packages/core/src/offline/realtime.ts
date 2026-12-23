import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';
import {
  flushOutbox,
  outboxList,
  subscribeOutbox,
  type FlushResult,
  type OutboxEntry,
} from './outbox';

/**
 * Aqlli polling (docs/13 §9, docs/15 §C): ekran faol bo'lsa 10 s, fonda (boshqa ilova, ekran
 * o'chgan) — to'xtaydi; qaytganda darhol yangilanadi. TanStack Query opsiyalari sifatida.
 */
export const REALTIME_ACTIVE_MS = 10_000;

export const realtimeQueryOptions = {
  refetchInterval: REALTIME_ACTIVE_MS,
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: true,
  refetchOnReconnect: true,
} as const;

function subscribeOnline(fn: () => void): () => void {
  window.addEventListener('online', fn);
  window.addEventListener('offline', fn);
  return () => {
    window.removeEventListener('online', fn);
    window.removeEventListener('offline', fn);
  };
}

/** `navigator.onLine` — false bo'lsa aniq internet yo'q (true — bo'lishi mumkin). */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

/** Joriy foydalanuvchining yuborilmaganlari (jonli). */
export function useOutbox(userId: string | null): OutboxEntry[] | null {
  const [entries, setEntries] = useState<OutboxEntry[] | null>(null);
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    const load = () => {
      void outboxList(userId).then((list) => {
        if (alive) setEntries(list);
      });
    };
    load();
    const off = subscribeOutbox(load);
    return () => {
      alive = false;
      off();
    };
  }, [userId]);
  return userId ? entries : [];
}

const RETRY_MS = 30_000;

/**
 * Navbatni avtomatik yuborish: ilova ochilganda, internet qaytganda (`online`), ekranga
 * qaytganda va kutayotgan yozuv bo'lsa har 30 s. Background Sync iOS'da yo'q, token esa
 * xotirada — shuning uchun sahifa ichida (SAVOLLAR).
 */
export function useOutboxSync(
  userId: string | null,
  send: (e: OutboxEntry) => Promise<void>,
  onDone?: (r: FlushResult) => void,
): void {
  const flush = useEffectEvent(() => {
    if (!userId || !navigator.onLine) return;
    void flushOutbox(userId, send).then((r) => {
      if (r.sent.length > 0 || r.failed.length > 0) onDone?.(r);
    });
  });
  useEffect(() => {
    if (!userId) return;
    flush();
    const onOnline = () => {
      flush();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') flush();
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void outboxList(userId).then((l) => {
        if (l.some((e) => e.state === 'pending')) flush();
      });
    }, RETRY_MS);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [userId]);
}
