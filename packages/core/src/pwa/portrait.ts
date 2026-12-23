/**
 * B55: telefon yonga burilganda ilova burilmasin (Kuryer).
 * - Android (o'rnatilgan PWA): `screen.orientation.lock('portrait')`.
 * - iPhone (Safari lock'ni qo'llamaydi): yotiq holatda `body` 90° ga teskari aylantiriladi —
 *   foydalanuvchi uchun ekran tik holicha qoladi. CSS — packages/ui theme.css
 *   (`html[data-force-portrait]`).
 */

/** Telefon yotiq: kichik balandlik + barmoq bilan boshqariladi (planshet emas). */
export const PHONE_LANDSCAPE_MQ =
  '(orientation: landscape) and (max-height: 540px) and (pointer: coarse)';

export type PortraitSide = 'left' | 'right';

/**
 * Qurilma burchagi (screen.orientation.angle / window.orientation) bo'yicha telefonning
 * tepasi qaysi tomonda: 90 — soat strelkasiga teskari (tepa chapda), 270 / -90 — o'ngda.
 */
export function portraitSide(angle: number): PortraitSide {
  const a = ((angle % 360) + 360) % 360;
  return a === 270 ? 'right' : 'left';
}

interface MaybeOrientation {
  angle?: number;
  lock?: (o: 'portrait') => Promise<void>;
  addEventListener?: (type: 'change', fn: () => void) => void;
}

/** Eski iOS (< 16.4) da `screen.orientation` yo'q. */
function orientationApi(): MaybeOrientation | undefined {
  const o: unknown = Reflect.get(screen, 'orientation');
  return o as MaybeOrientation | undefined;
}

function currentAngle(): number {
  const angle = orientationApi()?.angle;
  if (typeof angle === 'number') return angle;
  const legacy: unknown = Reflect.get(window, 'orientation');
  return typeof legacy === 'number' ? legacy : 90;
}

export function lockPortrait(): void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
  const so = orientationApi();
  // Faqat o'rnatilgan ilovada ishlaydi; brauzerda rad etiladi — jim o'tamiz.
  so?.lock?.('portrait').catch(() => undefined);

  const root = document.documentElement;
  const mq = window.matchMedia(PHONE_LANDSCAPE_MQ);
  const update = () => {
    if (mq.matches) root.dataset.forcePortrait = portraitSide(currentAngle());
    else delete root.dataset.forcePortrait;
  };
  mq.addEventListener('change', update);
  window.addEventListener('orientationchange', update);
  so?.addEventListener?.('change', update);
  update();
}
