/**
 * B60: yuklanish ekrani (`#barff-splash`, packages/core/vite/splash-screen.ts) boshqaruvi.
 * Element HTML'da tayyor turadi — JS faqat sinfni almashtiradi (bundle'ga deyarli qo'shilmaydi).
 * Element yo'q bo'lsa (test, eski kesh) — hech narsa qilmaydi.
 */
const ID = 'barff-splash';
const DONE = 'is-done';

/** Sahifa ochilgan vaqt — ilk yuklanishda splash shundan beri ko'rinib turibdi. */
let shownAt = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

function el(): HTMLElement | null {
  return typeof document === 'undefined' ? null : document.getElementById(ID);
}

/**
 * Splash'ni silliq yashirish. `minVisibleMs` — animatsiya ko'rinib ulgurishi uchun eng kam vaqt
 * (ko'rsatilgan paytdan hisoblanadi).
 */
export function hideSplash(minVisibleMs = 0): void {
  const node = el();
  if (!node || node.classList.contains(DONE)) return;
  clearTimeout(timer);
  const wait = Math.max(0, shownAt + minVisibleMs - performance.now());
  timer = setTimeout(() => {
    node.classList.add(DONE);
    node.setAttribute('aria-hidden', 'true');
  }, wait);
}

/** Login'dan keyin: ilova oynasi tayyor bo'lguncha splash qayta ko'rinadi. */
export function showSplash(): void {
  const node = el();
  if (!node) return;
  clearTimeout(timer);
  shownAt = performance.now();
  node.removeAttribute('aria-hidden');
  // Darhol ko'rinsin (orqadagi sahifa bir lahza ham ko'rinmasin), yo'qolishi — silliq.
  node.style.transition = 'none';
  node.classList.remove(DONE);
  node.getBoundingClientRect(); // uslub qo'llansin, keyin o'tish qaytariladi
  node.style.transition = '';
  // Animatsiyalar (rasm "otilib chiqishi" va h.k.) boshidan. Eski brauzerda — yo'q.
  const anims = 'getAnimations' in node ? node.getAnimations({ subtree: true }) : [];
  for (const a of anims) {
    a.cancel();
    a.play();
  }
}
