/**
 * Oflayn kesh (docs/13 §9): IndexedDB kalit → qiymat. Kutubxonasiz (bundle hajmi), xatoga
 * chidamli: IndexedDB yo'q (private rejim, eski brauzer) yoki xato bo'lsa — jim, kesh yo'q.
 */
const DB_NAME = 'barff-offline';
const DB_VERSION = 2;
const STORE = 'kv';
/** Yuborilmaganlar navbati (docs/13 §9). */
export const OUTBOX_STORE = 'outbox';

export interface CacheEntry<T> {
  value: T;
  /** Saqlangan vaqt (ms). */
  savedAt: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  dbPromise ??= new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
        if (!req.result.objectStoreNames.contains(OUTBOX_STORE)) {
          req.result.createObjectStore(OUTBOX_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        resolve(req.result);
      };
      req.onerror = () => {
        resolve(null);
      };
      req.onblocked = () => {
        resolve(null);
      };
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export function run<T>(
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest,
  store: string = STORE,
): Promise<T | null> {
  return open().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) {
          resolve(null);
          return;
        }
        try {
          const req = fn(db.transaction(store, mode).objectStore(store));
          req.onsuccess = () => {
            resolve((req.result as T | undefined) ?? null);
          };
          req.onerror = () => {
            resolve(null);
          };
        } catch {
          resolve(null);
        }
      }),
  );
}

export function cacheGet<T>(key: string): Promise<CacheEntry<T> | null> {
  return run<CacheEntry<T>>('readonly', (s) => s.get(key));
}

export async function cacheSet(key: string, value: unknown): Promise<void> {
  const entry: CacheEntry<unknown> = { value, savedAt: Date.now() };
  await run('readwrite', (s) => s.put(entry, key));
}

/** Chiqishda — boshqa foydalanuvchi oldingisining ma'lumotini ko'rmasin. */
export async function cacheClear(): Promise<void> {
  await run('readwrite', (s) => s.clear());
}

/** Faqat testlar uchun: ulanishni qayta ochish. */
export function resetOfflineDbForTests(): void {
  dbPromise = null;
}
