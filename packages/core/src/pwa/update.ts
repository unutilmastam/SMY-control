import type { TFunction } from 'i18next';
import { pageMessagesReady } from '../i18n';

/**
 * Yangi versiya (docs/08 §5): avtomatik qayta yuklash YO'Q — kuryer forma to'ldirayotgan
 * bo'lishi mumkin. B72: ekran o'rtasida oyna (alohida chunk), foydalanuvchi o'zi bosadi.
 * B74: kutilayotgan yangilanish eslab qolinadi — Sozlamalar → "Ilovani yangilash" uni qayta ochadi.
 */
let pendingApply: (() => void) | null = null;
let registration: ServiceWorkerRegistration | undefined;
const waiters = new Set<() => void>();

export function showUpdateReady(t: TFunction, apply: () => void): void {
  pendingApply = apply;
  for (const w of waiters) w();
  waiters.clear();
  // `pwa.*` matnlari sahifa bo'limlarida (lazy) — yuklanishini kutamiz.
  void Promise.all([pageMessagesReady(), import('./UpdateDialog')]).then(([, m]) => {
    m.mountUpdateDialog(t, apply);
  });
}

/** Har soatda yangi versiya bormi — uzoq ochiq turadigan ilovalar (ombor, admin) uchun. */
export function checkForUpdatesHourly(reg: ServiceWorkerRegistration | undefined): void {
  if (!reg) return;
  registration = reg;
  setInterval(
    () => {
      if (navigator.onLine) void reg.update().catch(() => undefined);
    },
    60 * 60 * 1000,
  );
}

/** B74: holat — `update-check.ts` (Sozlamalar, lazy) o'qiydi. */
export function getPendingApply(): (() => void) | null {
  return pendingApply;
}

export function getRegistration(): ServiceWorkerRegistration | undefined {
  return registration;
}

/** Yangi versiya tayyor bo'lganda bir marta chaqiriladi; obunani bekor qiluvchi qaytadi. */
export function onPendingUpdate(cb: () => void): () => void {
  waiters.add(cb);
  return () => {
    waiters.delete(cb);
  };
}

/** Faqat testlar uchun. */
export function __resetUpdateState(reg?: ServiceWorkerRegistration): void {
  pendingApply = null;
  registration = reg;
  waiters.clear();
}
