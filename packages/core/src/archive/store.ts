import { API_PREFIX, type DocOrder } from '@smy/shared';
import { cacheGet, cacheSet, run } from '../offline/idb';

/**
 * B63: hujjatlar arxivi — qurilmadagi saqlash joyi.
 * Fayllar (rasm, imzo, nakladnoy PDF) — Cache Storage; buyurtma ma'lumoti va cheklar — IndexedDB.
 * Kalit — API yo'li (`/files/...`, `/orders/:id/invoice.pdf`), `session.download` bilan bir xil.
 */
const CACHE = 'barff-docs-v1';
const ORDER_PREFIX = 'docs:order:';
const STATE_KEY = 'docs:state';
const FILE_PREFIX = 'docs:file:';

export interface ArchivedOrder {
  item: DocOrder;
  /** Papkaga yozilgan avlod (`docs:folderGen`); `null` — hali yozilmagan. */
  folderGen: number | null;
}

export interface ArchiveState {
  cursor: { since: string; after: string } | null;
  lastSync: number | null;
  orders: number;
  files: number;
  error: string | null;
  /** Arxiv egasi (foydalanuvchi ID) — boshqa xodim kirsa arxiv tozalanadi. */
  owner: string | null;
  /** B93: server tozalangan vaqt — boshqacha bo'lsa arxiv eskirgan. */
  resetAt?: string | null;
}

export const EMPTY_STATE: ArchiveState = {
  cursor: null,
  lastSync: null,
  orders: 0,
  files: 0,
  error: null,
  owner: null,
};

const keyUrl = (path: string) => `${location.origin}/__barff-docs${path}`;

async function openCache(): Promise<Cache | null> {
  try {
    return typeof caches === 'undefined' ? null : await caches.open(CACHE);
  } catch {
    return null;
  }
}

export async function archiveHas(path: string): Promise<boolean> {
  const c = await openCache();
  if (!c) return false;
  try {
    return (await c.match(keyUrl(path))) !== undefined;
  } catch {
    return false;
  }
}

export async function archivePut(path: string, blob: Blob): Promise<boolean> {
  const c = await openCache();
  if (!c) return false;
  try {
    await c.put(
      keyUrl(path),
      new Response(blob, {
        headers: { 'content-type': blob.type || 'application/octet-stream' },
      }),
    );
    return true;
  } catch {
    return false;
  }
}

/** Faqat brauzer xotirasidan. */
export async function archiveCached(path: string): Promise<Blob | null> {
  const c = await openCache();
  if (!c) return null;
  try {
    const res = await c.match(keyUrl(path));
    return res ? await res.blob() : null;
  } catch {
    return null;
  }
}

/** Oflayn: avval brauzer xotirasi, keyin tanlangan papka. */
export async function archiveGet(path: string): Promise<Blob | null> {
  const cached = await archiveCached(path);
  if (cached) return cached;
  try {
    const { readFromFolder } = await import('./folder');
    return await readFromFolder(path);
  } catch {
    return null;
  }
}

export async function getOrderMeta(orderId: string): Promise<ArchivedOrder | null> {
  return (await cacheGet<ArchivedOrder>(ORDER_PREFIX + orderId))?.value ?? null;
}

export async function putOrderMeta(meta: ArchivedOrder): Promise<void> {
  await cacheSet(ORDER_PREFIX + meta.item.orderId, meta);
}

export async function allOrderMeta(): Promise<ArchivedOrder[]> {
  const rows = await run<{ value: ArchivedOrder }[]>('readonly', (s) =>
    s.getAll(IDBKeyRange.bound(ORDER_PREFIX, `${ORDER_PREFIX}￿`)),
  );
  return (rows ?? []).map((r) => r.value);
}

/** Oflayn cheklar (OrderDocuments). */
export async function archivedReceipts(orderId: string): Promise<DocOrder['receipts'] | null> {
  return (await getOrderMeta(orderId))?.item.receipts ?? null;
}

export async function getState(): Promise<ArchiveState> {
  return (await cacheGet<ArchiveState>(STATE_KEY))?.value ?? EMPTY_STATE;
}

export async function setState(patch: Partial<ArchiveState>): Promise<ArchiveState> {
  const next = { ...(await getState()), ...patch };
  await cacheSet(STATE_KEY, next);
  return next;
}

/** Papkadagi nisbiy yo'l (oflayn o'qish uchun). */
export async function getFolderPath(path: string): Promise<string | null> {
  return (await cacheGet<string>(FILE_PREFIX + path))?.value ?? null;
}

export async function setFolderPath(path: string, rel: string): Promise<void> {
  await cacheSet(FILE_PREFIX + path, rel);
}

/** Hammasini o'chirish (sozlamada "Tozalash"). */
export async function clearArchive(): Promise<void> {
  try {
    if (typeof caches !== 'undefined') await caches.delete(CACHE);
  } catch {
    // jim
  }
  await run('readwrite', (s) => s.delete(IDBKeyRange.bound('docs:', 'docs:￿')));
}

/** `/api/v1/files/x` → `/files/x` (session.download kaliti). */
export function apiPath(url: string): string {
  return url.startsWith(API_PREFIX) ? url.slice(API_PREFIX.length) : url;
}
