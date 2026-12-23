import { faceIdOnDevice } from './passkey';

/**
 * B99: Face ID qulfi. Shu qurilmada Face ID yoqilgan bo'lsa — ilova har ochilganda (va 3 daqiqadan
 * ko'p fonda turib qaytganda) qulflanadi, ichkariga faqat Face ID'dan keyin kiriladi. Kirish
 * oynasidan hozirgina kirgan foydalanuvchi qayta so'ralmaydi.
 */
export const LOCK_AFTER_MS = 3 * 60_000;

let locked = faceIdOnDevice();
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

export const lockStore = {
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  get: () => locked,
  lock: () => {
    if (!faceIdOnDevice() || locked) return;
    locked = true;
    emit();
  },
  unlock: () => {
    if (!locked) return;
    locked = false;
    emit();
  },
};

let hiddenAt: number | null = null;
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else if (hiddenAt !== null) {
      if (Date.now() - hiddenAt > LOCK_AFTER_MS) lockStore.lock();
      hiddenAt = null;
    }
  });
}
