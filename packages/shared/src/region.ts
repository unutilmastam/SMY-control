import { z } from 'zod';
import { licenseStatusSchema } from './subscription';

/* ------------------------------------------------------------------ B95: davlat cheklovi */

// Bloklangan so'rov — `402 SUBSCRIPTION_EXPIRED` (details.region), ilova holatni qayta so'raydi va
// `/license/status` → state SUSPENDED, reason REGION ko'radi (frontend boshlang'ich JS o'zgarmaydi).

/** SMY Control boshqaradigan davlatlar. `OTHER` — qolgan barcha davlatlar va VPN. */
export const REGION_COUNTRIES = ['UZ', 'TJ', 'RU', 'OTHER'] as const;
export type RegionCountry = (typeof REGION_COUNTRIES)[number];
/** Ilova ishlaydigan rasmiy domen (va uning quyi domenlari). */
export const REGION_DOMAIN = 'barff.uz';

export const regionSettingsSchema = z.object({
  /** IP bo'yicha davlat tekshiruvi yoqilganmi. */
  ipCheck: z.boolean(),
  /** Qaysi davlatlarda ishlaydi (IP bo'yicha). */
  countries: z.object({
    UZ: z.boolean(),
    TJ: z.boolean(),
    RU: z.boolean(),
    OTHER: z.boolean(),
  }),
  /** Faqat `barff.uz` domenida ishlaydi (boshqa serverga ko'chirilsa — to'xtaydi). */
  domainLock: z.boolean(),
  /** Xarita va yangi magazin manzili faqat O'zbekiston hududida. */
  mapUzOnly: z.boolean(),
});
export type RegionSettings = z.infer<typeof regionSettingsSchema>;

/**
 * Xavfsiz standart: IP tekshiruvi o'chiq (SMY'da o'z IP'ingizni ko'rib, keyin yoqiladi);
 * davlatlar — faqat O'zbekiston; domen qulfi va xarita cheklovi yoqiq.
 */
export const REGION_DEFAULTS: RegionSettings = {
  ipCheck: false,
  countries: { UZ: true, TJ: false, RU: false, OTHER: false },
  domainLock: true,
  mapUzOnly: true,
};

export const vendorRegionSchema = z.object({
  settings: regionSettingsSchema,
  /** So'rov yuborgan qurilma (SMY) — tekshirish uchun. */
  you: z.object({ ip: z.string(), country: z.string().nullable(), host: z.string() }),
  /** Shu sozlamalar bilan SMY ochilgan qurilma bloklanarmidi (ogohlantirish). */
  youWouldBeBlocked: z.boolean(),
  /** IP ma'lumotlari sanasi. */
  dataDate: z.string(),
  /** Oxirgi bloklangan urinishlar (eng yangisi birinchi, ≤ 50; server qayta ishga tushsa tozalanadi). */
  blocked: z.array(
    z.object({
      at: z.string(),
      ip: z.string(),
      country: z.string().nullable(),
      host: z.string(),
      reason: z.enum(['COUNTRY', 'DOMAIN']),
      path: z.string(),
    }),
  ),
});
export type VendorRegion = z.infer<typeof vendorRegionSchema>;

/** `/license/status` dagi `region` maydoni. */
export const licenseRegionSchema = z.object({
  blocked: z.enum(['COUNTRY', 'DOMAIN']).nullable(),
  /** Aniqlangan davlat (UZ/TJ/RU) yoki `null` — boshqa/noma'lum. */
  country: z.string().nullable(),
  /** Xarita va magazin manzili faqat O'zbekiston hududida. */
  mapUzOnly: z.boolean(),
});
export type LicenseRegion = z.infer<typeof licenseRegionSchema>;

/**
 * `/license/status` + `region` (B95). Bloklanganda server `state: SUSPENDED, reason: REGION`
 * qaytaradi — boshlang'ich JS'dagi oddiy sxema `region` ni tashlab yuboradi, tafsilot
 * (davlat, xarita cheklovi) faqat kerakli ekranlarda shu sxema bilan o'qiladi.
 */
export const licenseStatusRegionSchema = licenseStatusSchema.extend({
  region: licenseRegionSchema.optional(),
});
export type LicenseStatusRegion = z.infer<typeof licenseStatusRegionSchema>;

/** O'zbekiston chegaralari to'rtburchagi (xarita uchun): [[g'arb, janub], [sharq, shimol]]. */
export const UZ_MAP_BOUNDS: [[number, number], [number, number]] = [
  [55.6, 36.9],
  [73.5, 45.9],
];
