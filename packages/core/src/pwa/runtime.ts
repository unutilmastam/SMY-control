/**
 * Ilova ochilganda bir marta (docs/08 §4–5):
 * - `--kb-height`: iPhone klaviaturasi balandligi (visualViewport) — Sheet/pastki tugmalar
 *   klaviatura ustida qoladi;
 * - `navigator.storage.persist()` — iOS uzoq ishlatilmagan ilova ma'lumotini o'chirmasin;
 * - Android o'rnatish taklifini ushlab qolish.
 * Ma'lumotni yangilash (`visibilitychange`) — TanStack Query `refetchOnWindowFocus` qiladi.
 */
import { captureInstallPrompt, isIOS, isStandalone } from './env';

/** Xarita konteyneri — ikki barmoq bilan kattalashtirish faqat shu yerda (docs/16 R8). */
const MAP_SELECTOR = '.barff-map';

/**
 * iOS Safari `user-scalable=no` va `touch-action` ni sahifa zoom'i uchun to'liq hisobga olmaydi:
 * `gesture*` hodisalari xaritadan tashqarida bekor qilinadi. Xarita ichida — o'tkaziladi
 * (Yandex xaritasi o'z zoom'ini qiladi). Faqat gesture hodisalari — scroll sekinlashmaydi.
 */
export function blockPagePinchZoom(target: Document = document): () => void {
  const block = (e: Event) => {
    const el = e.target;
    if (el instanceof Element && el.closest(MAP_SELECTOR)) return;
    e.preventDefault();
  };
  const events = ['gesturestart', 'gesturechange', 'gestureend'] as const;
  for (const name of events) target.addEventListener(name, block, { passive: false });
  return () => {
    for (const name of events) target.removeEventListener(name, block);
  };
}

/**
 * B34: iOS 26 bosh ekran ilovasida ba'zan ko'rinadigan maydon ekran pastigacha bormaydi
 * (pastki chiziqcha uchun joy tizim o'zi qoldiradi), lekin `safe-area-inset-bottom` baribir
 * beriladi — pastki menyu ikki barobar baland bo'lib, ekrandan ajralib qolardi.
 * Shunday bo'lsa, farq `--vp-gap-bottom` ga yoziladi va `--safe-bottom` dan ayriladi.
 */
export function measureViewportGap(
  win: Pick<Window, 'innerHeight' | 'innerWidth' | 'screen'>,
  safeTop: number,
): number {
  const portrait = win.innerWidth < win.innerHeight;
  const screenH = portrait
    ? Math.max(win.screen.height, win.screen.width)
    : Math.min(win.screen.height, win.screen.width);
  const gap = Math.round(screenH - win.innerHeight);
  // Ko'rinadigan maydon soat ostidan boshlansa (safeTop > 0) — yetishmagan joy pastda.
  return safeTop > 0 && gap > 0 && gap < 120 ? gap : 0;
}

function watchViewportGap(): void {
  const root = document.documentElement;
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px)';
  document.body.append(probe);
  const update = () => {
    const safeTop = Number.parseFloat(getComputedStyle(probe).paddingTop) || 0;
    root.style.setProperty('--vp-gap-bottom', `${String(measureViewportGap(window, safeTop))}px`);
  };
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', update);
  update();
}

export function startPwaRuntime(): void {
  if (typeof window === 'undefined') return;
  captureInstallPrompt();
  blockPagePinchZoom();
  // B28 (R10): ovozli signal — birinchi bosishda ochiladi (iOS talabi). B102: modul alohida
  // bo'lakda (boshlang'ich JS hajmi) — darhol fonda yuklanadi, birinchi bosishdan ancha oldin.
  void import('../notifications/sound').then((m) => {
    m.armAudioUnlock();
  });

  const vv = window.visualViewport;
  if (vv) {
    const root = document.documentElement;
    let last = -1;
    const update = () => {
      const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      // Kichik farqlar (manzil paneli) — klaviatura emas.
      const value = kb > 80 ? kb : 0;
      if (value === last) return;
      last = value;
      root.style.setProperty('--kb-height', `${value}px`);
      root.toggleAttribute('data-keyboard', value > 0);
    };
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    update();
  }

  if (isStandalone()) {
    if (isIOS()) watchViewportGap();
    if ('storage' in navigator && 'persist' in navigator.storage) {
      void navigator.storage.persist().catch(() => false);
    }
  }
}
