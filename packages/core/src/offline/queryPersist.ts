import { dehydrate, hydrate, type QueryClient } from '@tanstack/react-query';
import { APP_VERSION } from '../version';
import { cacheGet, cacheSet } from './idb';

/**
 * B23 (docs/16 R6): so'rov keshi IndexedDB'da — ilova yopib ochilganda ro'yxatlar darhol
 * (oxirgi ma'lumot bilan) ko'rinadi, server javobi fonda keladi va almashtiradi.
 * Kutubxonasiz (bundle hajmi): `dehydrate`/`hydrate` React Query'ning o'zida bor.
 *
 * - Kalit ilova + foydalanuvchiga bog'langan; chiqishda `cacheClear` hammasini o'chiradi.
 * - Faqat muvaffaqiyatli so'rovlar; `meta: { persist: false }` — saqlanmaydi (maxfiy kalitlar).
 * - Ilova versiyasi o'zgarsa yoki ma'lumot {@link MAX_AGE_MS} dan eski bo'lsa — tiklanmaydi.
 * - Tiklangan ma'lumot "eskirgan" (invalidate) — komponent ochilganda server so'rovi baribir ketadi.
 */
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const MAX_QUERIES = 150;
const SAVE_DELAY_MS = 1000;

interface Persisted {
  version: string;
  savedAt: number;
  state: ReturnType<typeof dehydrate>;
}

export function queryCacheKey(appId: string, userId: string): string {
  return `rq:${appId}:${userId}`;
}

/** Keshdan tiklash (ilova ochilganda, foydalanuvchi ma'lum bo'lsa). */
export async function restoreQueries(
  qc: QueryClient,
  key: string,
  now = Date.now(),
): Promise<void> {
  const hit = await cacheGet<Persisted>(key);
  const data = hit?.value;
  if (data?.version !== APP_VERSION || now - data.savedAt > MAX_AGE_MS) return;
  const queries = data.state.queries.filter((q) => now - q.state.dataUpdatedAt <= MAX_AGE_MS);
  // `hydrate` mavjud yangiroq ma'lumotni almashtirmaydi (dataUpdatedAt bo'yicha).
  hydrate(qc, { mutations: [], queries });
  // Keshdagi ma'lumot "yangi" (staleTime ichida) ko'rinmasin: komponent ochilishi bilan serverdan
  // yangilanadi. Server javobi allaqachon kelgan so'rovlarga tegilmaydi.
  const cache = qc.getQueryCache();
  for (const q of queries) {
    const query = cache.get(q.queryHash);
    if (query?.state.dataUpdatedAt === q.state.dataUpdatedAt) query.invalidate();
  }
}

/** Muvaffaqiyatli so'rovlarni kechiktirib (bir martada) saqlaydi. Qaytaradi — to'xtatish. */
export function persistQueries(qc: QueryClient, getKey: () => string | null): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const save = () => {
    timer = null;
    const key = getKey();
    if (!key) return;
    const state = dehydrate(qc, {
      shouldDehydrateQuery: (q) => q.state.status === 'success' && q.meta?.persist !== false,
    });
    state.queries = state.queries
      .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)
      .slice(0, MAX_QUERIES);
    const value: Persisted = { version: APP_VERSION, savedAt: Date.now(), state };
    void cacheSet(key, value).catch(() => undefined);
  };
  const unsubscribe = qc.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    timer ??= setTimeout(save, SAVE_DELAY_MS);
  });
  return () => {
    unsubscribe();
    if (timer) clearTimeout(timer);
  };
}
