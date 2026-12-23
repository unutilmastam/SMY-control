import { RECEIPT_WIDTHS, type DocOrder, type ReceiptWidth } from '@smy/shared';
import type * as ReceiptKit from '@smy/ui/receipt';
import { cacheGet, cacheSet, run } from '../offline/idb';
import {
  allOrderMeta,
  apiPath,
  archiveCached,
  getFolderPath,
  putOrderMeta,
  setFolderPath,
} from './store';

/**
 * B63: ixtiyoriy papka (File System Access API — kompyuterdagi Chrome/Edge).
 * Foydalanuvchi bir marta papka tanlaydi; ilova unga `BARFF hujjatlar/<oy>/<kun raqam magazin>/`
 * ko'rinishida yozadi. Brauzer har ochilganda ruxsatni qayta so'rashi mumkin — "Ruxsat berish".
 */
const HANDLE_KEY = 'docs:folder';
const GEN_KEY = 'docs:folderGen';
const ROOT_DIR = 'BARFF hujjatlar';

type Perm = 'granted' | 'denied' | 'prompt';
interface PermHandle {
  queryPermission(d: { mode: 'readwrite' }): Promise<Perm>;
  requestPermission(d: { mode: 'readwrite' }): Promise<Perm>;
}
type DirHandle = FileSystemDirectoryHandle & PermHandle;
interface PickerWindow {
  showDirectoryPicker(o: { id: string; mode: 'readwrite'; startIn: string }): Promise<DirHandle>;
}

export type FolderStatus = 'unsupported' | 'none' | 'granted' | 'prompt';

export function folderSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

async function handle(): Promise<DirHandle | null> {
  return (await cacheGet<DirHandle>(HANDLE_KEY))?.value ?? null;
}

export async function folderInfo(): Promise<{ status: FolderStatus; name: string | null }> {
  if (!folderSupported()) return { status: 'unsupported', name: null };
  const h = await handle();
  if (!h) return { status: 'none', name: null };
  try {
    const p = await h.queryPermission({ mode: 'readwrite' });
    return { status: p === 'granted' ? 'granted' : 'prompt', name: h.name };
  } catch {
    return { status: 'prompt', name: h.name };
  }
}

async function folderGen(): Promise<number> {
  return (await cacheGet<number>(GEN_KEY))?.value ?? 0;
}

/** Papka tanlash (tugma bosilganda — foydalanuvchi harakati kerak). */
export async function pickFolder(): Promise<boolean> {
  if (!folderSupported()) return false;
  const w = window as unknown as PickerWindow;
  try {
    const h = await w.showDirectoryPicker({
      id: 'barff-docs',
      mode: 'readwrite',
      startIn: 'documents',
    });
    await cacheSet(HANDLE_KEY, h);
    await cacheSet(GEN_KEY, (await folderGen()) + 1);
    return true;
  } catch {
    return false; // bekor qilindi
  }
}

/** Ruxsatni qayta so'rash (tugma bosilganda). */
export async function grantFolder(): Promise<boolean> {
  const h = await handle();
  if (!h) return false;
  try {
    return (await h.requestPermission({ mode: 'readwrite' })) === 'granted';
  } catch {
    return false;
  }
}

export async function forgetFolder(): Promise<void> {
  await run('readwrite', (s) => s.delete(HANDLE_KEY));
}

async function granted(): Promise<DirHandle | null> {
  const h = await handle();
  if (!h) return null;
  try {
    return (await h.queryPermission({ mode: 'readwrite' })) === 'granted' ? h : null;
  } catch {
    return null;
  }
}

/** Windows/macOS fayl nomida taqiqlangan belgilar. */
export function safeName(s: string): string {
  const cleaned = Array.from(s, (ch) =>
    ch.charCodeAt(0) < 32 || '<>:"/\\|?*'.includes(ch) ? ' ' : ch,
  ).join('');
  return (
    cleaned
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[. ]+$/, '')
      .slice(0, 60) || '_'
  );
}

const dayFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tashkent',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** `2026-12/2026-12-15 B-000123 Magazin` */
export function orderDir(item: Pick<DocOrder, 'createdAt' | 'number' | 'shopName'>): string {
  const day = dayFmt.format(new Date(item.createdAt));
  return `${day.slice(0, 7)}/${safeName(`${day} ${item.number} ${item.shopName}`)}`;
}

function ext(blob: Blob, fallback: string): string {
  const t = blob.type;
  if (t.includes('png')) return 'png';
  if (t.includes('webp')) return 'webp';
  if (t.includes('jpeg') || t.includes('jpg')) return 'jpg';
  if (t.includes('pdf')) return 'pdf';
  return fallback;
}

const FILE_NAMES = {
  PACKED_PHOTO: 'yuk-rasmi',
  PROOF_PHOTO: 'yetkazish-rasmi',
  SIGNATURE: 'imzo',
} as const;

async function dirAt(root: FileSystemDirectoryHandle, rel: string) {
  let d = root;
  for (const part of rel.split('/')) d = await d.getDirectoryHandle(part, { create: true });
  return d;
}

async function writeFile(dir: FileSystemDirectoryHandle, name: string, blob: Blob) {
  const fh = await dir.getFileHandle(name, { create: true });
  const w = await fh.createWritable();
  await w.write(blob);
  await w.close();
}

function receiptWidth(): ReceiptWidth {
  const v = Number(localStorage.getItem('barff-receipt-width'));
  return RECEIPT_WIDTHS.find((x) => x === v) ?? 58;
}

/**
 * Brauzer xotirasidagi hujjatlarni papkaga yozish (hali yozilmaganlari).
 * Ruxsat bo'lmasa — hech narsa qilmaydi (0).
 */
export async function exportToFolder(signal?: AbortSignal): Promise<number> {
  const root = await granted();
  if (!root) return 0;
  const gen = await folderGen();
  const pending = (await allOrderMeta()).filter((m) => m.folderGen !== gen);
  if (pending.length === 0) return 0;
  const base = await root.getDirectoryHandle(ROOT_DIR, { create: true });
  let written = 0;
  let receiptKit: typeof ReceiptKit | null = null;
  for (const meta of pending) {
    if (signal?.aborted) break;
    const { item } = meta;
    const rel = orderDir(item);
    const dir = await dirAt(base, rel);
    const put = async (key: string, name: string, blob: Blob) => {
      await writeFile(dir, name, blob);
      await setFolderPath(key, `${rel}/${name}`);
      written++;
    };
    if (item.invoicePath) {
      const pdf = await archiveCached(item.invoicePath);
      if (pdf) await put(item.invoicePath, 'nakladnoy.pdf', pdf);
    }
    for (const f of item.files) {
      const key = apiPath(f.url);
      const blob = await archiveCached(key);
      if (blob) await put(key, `${FILE_NAMES[f.kind]}.${ext(blob, 'jpg')}`, blob);
    }
    if (item.receipts.length > 0) {
      receiptKit ??= await import('@smy/ui/receipt');
      const width = receiptWidth();
      for (const r of item.receipts) {
        const { receiptLines, receiptPng, receiptFooter, qrMatrix } = receiptKit;
        const png = await receiptPng(receiptLines(r.snapshot, width), {
          width,
          qr: qrMatrix(`${location.origin}${r.path}`),
          footer: receiptFooter(r.snapshot, width),
        });
        await writeFile(
          dir,
          `chek-${r.kind === 'DELIVERY' ? 'yetkazish' : 'buyurtma'}-${r.code}.png`,
          png,
        );
        written++;
      }
    }
    await putOrderMeta({ ...meta, folderGen: gen });
  }
  return written;
}

/** Oflayn: papkadan o'qish (ruxsat bo'lsa). */
export async function readFromFolder(path: string): Promise<Blob | null> {
  const rel = await getFolderPath(path);
  if (!rel) return null;
  const root = await granted();
  if (!root) return null;
  try {
    const parts = [ROOT_DIR, ...rel.split('/')];
    const name = parts.pop() ?? '';
    let d: FileSystemDirectoryHandle = root;
    for (const p of parts) d = await d.getDirectoryHandle(p);
    return await (await d.getFileHandle(name)).getFile();
  } catch {
    return null;
  }
}
