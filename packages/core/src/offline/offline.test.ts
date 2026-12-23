import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiRequestError } from '../api/errors';
import { offlineCached, readOfflineCache } from './cachedQuery';
import { cacheClear, cacheGet, cacheSet, resetOfflineDbForTests } from './idb';

describe('oflayn kesh (IndexedDB)', () => {
  beforeEach(async () => {
    resetOfflineDbForTests();
    await cacheClear();
  });

  it('yozish / o‘qish / tozalash', async () => {
    await cacheSet('a', { n: 1 });
    expect((await cacheGet<{ n: number }>('a'))?.value).toEqual({ n: 1 });
    await cacheClear();
    expect(await cacheGet('a')).toBeNull();
  });

  it('internet bor — serverdan va keshga; internet yo‘q — keshdan', async () => {
    let online = true;
    const fn = offlineCached('catalog', () =>
      online ? Promise.resolve(['olma']) : Promise.reject(ApiRequestError.network()),
    );
    expect(await fn()).toEqual(['olma']);
    await new Promise((r) => setTimeout(r, 10));
    online = false;
    expect(await fn()).toEqual(['olma']);
    expect(await readOfflineCache('catalog')).toEqual(['olma']);
  });

  it('internet yo‘q va kesh bo‘sh — xato; server xatosi — keshga qaramaydi', async () => {
    await expect(
      offlineCached('x', () => Promise.reject(ApiRequestError.network()))(),
    ).rejects.toThrow();
    await cacheSet('y', 1);
    await expect(
      offlineCached('y', () => Promise.reject(new ApiRequestError(500, 'INTERNAL', 'x')))(),
    ).rejects.toThrow('x');
  });
});
