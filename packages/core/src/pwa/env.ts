/**
 * PWA muhiti (docs/08 §5): iPhone/iPad, bosh ekrandan ochilganmi, o'rnatish taklifi.
 * Hammasi brauzer API'lari orqali — SSR/test muhitida xavfsiz (window bo'lmasa — false).
 */

/** `beforeinstallprompt` hodisasi (Chrome/Android) — standart tiplarda yo'q. */
export interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface IosNavigator extends Navigator {
  standalone?: boolean;
}

/** iPhone, iPod yoki iPad (iPadOS 13+ o'zini Mac deb ko'rsatadi — sensorli ekran bo'yicha). */
export function isIOS(nav: Navigator = navigator): boolean {
  const ua = nav.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return /Macintosh/i.test(ua) && nav.maxTouchPoints > 1;
}

/** Ilova bosh ekrandan (Safari paneli yo'q) ochilganmi. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as IosNavigator;
  return (
    nav.standalone === true ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches)
  );
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

/** Android "O'rnatish" taklifi — ilova yuklanishi bilan ushlab qolinadi (keyin tugma bosilganda). */
export function captureInstallPrompt(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    for (const l of listeners) l();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    for (const l of listeners) l();
  });
}

export function canPromptInstall(): boolean {
  return deferred !== null;
}

export function subscribeInstall(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Tizim o'rnatish oynasini ochadi. `true` — foydalanuvchi o'rnatdi. */
export async function promptInstall(): Promise<boolean> {
  const e = deferred;
  if (!e) return false;
  deferred = null;
  await e.prompt();
  const choice = await e.userChoice;
  for (const l of listeners) l();
  return choice.outcome === 'accepted';
}

/** iOS banneri "Keyinroq" — 7 kun ko'rsatilmaydi. */
const SNOOZE_KEY = 'barff-install-snooze';
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

export function installBannerSnoozed(now = Date.now()): boolean {
  try {
    const at = Number(localStorage.getItem(SNOOZE_KEY) ?? 0);
    return now - at < SNOOZE_MS;
  } catch {
    return true;
  }
}

export function snoozeInstallBanner(now = Date.now()): void {
  try {
    localStorage.setItem(SNOOZE_KEY, String(now));
  } catch {
    // Safari maxfiy rejim — e'tiborsiz.
  }
}

/** Ikonkadagi raqam (iOS 16.4+ o'rnatilgan, Android Chrome). Qo'llanmasa — jim. */
export function setAppBadge(count: number): void {
  if (!('setAppBadge' in navigator) || !('clearAppBadge' in navigator)) return;
  const p = count > 0 ? navigator.setAppBadge(count) : navigator.clearAppBadge();
  p.catch(() => undefined);
}
