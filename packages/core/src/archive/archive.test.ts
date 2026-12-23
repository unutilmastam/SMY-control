import 'fake-indexeddb/auto';
import type { DocManifest, Receipt } from '@smy/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '../api/errors';
import { AuthSession } from '../auth/session';
import { cacheClear, resetOfflineDbForTests } from '../offline/idb';
import { fakeUser, mockApi, signedInRoutes } from '../test/fake-api';
import { orderDir, safeName } from './folder';
import { canArchiveDocs, docsAutoEnabled, setDocsAuto } from './prefs';
import { archiveGet, archivePut, archivedReceipts, clearArchive, getState } from './store';
import { syncDocuments } from './sync';

const RealResponse = globalThis.Response;

/** jsdom'da Cache Storage yo'q — xotiradagi oddiy nusxa. */
function installCaches() {
  const stores = new Map<string, Map<string, Blob>>();
  const api = {
    open: (name: string) => {
      const m = stores.get(name) ?? new Map<string, Blob>();
      stores.set(name, m);
      return Promise.resolve({
        match: (k: string) => {
          const b = m.get(k);
          return Promise.resolve(b ? { blob: () => Promise.resolve(b) } : undefined);
        },
        put: async (k: string, res: { blob(): Promise<Blob> }) => {
          m.set(k, await res.blob());
        },
      });
    },
    delete: (name: string) => Promise.resolve(stores.delete(name)),
  };
  vi.stubGlobal('caches', api);
  // jsdom Blob'i Node `Response` bilan mos emas.
  vi.stubGlobal(
    'Response',
    class {
      constructor(private readonly body: Blob) {}
      blob() {
        return Promise.resolve(this.body);
      }
    },
  );
}

const receipt = { id: 'R1', kind: 'ORDER', code: 'ABCDEFGHJK', path: '/c/ABCDEFGHJK' } as Receipt;

function manifest(updatedAt: string, resetAt: string | null = null): DocManifest {
  return {
    resetAt,
    items: [
      {
        orderId: '01J00000000000000000000001',
        number: 'B-000001',
        shopName: 'MOCK Magazin',
        createdAt: '2026-12-14T20:00:00.000Z',
        updatedAt,
        invoicePath: '/orders/01J00000000000000000000001/invoice.pdf',
        files: [
          { kind: 'PROOF_PHOTO', url: '/api/v1/files/proofs/a.jpg' },
          { kind: 'SIGNATURE', url: '/api/v1/files/signatures/b.png' },
        ],
        receipts: [receipt],
      },
    ],
    next: null,
    serverTime: updatedAt,
  };
}

function fakeSession(m: () => DocManifest, fail = new Set<string>()) {
  const downloads: string[] = [];
  const session = {
    request: vi.fn(() => Promise.resolve(m())),
    download: vi.fn((path: string) => {
      downloads.push(path);
      if (fail.has(path)) return Promise.reject(new ApiRequestError(404, 'NOT_FOUND', 'yo‘q'));
      return Promise.resolve(new Blob([path], { type: 'image/png' }));
    }),
  };
  return { session: session as unknown as AuthSession, downloads, request: session.request };
}

describe('B63 hujjatlar arxivi', () => {
  beforeEach(async () => {
    resetOfflineDbForTests();
    await cacheClear();
    installCaches();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('serverdan yuklaydi, oflayn o‘qiydi; fayl qayta yuklanmaydi', async () => {
    const { session, downloads } = fakeSession(() => manifest('2026-12-15T05:00:00.000Z'));
    const st = await syncDocuments(session);
    expect(st.orders).toBe(1);
    expect(st.files).toBe(3);
    expect(st.cursor).toEqual({
      since: '2026-12-15T05:00:00.000Z',
      after: '01J00000000000000000000001',
    });
    expect(downloads.sort()).toEqual(
      [
        '/files/proofs/a.jpg',
        '/files/signatures/b.png',
        '/orders/01J00000000000000000000001/invoice.pdf',
      ].sort(),
    );
    expect(await (await archiveGet('/files/proofs/a.jpg'))?.text()).toBe('/files/proofs/a.jpg');
    expect(await archivedReceipts('01J00000000000000000000001')).toEqual([receipt]);

    // Xuddi shu holat — hech narsa qayta yuklanmaydi.
    downloads.length = 0;
    await syncDocuments(session);
    expect(downloads).toEqual([]);
  });

  it('buyurtma o‘zgarsa — faqat nakladnoy yangilanadi', async () => {
    let at = '2026-12-15T05:00:00.000Z';
    const { session, downloads } = fakeSession(() => manifest(at));
    await syncDocuments(session);
    downloads.length = 0;
    at = '2026-12-15T06:00:00.000Z';
    await syncDocuments(session);
    expect(downloads).toEqual(['/orders/01J00000000000000000000001/invoice.pdf']);
  });

  it('ruxsat yo‘q fayl o‘tkaziladi; tarmoq xatosi — holatga yoziladi', async () => {
    const { session } = fakeSession(
      () => manifest('2026-12-15T05:00:00.000Z'),
      new Set(['/orders/01J00000000000000000000001/invoice.pdf']),
    );
    expect((await syncDocuments(session)).files).toBe(2);

    const off = {
      request: () => Promise.reject(ApiRequestError.network()),
    } as unknown as AuthSession;
    await expect(syncDocuments(off)).rejects.toThrow();
    expect((await getState()).error).toBe('network');
  });

  it('B93: server tozalansa — qurilmadagi eski hujjatlar o‘chadi', async () => {
    let m = manifest('2026-12-15T05:00:00.000Z');
    const { session } = fakeSession(() => m);
    await syncDocuments(session);
    expect(await archiveGet('/files/proofs/a.jpg')).not.toBeNull();
    m = { items: [], next: null, serverTime: '2026-12-16T05:00:00.000Z', resetAt: 'R1' };
    const st = await syncDocuments(session);
    expect(st.orders).toBe(0);
    expect(st.cursor).toBeNull();
    expect(st.resetAt).toBe('R1');
    expect(await archiveGet('/files/proofs/a.jpg')).toBeNull();
    expect(await archivedReceipts('01J00000000000000000000001')).toBeNull();
  });

  it('tozalash', async () => {
    const { session } = fakeSession(() => manifest('2026-12-15T05:00:00.000Z'));
    await syncDocuments(session);
    await clearArchive();
    expect(await archiveGet('/files/proofs/a.jpg')).toBeNull();
    expect((await getState()).orders).toBe(0);
  });

  it('papka nomlari: oy/kun raqam magazin, taqiqlangan belgilarsiz', () => {
    expect(safeName('A/B:C*?"<>| ')).toBe('A B C');
    expect(
      orderDir({
        createdAt: '2026-12-14T20:00:00.000Z', // Toshkent: 15-dekabr 01:00
        number: 'B-000001',
        shopName: 'MOCK "Olma" market',
      }),
    ).toBe('2026-12/2026-12-15 B-000001 MOCK Olma market');
  });

  it('sozlama: standart telefon — o‘chiq; rollar', () => {
    localStorage.clear();
    expect(docsAutoEnabled()).toBe(false); // jsdom: pointer fine emas
    setDocsAuto(true);
    expect(docsAutoEnabled()).toBe(true);
    expect(canArchiveDocs('COURIER')).toBe(true);
    expect(canArchiveDocs('VENDOR')).toBe(false);
    expect(canArchiveDocs(undefined)).toBe(false);
  });

  it('internet yo‘q — session.download qurilmadagi arxivdan beradi', async () => {
    vi.stubGlobal('Response', RealResponse); // fake API javoblari uchun
    mockApi(signedInRoutes(fakeUser('ADMIN')));
    const s = new AuthSession();
    await s.bootstrap();
    installCaches();
    expect(s.user?.role).toBe('ADMIN');
    expect(
      await archivePut('/files/proofs/x.jpg', new Blob(['rasm'], { type: 'image/jpeg' })),
    ).toBe(true);
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    expect(await (await s.download('/files/proofs/x.jpg')).text()).toBe('rasm');
    await expect(s.download('/files/proofs/yoq.jpg')).rejects.toThrow();
    s.dispose();
  });
});
