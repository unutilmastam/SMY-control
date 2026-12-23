/**
 * B103: qurilma joylashuvi — ishonchli usul.
 * Avval aniq (GPS) 10 s; topilmasa (bino ichi, signal kuchsiz — "ba'zan ishlaydi, ba'zan yo'q")
 * oddiy (Wi-Fi/minora) usulda 15 s, 10 daqiqagacha eski joy ham qabul. Faqat haqiqiy rad
 * etish (`PERMISSION_DENIED`) — "ruxsat yo'q"; qolgani — "aniqlanmadi".
 * B105: Android'da "Taxminiy joylashuv" ruxsati berilgan bo'lsa, aniq (GPS) so'rov
 * `PERMISSION_DENIED` qaytaradi (ayniqsa APK — TWA joylashuv delegatsiyasi). Shuning uchun
 * birinchi rad etishdan keyin ham oddiy usul sinab ko'riladi; ikkalasi rad etsa — "ruxsat yo'q".
 */
export type LocateResult =
  | { status: 'ok'; lat: number; lng: number; accuracy: number }
  | { status: 'denied' }
  | { status: 'unavailable' };

const DENIED = 1;

function once(
  geo: Geolocation,
  options: PositionOptions,
): Promise<GeolocationPosition | GeolocationPositionError> {
  return new Promise((resolve) => {
    // Ba'zi brauzerlar `timeout` ni e'tiborsiz qoldiradi — o'z taymerimiz ham bor.
    const timer = setTimeout(
      () => {
        resolve({ code: 3, message: 'timeout' } as GeolocationPositionError);
      },
      (options.timeout ?? 10_000) + 1_000,
    );
    geo.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        resolve(pos);
      },
      (err) => {
        clearTimeout(timer);
        resolve(err);
      },
      options,
    );
  });
}

const isPos = (r: GeolocationPosition | GeolocationPositionError): r is GeolocationPosition =>
  'coords' in r;

export async function locateDevice(
  geo: Geolocation | undefined = typeof navigator !== 'undefined' && 'geolocation' in navigator
    ? navigator.geolocation
    : undefined,
): Promise<LocateResult> {
  if (!geo) return { status: 'unavailable' };
  const ok = (p: GeolocationPosition): LocateResult => ({
    status: 'ok',
    lat: p.coords.latitude,
    lng: p.coords.longitude,
    accuracy: Math.round(p.coords.accuracy),
  });
  const first = await once(geo, { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 });
  if (isPos(first)) return ok(first);
  const second = await once(geo, {
    enableHighAccuracy: false,
    timeout: 15_000,
    maximumAge: 600_000,
  });
  if (isPos(second)) return ok(second);
  return second.code === DENIED ? { status: 'denied' } : { status: 'unavailable' };
}
