/**
 * iOS splash ekranlari (docs/08 §3): iOS manifestdan splash yasamaydi — har bir qurilma
 * o'lchami uchun `apple-touch-startup-image` kerak. Bu ro'yxat ham generator
 * (scripts/gen-splash.mjs), ham `<head>` havolalari (./pwa.ts) uchun yagona manba.
 *
 * w×h — CSS piksel (portret), dpr — piksel zichligi. Rasm o'lchami = w·dpr × h·dpr.
 */
export interface SplashDevice {
  w: number;
  h: number;
  dpr: number;
  tablet?: boolean;
}
export type SplashOrientation = 'portrait' | 'landscape';
export interface SplashEntry {
  device: SplashDevice;
  orientation: SplashOrientation;
  file: string;
}

export const SPLASH_DEVICES: readonly SplashDevice[] = [
  // iPhone
  { w: 320, h: 568, dpr: 2 }, // SE (1-avlod)
  { w: 375, h: 667, dpr: 2 }, // 8, SE 2/3
  { w: 414, h: 736, dpr: 3 }, // 8 Plus
  { w: 375, h: 812, dpr: 3 }, // X, XS, 11 Pro, 12/13 mini
  { w: 414, h: 896, dpr: 2 }, // XR, 11
  { w: 414, h: 896, dpr: 3 }, // XS Max, 11 Pro Max
  { w: 390, h: 844, dpr: 3 }, // 12, 13, 14
  { w: 428, h: 926, dpr: 3 }, // 12/13 Pro Max, 14 Plus
  { w: 393, h: 852, dpr: 3 }, // 14 Pro, 15, 15 Pro, 16
  { w: 430, h: 932, dpr: 3 }, // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  { w: 402, h: 874, dpr: 3 }, // 16 Pro
  { w: 440, h: 956, dpr: 3 }, // 16 Pro Max
  // iPad
  { w: 744, h: 1133, dpr: 2, tablet: true }, // mini 6
  { w: 768, h: 1024, dpr: 2, tablet: true }, // 9.7"
  { w: 810, h: 1080, dpr: 2, tablet: true }, // 10.2"
  { w: 820, h: 1180, dpr: 2, tablet: true }, // Air 10.9"
  { w: 834, h: 1194, dpr: 2, tablet: true }, // Pro 11"
  { w: 1024, h: 1366, dpr: 2, tablet: true }, // Pro 12.9"
];

/** Albom rejimi ham kerak bo'lgan ilovalar (manifest `orientation: any`, docs/08 §2). */
export const LANDSCAPE_APPS: readonly string[] = ['admin', 'ombor'];

/**
 * Fayl nomi: `<pikselW>x<pikselH>.jpg`. B60: splash ilova rangida — yorug'/qorong'i mavzu uchun
 * bir xil, shuning uchun bitta rasm; gradient fon — JPEG (PNG'dan bir necha barobar kichik).
 */
export function splashFile(d: SplashDevice, landscape = false): string {
  const pw = d.w * d.dpr;
  const ph = d.h * d.dpr;
  return landscape ? `${ph}x${pw}.jpg` : `${pw}x${ph}.jpg`;
}

/** Barcha (qurilma, yo'nalish, tema) kombinatsiyalari — ilova uchun. */
export function splashEntries(appId: string): SplashEntry[] {
  const out: SplashEntry[] = [];
  for (const d of SPLASH_DEVICES) {
    const orientations: SplashOrientation[] =
      d.tablet && LANDSCAPE_APPS.includes(appId) ? ['portrait', 'landscape'] : ['portrait'];
    for (const o of orientations) {
      out.push({ device: d, orientation: o, file: splashFile(d, o === 'landscape') });
    }
  }
  return out;
}

/** `<link media>` — iOS aynan shu ko'rinishni taniydi. */
export function splashMedia(d: SplashDevice, orientation: SplashOrientation): string {
  return (
    `(device-width: ${d.w}px) and (device-height: ${d.h}px) and ` +
    `(-webkit-device-pixel-ratio: ${d.dpr}) and (orientation: ${orientation})`
  );
}
