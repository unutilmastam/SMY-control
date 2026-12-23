import type { TFunction } from 'i18next';
import { getPendingApply, getRegistration, onPendingUpdate } from './update';

/**
 * B74: Sozlamalar → "Ilovani yangilash" (faqat Sozlamalar sahifasi bilan yuklanadi).
 * Oyna "Keyinroq" bilan yopilgan yoki ko'rilmay qolgan bo'lsa — shu yerdan qayta ochiladi.
 */
export function hasPendingUpdate(): boolean {
  return getPendingApply() !== null;
}

/** Yangi SW o'rnatilishini kutish chegarasi. */
export const UPDATE_CHECK_TIMEOUT_MS = 20_000;

function waitForPending(ms: number): Promise<boolean> {
  if (hasPendingUpdate()) return Promise.resolve(true);
  return new Promise((resolve) => {
    const off = onPendingUpdate(() => {
      window.clearTimeout(id);
      resolve(true);
    });
    const id = window.setTimeout(() => {
      off();
      resolve(hasPendingUpdate());
    }, ms);
  });
}

const isOnline = (): boolean => navigator.onLine;

export type UpdateCheckResult = 'ready' | 'latest' | 'offline';

/** Serverdan yangi versiyani so'raydi: topilsa `ready`, aks holda `latest`. */
export async function checkForUpdateNow(): Promise<UpdateCheckResult> {
  if (hasPendingUpdate()) return 'ready';
  if (!isOnline()) return 'offline';
  const reg = getRegistration();
  if (!reg) return 'latest';
  try {
    await reg.update();
  } catch {
    return isOnline() ? 'latest' : 'offline';
  }
  if (!reg.installing && !reg.waiting) return hasPendingUpdate() ? 'ready' : 'latest';
  return (await waitForPending(UPDATE_CHECK_TIMEOUT_MS)) ? 'ready' : 'latest';
}

/** Kutilayotgan yangilanish oynasini qayta ochadi. */
export function reopenUpdateDialog(t: TFunction): boolean {
  const apply = getPendingApply();
  if (!apply) return false;
  void import('./UpdateDialog').then((m) => {
    m.mountUpdateDialog(t, apply);
  });
  return true;
}
