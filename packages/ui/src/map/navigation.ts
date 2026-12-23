export type NavProvider = 'navigator' | 'yandex-maps' | 'google';

export interface LatLon {
  lat: number;
  lon: number;
}

/** docs/01 §7 — navigatsiya havolalari. */
export function navigationUrls({ lat, lon }: LatLon) {
  const to = `${lat},${lon}`;
  return {
    navigator: `yandexnavi://build_route_on_map?lat_to=${lat}&lon_to=${lon}`,
    yandexMaps: `https://yandex.uz/maps/?rtext=~${to}&rtt=auto`,
    google: `https://www.google.com/maps/dir/?api=1&destination=${to}&travelmode=driving`,
  } as const;
}

/** Yandex Navigator do'konlarda (o'rnatish oynasi, docs/16 R20). */
export const NAVIGATOR_STORE_URLS = {
  appStore: 'https://apps.apple.com/app/id474500851',
  googlePlay: 'https://play.google.com/store/apps/details?id=ru.yandex.yandexnavi',
} as const;

export const NAV_FALLBACK_MS = 1500;

export interface OpenNavigationOptions {
  /**
   * B26 (R20): Navigator ochilmadi (sahifa 1.5 s ko'rinib turdi) — brauzer xaritasi O'RNIGA
   * chaqiriladi (o'rnatish oynasi). Berilmasa — eski xatti-harakat: Yandex Maps veb.
   */
  onMissing?: () => void;
}

/**
 * Navigatsiyani ochadi. Foydalanuvchi bosishi ichida chaqirilishi shart (brauzer bloklamasligi uchun).
 * Navigator ilovasi 1.5 s ichida ochilmasa — `onMissing` yoki Yandex Maps (veb/ilova).
 */
export function openNavigation(
  to: LatLon,
  provider: NavProvider = 'navigator',
  { onMissing }: OpenNavigationOptions = {},
): void {
  const urls = navigationUrls(to);
  if (provider === 'google') {
    window.location.href = urls.google;
    return;
  }
  if (provider === 'yandex-maps') {
    window.location.href = urls.yandexMaps;
    return;
  }
  const timer = window.setTimeout(() => {
    if (document.visibilityState !== 'visible') return;
    if (onMissing) onMissing();
    else window.location.href = urls.yandexMaps;
  }, NAV_FALLBACK_MS);
  const cancel = () => {
    if (document.visibilityState === 'hidden') window.clearTimeout(timer);
  };
  document.addEventListener('visibilitychange', cancel, { once: true });
  window.location.href = urls.navigator;
}
