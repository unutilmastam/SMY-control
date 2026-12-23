import type { AuthSession } from '../auth/session';
import { docsAutoEnabled } from './prefs';
import { clearArchive, getState, setState, type ArchiveState } from './store';
import { syncDocuments } from './sync';

/**
 * B63: fon sinxroni — kirishdan keyin, har 10 daqiqada va internet qaytganda.
 * Faqat sozlama yoqilgan bo'lsa; chiqishda to'xtaydi.
 */
const INTERVAL_MS = 10 * 60_000;

let session: AuthSession | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let running: Promise<ArchiveState | null> | null = null;
let ctrl: AbortController | null = null;
let unsubscribe: (() => void) | null = null;
const listeners = new Set<() => void>();

const emit = () => {
  for (const fn of listeners) fn();
};

export function onArchiveChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function isSyncing(): boolean {
  return running !== null;
}

/** Hozir sinxronlash (fon yoki "Hozir yangilash" tugmasi). */
export function syncNow(s: AuthSession): Promise<ArchiveState | null> {
  if (running) return running;
  const user = s.user;
  if (!user || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return Promise.resolve(null);
  }
  ctrl = new AbortController();
  const signal = ctrl.signal;
  running = (async () => {
    const st = await getState();
    // Boshqa xodim kirdi — avvalgi arxiv shu qurilmada qolmaydi.
    if (st.owner !== user.id) {
      await clearArchive();
      await setState({ owner: user.id });
    }
    const out = await syncDocuments(s, signal);
    const folder = await import('./folder');
    if (folder.folderSupported()) await folder.exportToFolder(signal);
    return out;
  })()
    .catch(() => null)
    .finally(() => {
      running = null;
      ctrl = null;
      emit();
    });
  emit();
  return running;
}

function kick() {
  if (session && docsAutoEnabled()) void syncNow(session);
}

export function startDocArchive(s: AuthSession): void {
  if (session) {
    kick();
    return;
  }
  session = s;
  if ('storage' in navigator) void navigator.storage.persist().catch(() => false);
  kick();
  timer = setInterval(kick, INTERVAL_MS);
  window.addEventListener('online', kick);
  unsubscribe = s.subscribe(() => {
    if (s.getState().status === 'anonymous') stopDocArchive();
  });
}

export function stopDocArchive(): void {
  ctrl?.abort();
  if (timer) clearInterval(timer);
  timer = null;
  window.removeEventListener('online', kick);
  unsubscribe?.();
  unsubscribe = null;
  session = null;
}
