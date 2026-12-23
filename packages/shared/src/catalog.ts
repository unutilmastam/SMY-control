/**
 * Katalog va narxlar — API va frontend uchun yagona Zod sxemalari (docs/04 "Katalog").
 * Pul — butun son so'm (CLAUDE.md §6). Mahsulot identifikatori — `publicId` (ULID).
 */
import { z } from 'zod';

/** Ta'mlar — dizayn tizimidagi `--juice-*` ranglari bilan bir xil (design/tokens.css). */
export const JUICE_FLAVORS = [
  'granat',
  'apelsin',
  'olcha',
  'shaftoli',
  'olma',
  'multifrukt',
  'qulupnay',
] as const;
export type JuiceFlavor = (typeof JUICE_FLAVORS)[number];

export function isJuiceFlavor(value: string): value is JuiceFlavor {
  return (JUICE_FLAVORS as readonly string[]).includes(value);
}

/**
 * O'lchov birligi (B30): `ml` — suyuqlik (ml / L), `g` — og'irlik (g / kg).
 * Miqdor bazada butun sonda asosiy birlikda (`volume_ml` ustuni: ml yoki g).
 */
export const MEASURE_UNITS = ['ml', 'g'] as const;
export type MeasureUnit = (typeof MEASURE_UNITS)[number];
export const measureUnitSchema = z.enum(MEASURE_UNITS);

/** Formadagi birlik: L va kg — ×1000 asosiy birlikka. */
export const AMOUNT_UNITS = ['ml', 'l', 'g', 'kg'] as const;
export type AmountUnit = (typeof AMOUNT_UNITS)[number];

/** "1,5" + "l" → { amount: 1500, measureUnit: 'ml' }; noto'g'ri bo'lsa null. */
export function toBaseAmount(
  value: string,
  unit: AmountUnit,
): { amount: number; measureUnit: MeasureUnit } | null {
  const n = Number(value.trim().replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0) return null;
  const amount = Math.round(unit === 'l' || unit === 'kg' ? n * 1000 : n);
  if (amount < 1) return null;
  return { amount, measureUnit: unit === 'l' || unit === 'ml' ? 'ml' : 'g' };
}

/** 1500 ml → { value: "1,5", unit: "l" }; 350 g → { value: "350", unit: "g" }. */
export function fromBaseAmount(
  amount: number,
  measureUnit: MeasureUnit,
): { value: string; unit: AmountUnit } {
  const big = measureUnit === 'ml' ? 'l' : 'kg';
  if (amount < 1000) return { value: String(amount), unit: measureUnit };
  return { value: String(Math.round(amount / 10) / 100).replace('.', ','), unit: big };
}

/** Server matnlari (chek, nakladnoy) uchun: "350 ml", "1,5 L", "500 g", "2 kg". */
export function formatAmount(amount: number, measureUnit: MeasureUnit = 'ml'): string {
  const { value, unit } = fromBaseAmount(amount, measureUnit);
  return `${value} ${unit === 'l' ? 'L' : unit}`;
}

/** Nomdan ta'mni taxmin qilish (rang uchun); topilmasa — multifrukt. */
export function guessFlavor(name: string): JuiceFlavor {
  const n = name.toLowerCase();
  const map: readonly (readonly [string, JuiceFlavor])[] = [
    ['anor', 'granat'],
    ['granat', 'granat'],
    ['apelsin', 'apelsin'],
    ['olcha', 'olcha'],
    ['vishn', 'olcha'],
    ['shaftoli', 'shaftoli'],
    ['persik', 'shaftoli'],
    ['olma', 'olma'],
    ['yabl', 'olma'],
    ['qulupnay', 'qulupnay'],
    ['klubn', 'qulupnay'],
  ];
  for (const [k, f] of map) if (n.includes(k)) return f;
  return 'multifrukt';
}

/** Lotin nomdan slug: "Anor sharbati 1 L" → "anor-sharbati-1-l". */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’ʻʼ`']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
}

/** Diler aniq sonni ko'rmaydi — faqat holat (docs/04). */
export const AVAILABILITY_VALUES = ['IN_STOCK', 'LOW', 'OUT'] as const;
export type Availability = (typeof AVAILABILITY_VALUES)[number];

/** available = on_hand − reserved; ≤ 0 → OUT, ≤ min_level → LOW. */
export function availabilityOf(available: number, minLevel: number): Availability {
  if (available <= 0) return 'OUT';
  if (available <= minLevel) return 'LOW';
  return 'IN_STOCK';
}

/** Blok narxidan dona narxi (yaxlitlangan, faqat ko'rsatish uchun). */
export function unitPrice(packPrice: number, packSize: number): number {
  return packSize > 0 ? Math.round(packPrice / packSize) : 0;
}

/** Pul qiymati: butun, manfiy emas, xavfsiz son (BIGINT so'm). */
export const moneySchema = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
/** Narx: 1 blok, 1 so'mdan 1 mlrd so'mgacha. */
export const packPriceSchema = z.number().int().min(1).max(1_000_000_000);

export const localizedNameSchema = z.object({
  uz: z.string(),
  uzCyrl: z.string(),
  ru: z.string(),
});
export type LocalizedName = z.infer<typeof localizedNameSchema>;

/* ------------------------------------------------------------------ kategoriyalar */

export const categorySchema = z.object({
  slug: z.string(),
  name: z.object({ uz: z.string(), ru: z.string() }),
  sort: z.number().int(),
  icon: z.string().nullable(),
});
export type Category = z.infer<typeof categorySchema>;

/** B35: admin mahsulot formasidan yangi kategoriya (faqat nomi; qolgani avtomatik). */
export const categoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
});
export type CategoryCreate = z.infer<typeof categoryCreateSchema>;

/** B35: bazada kategoriya bo'lmasa — mahsulot shu kategoriyaga tushadi. */
export const DEFAULT_CATEGORY = { slug: 'umumiy', nameUz: 'Umumiy', nameRu: 'Общее' } as const;

/* ------------------------------------------------------------------ katalog (diler) */

export const catalogProductSchema = z.object({
  id: z.string(),
  slug: z.string(),
  category: z.string(),
  name: localizedNameSchema,
  flavor: z.string(),
  volumeMl: z.number().int(),
  measureUnit: measureUnitSchema.default('ml'),
  packSize: z.number().int(),
  packWeightG: z.number().int().nullable(),
  shelfLifeDays: z.number().int().nullable(),
  imageUrl: z.string(),
  barcode: z.string().nullable(),
  /** 1 blok narxi: diler — o'z narx turidan (narxsiz mahsulot dilerga ko'rsatilmaydi), xodim — standart narx turidan (null bo'lishi mumkin). */
  packPrice: moneySchema.nullable(),
  availability: z.enum(AVAILABILITY_VALUES),
  isMock: z.boolean(),
});
export type CatalogProduct = z.infer<typeof catalogProductSchema>;

export const listResponseSchema = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), total: z.number().int(), page: z.number().int() });

export const catalogListSchema = listResponseSchema(catalogProductSchema).extend({
  /**
   * Minimal buyurtma summasi (docs/13 §4): magazin tanlangan bo'lsa — magazinniki, aks holda
   * `settings.min_order_amount`. Yo'q — null.
   */
  minOrderAmount: moneySchema.nullable().default(null),
});
export type CatalogList = z.infer<typeof catalogListSchema>;

export const catalogQuerySchema = z.object({
  q: z.string().trim().max(60).optional(),
  category: z.string().max(60).optional(),
  /** Diler: shu magazinning narx turi bo'yicha (docs/13 §11). Berilmasa — standart narx turi. */
  shopId: z
    .string()
    .regex(/^[0-9A-HJKMNP-TV-Z]{26}$/)
    .optional(),
});
export type CatalogQuery = z.infer<typeof catalogQuerySchema>;

/* ------------------------------------------------------------------ admin: mahsulotlar */

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'faqat lotin harf, raqam va "-"')
  .min(2)
  .max(80);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable();

/** Yuklangan rasm kaliti (`products/<ulid>.webp`) — POST /admin/product-images javobidan. */
export const imageKeySchema = z
  .string()
  .regex(/^products\/[A-Za-z0-9_-]{1,64}\.(webp|png|jpg)$/, 'rasm kaliti noto‘g‘ri');

/** Bo'sh matn → undefined (server o'zi to'ldiradi). */
const autoText = <T extends z.ZodType>(inner: T) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), inner.optional());

/**
 * B30: sodda forma — majburiy faqat nom, rasm, miqdor+birlik, blokdagi dona. Slug, kirill/rus nomi,
 * kategoriya va ta'm berilmasa server o'zi to'ldiradi. `packPrice` — standart narx turidagi 1 blok narxi.
 */
const productFields = {
  slug: autoText(slugSchema),
  categorySlug: autoText(z.string().min(1)),
  nameUz: z.string().trim().min(2).max(120),
  nameUzCyrl: autoText(z.string().trim().min(2).max(120)),
  nameRu: autoText(z.string().trim().min(2).max(120)),
  flavor: autoText(z.enum(JUICE_FLAVORS)),
  /** Miqdor asosiy birlikda: ml yoki g (B30: nomi tarixiy). */
  volumeMl: z.number().int().min(1).max(1_000_000),
  measureUnit: measureUnitSchema,
  /** Standart narx turidagi 1 blok narxi; null — narxni olib tashlash. */
  packPrice: packPriceSchema.nullable().optional(),
  packSize: z.number().int().min(1).max(200),
  packWeightG: z.number().int().min(1).max(1_000_000).nullable(),
  /** Tannarx — 1 blok (B17, Foyda hisobi). Yo'q bo'lsa foyda taxmin qilinmaydi. */
  costPrice: z.number().int().min(0).max(1_000_000_000).nullable(),
  shelfLifeDays: z.number().int().min(1).max(3650).nullable(),
  sku: optionalText(40),
  barcode: optionalText(32),
  imageKey: imageKeySchema,
  isActive: z.boolean(),
  sort: z.number().int().min(0).max(100_000),
  /** Minimal qoldiq — BLOKDA (bazada donada saqlanadi). */
  minLevel: z.number().int().min(0).max(100_000),
  location: optionalText(20),
};

export const productInputSchema = z.object({
  ...productFields,
  measureUnit: productFields.measureUnit.default('ml'),
  packWeightG: productFields.packWeightG.default(null),
  costPrice: productFields.costPrice.default(null),
  shelfLifeDays: productFields.shelfLifeDays.default(null),
  sku: productFields.sku.default(null),
  barcode: productFields.barcode.default(null),
  isActive: productFields.isActive.default(true),
  sort: productFields.sort.default(0),
  minLevel: productFields.minLevel.default(0),
  location: productFields.location.default(null),
});
export type ProductInput = z.input<typeof productInputSchema>;
/** PATCH — faqat yuborilgan maydonlar (standart qiymatlar qo'llanmaydi). */
export const productPatchSchema = z.object(productFields).partial();
export type ProductPatch = z.input<typeof productPatchSchema>;

export const adminProductSchema = z.object({
  id: z.string(),
  slug: z.string(),
  categorySlug: z.string(),
  name: localizedNameSchema,
  flavor: z.string(),
  volumeMl: z.number().int(),
  measureUnit: measureUnitSchema.default('ml'),
  packSize: z.number().int(),
  packWeightG: z.number().int().nullable(),
  costPrice: z.number().int().nullable(),
  shelfLifeDays: z.number().int().nullable(),
  sku: z.string().nullable(),
  barcode: z.string().nullable(),
  imageKey: z.string(),
  imageUrl: z.string(),
  isActive: z.boolean(),
  sort: z.number().int(),
  isMock: z.boolean(),
  /** Standart narx turidagi narx. */
  defaultPackPrice: moneySchema.nullable(),
  /** onHand/reserved/available — DONADA; minLevel — BLOKDA (forma uchun). */
  stock: z.object({
    onHand: z.number().int(),
    reserved: z.number().int(),
    available: z.number().int(),
    minLevel: z.number().int(),
    location: z.string().nullable(),
  }),
  availability: z.enum(AVAILABILITY_VALUES),
  updatedAt: z.string(),
});
export type AdminProduct = z.infer<typeof adminProductSchema>;
export const adminProductListSchema = listResponseSchema(adminProductSchema);

export const productImageResponseSchema = z.object({ key: z.string(), url: z.string() });
export type ProductImageResponse = z.infer<typeof productImageResponseSchema>;

/** Rasm yuklash chegarasi (docs/04: ≤ 3 MB, jpeg/png/webp). */
export const PRODUCT_IMAGE_MAX_BYTES = 3 * 1024 * 1024;
export const PRODUCT_IMAGE_TYPES = ['image/webp', 'image/png', 'image/jpeg'] as const;

/* ------------------------------------------------------------------ admin: narx turlari */

export const priceListSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  isDefault: z.boolean(),
  shopCount: z.number().int(),
  pricedCount: z.number().int(),
});
export type PriceList = z.infer<typeof priceListSchema>;

export const priceListNameSchema = z.string().trim().min(2).max(60);

export const priceListCreateSchema = z.object({
  name: priceListNameSchema,
  /** Shu narx turidan nusxa (ixtiyoriy). */
  copyFromId: z.number().int().positive().nullable().optional(),
  /** Nusxa narxlariga foiz o'zgarishi: −5 → 5% arzon (butun so'mga yaxlitlanadi). */
  percent: z.number().min(-90).max(500).optional(),
});
export type PriceListCreate = z.input<typeof priceListCreateSchema>;

export const priceListPatchSchema = z
  .object({ name: priceListNameSchema, isDefault: z.literal(true) })
  .partial();
export type PriceListPatch = z.input<typeof priceListPatchSchema>;

export const priceListItemSchema = z.object({
  productId: z.string(),
  name: localizedNameSchema,
  flavor: z.string(),
  volumeMl: z.number().int(),
  measureUnit: measureUnitSchema.default('ml'),
  packSize: z.number().int(),
  imageUrl: z.string(),
  isActive: z.boolean(),
  packPrice: moneySchema.nullable(),
});
export type PriceListItem = z.infer<typeof priceListItemSchema>;

export const priceListItemsResponseSchema = z.object({
  priceList: priceListSchema,
  items: z.array(priceListItemSchema),
});
export type PriceListItemsResponse = z.infer<typeof priceListItemsResponseSchema>;

/** PUT: berilgan mahsulotlar narxi; `null` — narxni olib tashlash (diler bu mahsulotni ko'rmaydi). */
export const priceListItemsUpdateSchema = z.object({
  items: z
    .array(z.object({ productId: z.string().min(1), packPrice: packPriceSchema.nullable() }))
    .min(1)
    .max(500)
    .refine((items) => new Set(items.map((i) => i.productId)).size === items.length, {
      error: 'mahsulot takrorlangan',
    }),
});
export type PriceListItemsUpdate = z.input<typeof priceListItemsUpdateSchema>;

/* ------------------------------------------------------------------ rasm o'lchamlari (B08) */

/**
 * Mahsulot rasmi variantlari (docs/15 §C): asosiy fayl `<nom>.webp` + `<nom>-200.webp`,
 * `-400`, `-800`. Server rasmni qayta ishlamaydi (native modul yo'q): yuklashda brauzer
 * 3 o'lchamni o'zi tayyorlaydi; variant yo'q bo'lsa server asosiy faylni beradi.
 */
export const PRODUCT_IMAGE_WIDTHS = [200, 400, 800] as const;
export type ProductImageWidth = (typeof PRODUCT_IMAGE_WIDTHS)[number];

/** `/api/v1/files/products/x.webp` → `/api/v1/files/products/x-400.webp`. WebP bo'lmasa — o'zgarmaydi. */
export function productImageVariant(url: string, width: ProductImageWidth): string {
  return url.endsWith('.webp') ? url.replace(/\.webp$/, `-${String(width)}.webp`) : url;
}

/** `<img srcset>` qiymati; WebP bo'lmagan (eski) rasm uchun `undefined`. */
export function productImageSrcSet(url: string): string | undefined {
  if (!url.endsWith('.webp')) return undefined;
  return PRODUCT_IMAGE_WIDTHS.map((w) => `${productImageVariant(url, w)} ${String(w)}w`).join(', ');
}

/** Variant yuklash: `POST /admin/product-images?for=<asosiy kalit>&width=200|400|800`. */
export const productImageQuerySchema = z.object({
  for: imageKeySchema.optional(),
  width: z.coerce
    .number()
    .int()
    .refine((w) => (PRODUCT_IMAGE_WIDTHS as readonly number[]).includes(w), {
      error: '200, 400 yoki 800',
    })
    .optional(),
});
