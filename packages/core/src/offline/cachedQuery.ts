import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useEffect } from 'react';
import { isApiError } from '../api/errors';
import { cacheGet, cacheSet } from './idb';

/**
 * So'rov natijasini IndexedDB'ga yozib boradi; internet yo'q bo'lsa (NETWORK) — keshdagisini
 * qaytaradi (docs/13 §9). Server xatosi (4xx/5xx) — kesh emas, xato ko'rsatiladi.
 * Kalit foydalanuvchiga bog'lanadi (chiqishda `cacheClear`).
 */
export function offlineCached<T>(key: string, fetcher: () => Promise<T>): () => Promise<T> {
  return async () => {
    try {
      const value = await fetcher();
      void cacheSet(key, value);
      return value;
    } catch (e) {
      if (isApiError(e) && e.isNetwork) {
        const hit = await cacheGet<T>(key);
        if (hit) return hit.value;
      }
      throw e;
    }
  };
}

/** Ilova ochilganda keshni darhol ko'rsatish (keyin serverdan yangilanadi). */
export async function readOfflineCache<T>(key: string): Promise<T | undefined> {
  return (await cacheGet<T>(key))?.value;
}

/**
 * Ilova ochilganda so'rov hali kelmagan bo'lsa — keshdagi ma'lumot darhol ko'rsatiladi
 * (skeleton o'rniga), server javobi kelgach almashtiriladi.
 */
export function useOfflinePrefill(queryKey: QueryKey, cacheKey: string): void {
  const qc = useQueryClient();
  // queryKey massiv — har renderda yangi; JSON bo'yicha solishtiriladi.
  const keyJson = JSON.stringify(queryKey);
  useEffect(() => {
    const key = JSON.parse(keyJson) as QueryKey;
    let alive = true;
    void readOfflineCache(cacheKey).then((value) => {
      if (alive && value !== undefined && qc.getQueryData(key) === undefined) {
        // updatedAt: 0 — "eskirgan", shuning uchun server so'rovi baribir ketadi.
        qc.setQueryData(key, value, { updatedAt: 0 });
      }
    });
    return () => {
      alive = false;
    };
  }, [qc, cacheKey, keyJson]);
}
