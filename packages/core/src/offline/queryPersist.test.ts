import 'fake-indexeddb/auto';
import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';
import { cacheClear, cacheGet, resetOfflineDbForTests } from './idb';
import { persistQueries, queryCacheKey, restoreQueries } from './queryPersist';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('so‘rov keshi (B23)', () => {
  beforeEach(async () => {
    resetOfflineDbForTests();
    await cacheClear();
  });

  it('muvaffaqiyatli so‘rov saqlanadi va yangi ilovada tiklanadi; maxfiysi — yo‘q', async () => {
    const key = queryCacheKey('admin', 'u1');
    const a = new QueryClient();
    const stop = persistQueries(a, () => key);
    await a.query({ queryKey: ['orders'], queryFn: () => Promise.resolve([1, 2]) });
    await a.query({
      queryKey: ['tg-keys'],
      queryFn: () => Promise.resolve(['SECRET']),
      meta: { persist: false },
    });
    await wait(1200);
    stop();
    expect(await cacheGet(key)).not.toBeNull();

    const b = new QueryClient();
    await restoreQueries(b, key);
    expect(b.getQueryData(['orders'])).toEqual([1, 2]);
    // Tiklangan ma'lumot eskirgan: sahifa ochilganda serverdan yangilanadi.
    expect(b.getQueryState(['orders'])?.isInvalidated).toBe(true);
    expect(b.getQueryData(['tg-keys'])).toBeUndefined();
    // Boshqa foydalanuvchi — boshqa kalit.
    const c = new QueryClient();
    await restoreQueries(c, queryCacheKey('admin', 'u2'));
    expect(c.getQueryData(['orders'])).toBeUndefined();
  });

  it('juda eski kesh tiklanmaydi', async () => {
    const key = queryCacheKey('diler', 'u1');
    const a = new QueryClient();
    const stop = persistQueries(a, () => key);
    await a.query({ queryKey: ['x'], queryFn: () => Promise.resolve(1) });
    await wait(1200);
    stop();
    const b = new QueryClient();
    await restoreQueries(b, key, Date.now() + 4 * 24 * 60 * 60 * 1000);
    expect(b.getQueryData(['x'])).toBeUndefined();
  });
});
