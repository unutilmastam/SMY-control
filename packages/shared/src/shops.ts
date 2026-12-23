import { z } from 'zod';
import { uzPhoneSchema } from './auth';
import { listResponseSchema, moneySchema } from './catalog';
import { GEO_PRECISIONS, SHOP_STATUSES } from './enums';

/**
 * Magazinlar va geo (docs/13 §5.1, §6, §7, §11; B09).
 * Magazin identifikatori — `publicId` (ULID). Koordinata — haqiqat manbai, matn — ko'rinish.
 */

export const ulidSchema = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/, 'ID noto‘g‘ri');

export const latSchema = z.coerce.number().min(-90).max(90);
export const lngSchema = z.coerce.number().min(-180).max(180);

/** "lat,lng" → {lat, lng} (`?near=38.27,67.89`). */
export const latLngParamSchema = z
  .string()
  .regex(/^-?\d{1,2}(\.\d+)?,-?\d{1,3}(\.\d+)?$/, 'near: "lat,lng"')
  .transform((v) => {
    const [lat, lng] = v.split(',').map(Number) as [number, number];
    return { lat, lng };
  })
  .pipe(z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }));

/* ------------------------------------------------------------------ geo */

/** Takrorlanishdan himoya radiusi (docs/13 §5.1). */
export const SHOP_DUPLICATE_RADIUS_M = 50;
/** "Uzoq vaqt buyurtma bermagan" filtri — kunlar. */
export const SHOP_STALE_DAYS = 14;
/** GPS aniqligi shundan yomon bo'lsa — ogohlantirish (docs/13 §7.6). */
export const GPS_ACCURACY_WARN_M = 50;

export const geoComponentSchema = z.object({
  kind: z.string().max(40),
  name: z.string().max(200),
});

export const formattedAddressSchema = z.object({
  text: z.string(),
  region: z.string().nullable(),
  district: z.string().nullable(),
  locality: z.string().nullable(),
  street: z.string().nullable(),
  house: z.string().nullable(),
});

export const geoReverseQuerySchema = z.object({ lat: latSchema, lng: lngSchema });

/**
 * `available: false` — geokoder ishlamaydi (kalit yo'q, kunlik limit tugagan yoki Yandex xatosi):
 * AddressPicker qo'lda rejimga o'tadi (docs/13 §7.1.5) — ish to'xtamaydi.
 */
export const geoReverseResponseSchema = z.object({
  available: z.boolean(),
  address: formattedAddressSchema.nullable(),
  precision: z.enum(GEO_PRECISIONS).nullable(),
  components: z.array(geoComponentSchema),
  /** `limit` — kunlik limit tugagan; `unconfigured` — kalit yo'q; `error` — Yandex javob bermadi. */
  reason: z.enum(['limit', 'unconfigured', 'error']).nullable(),
});
export type GeoReverseResponse = z.infer<typeof geoReverseResponseSchema>;

export const geoSuggestQuerySchema = z.object({
  q: z.string().trim().min(3).max(120),
  lat: latSchema.optional(),
  lng: lngSchema.optional(),
});

export const geoSuggestItemSchema = z.object({
  title: z.string(),
  subtitle: z.string(),
  lat: z.number(),
  lng: z.number(),
  precision: z.enum(GEO_PRECISIONS),
});
export type GeoSuggestItem = z.infer<typeof geoSuggestItemSchema>;

export const geoSuggestResponseSchema = z.object({
  available: z.boolean(),
  items: z.array(geoSuggestItemSchema),
  reason: z.enum(['limit', 'unconfigured', 'error']).nullable(),
});
export type GeoSuggestResponse = z.infer<typeof geoSuggestResponseSchema>;

/** Admin: bugungi geokoder sarfi (docs/13 §7.1.5). */
export const geoUsageSchema = z.object({
  day: z.string(),
  used: z.number().int(),
  limit: z.number().int(),
  /** used / limit, 0..1+. */
  ratio: z.number(),
});
export type GeoUsage = z.infer<typeof geoUsageSchema>;

/* ------------------------------------------------------------------ magazin */

export const shopSchema = z.object({
  id: z.string(),
  name: z.string(),
  ownerFullName: z.string(),
  ownerPhone: z.string(),
  extraPhone: z.string().nullable(),
  addressText: z.string(),
  landmark: z.string().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  geoPrecision: z.enum(GEO_PRECISIONS).nullable(),
  region: z.string(),
  district: z.string(),
  photoUrl: z.string().nullable(),
  /** B67: magazin egasining rasmi. */
  ownerPhotoUrl: z.string().nullable(),
  status: z.enum(SHOP_STATUSES),
  /** Qarz (so'm, ≥ 0): balans manfiy bo'lsa — uning moduli. */
  debt: moneySchema,
  creditLimit: moneySchema,
  lastOrderAt: z.string().nullable(),
  /** Diler o'zi qo'shgan yoki unga biriktirilgan ("Mening magazinlarim"). */
  isMine: z.boolean(),
  /** O'zi qo'shgan — tahrir to'g'ridan-to'g'ri (aks holda so'rov). */
  canEdit: z.boolean(),
  createdByName: z.string().nullable(),
  /** `?near=` berilganda — metr. */
  distanceM: z.number().int().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Shop = z.infer<typeof shopSchema>;

export const SHOP_SORTS = ['near', 'name', 'lastOrder'] as const;
export type ShopSort = (typeof SHOP_SORTS)[number];

const flag = z
  .enum(['0', '1', 'true', 'false'])
  .transform((v) => v === '1' || v === 'true')
  .optional();

export const shopListQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  near: latLngParamSchema.optional(),
  mine: flag,
  debt: flag,
  /** SHOP_STALE_DAYS kundan beri buyurtma yo'q. */
  stale: flag,
  sort: z.enum(SHOP_SORTS).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
export type ShopListQuery = z.input<typeof shopListQuerySchema>;

export const shopListSchema = listResponseSchema(shopSchema);
export type ShopList = z.infer<typeof shopListSchema>;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

export const shopPhotoKeySchema = z
  .string()
  .regex(/^shops\/[A-Za-z0-9_-]{1,64}\.webp$/, 'rasm kaliti noto‘g‘ri');

/** B70: yangi magazinning qarz limiti (so'm); keyin admin yoki agent o'zgartiradi. */
export const DEFAULT_CREDIT_LIMIT = 2_000_000;
/** B70: qarz limiti — 0 … 10 mlrd so'm. */
export const creditLimitSchema = moneySchema.max(10_000_000_000);

export const shopInputSchema = z.object({
  name: z.string().trim().min(2).max(160),
  ownerFullName: z.string().trim().min(3).max(120),
  ownerPhone: uzPhoneSchema,
  extraPhone: uzPhoneSchema.nullable().optional(),
  addressText: z.string().trim().min(3).max(255),
  addressComponents: z.array(geoComponentSchema).max(20).nullable().optional(),
  landmark: optionalText(160),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  geoPrecision: z.enum(GEO_PRECISIONS),
  region: z.string().trim().max(60).optional(),
  district: z.string().trim().max(60).optional(),
  photoKey: shopPhotoKeySchema.nullable().optional(),
  /** B67: magazin egasining rasmi (shu yuklash yo'li). */
  ownerPhotoKey: shopPhotoKeySchema.nullable().optional(),
  /** B70: qarz limiti; yaratishda berilmasa — `DEFAULT_CREDIT_LIMIT`. */
  creditLimit: creditLimitSchema.optional(),
});
export type ShopInput = z.input<typeof shopInputSchema>;

export const shopCreateSchema = shopInputSchema.extend({
  /** Offline outbox identifikatori (docs/13 §9) — bir xil `clientId` ikki marta yaratilmaydi. */
  clientId: ulidSchema.optional(),
  /** Dublikat ogohlantirishiga qaramay saqlash ("Yo'q, yangi"). */
  force: z.boolean().optional(),
});
export type ShopCreate = z.input<typeof shopCreateSchema>;

export const shopPatchSchema = shopInputSchema.partial();
export type ShopPatch = z.input<typeof shopPatchSchema>;

/** PATCH javobi: o'zi qo'shgan — `applied`, boshqasiniki — admin tasdig'iga so'rov. */
export const shopPatchResponseSchema = z.object({
  applied: z.boolean(),
  shop: shopSchema,
  requestId: z.string().nullable(),
});
export type ShopPatchResponse = z.infer<typeof shopPatchResponseSchema>;

/** 409 SHOP_DUPLICATE_SUSPECT → `details.candidates`. */
export const shopDuplicateCandidateSchema = z.object({
  id: z.string(),
  name: z.string(),
  ownerFullName: z.string(),
  addressText: z.string(),
  distanceM: z.number().int().nullable(),
  samePhone: z.boolean(),
});
export type ShopDuplicateCandidate = z.infer<typeof shopDuplicateCandidateSchema>;
export const shopDuplicateDetailsSchema = z.object({
  candidates: z.array(shopDuplicateCandidateSchema),
});

export const shopSyncQuerySchema = z.object({
  /** ISO vaqt; berilmasa — hammasi. */
  since: z.iso.datetime({ offset: true }).optional(),
});
export const shopSyncSchema = z.object({
  items: z.array(shopSchema),
  /** O'chirilgan/bloklangan magazinlar — keshdan olib tashlanadi. */
  removed: z.array(z.string()),
  /** Keyingi `since` uchun. */
  serverTime: z.string(),
});
export type ShopSync = z.infer<typeof shopSyncSchema>;

export const shopImageResponseSchema = z.object({ key: z.string(), url: z.string() });

/* ------------------------------------------------------------------ client id */

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Brauzerda ULID (offline `clientId`): 48 bit vaqt + 80 bit tasodif (Crockford base32). */
export function newClientId(now: number = Date.now()): string {
  let time = '';
  let t = now;
  for (let i = 0; i < 10; i++) {
    time = (CROCKFORD[t % 32] ?? '0') + time;
    t = Math.floor(t / 32);
  }
  const bytes = new Uint8Array(16);
  // `shared` DOM/Node turlarisiz — Web Crypto ikkala muhitda ham bor.
  (
    globalThis as unknown as { crypto: { getRandomValues: (a: Uint8Array) => Uint8Array } }
  ).crypto.getRandomValues(bytes);
  let rand = '';
  for (const b of bytes) rand += CROCKFORD[b % 32] ?? '0';
  return time + rand;
}

/* ------------------------------------------------------------------ masofa */

const EARTH_R = 6_371_000;

/** Ikki nuqta orasidagi masofa (metr, haversine). */
export function distanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "120 m", "1,2 km". */
export function formatDistance(m: number): string {
  if (m < 1000) return `${String(Math.max(0, Math.round(m / 10) * 10))} m`;
  const km = m / 1000;
  return `${(km < 10 ? km.toFixed(1) : String(Math.round(km))).replace('.', ',')} km`;
}

/** Magazin nomlari o'xshashligi (dublikat qidiruvi): kichik harf, tinish belgilarisiz, "market/magazin" so'zlarisiz. */
export function normalizeShopName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[«»"'`ʻʼ‘’.,\-_/()]/g, ' ')
    .replace(
      /(?<!\p{L})(market|magazin|magazini|dokon|do kon|shop|mini|super|savdo|majmuasi|маркет|магазин)(?!\p{L})/gu,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();
}

/** Ikki nom o'xshashmi (bir-birini o'z ichiga oladi yoki Levenshtein ≤ 2). */
export function similarShopNames(a: string, b: string): boolean {
  const x = normalizeShopName(a);
  const y = normalizeShopName(b);
  if (!x || !y) return false;
  if (x === y || x.includes(y) || y.includes(x)) return true;
  return levenshtein(x, y) <= Math.min(2, Math.floor(Math.min(x.length, y.length) / 4));
}

function levenshtein(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0] ?? 0;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j] ?? 0;
      prev[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (prev[j - 1] ?? 0) + 1,
        diag + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      diag = tmp;
    }
  }
  return prev[b.length] ?? 0;
}
