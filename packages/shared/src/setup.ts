/**
 * Ishga tushirish (B20): Excel'dan mahsulot/magazin yuklash va sinov (MOCK) ma'lumotlarini tozalash.
 * Ustunlar ro'yxati — namuna fayl ham, o'quvchi ham shu yerdan (bir manba).
 */
import { z } from 'zod';
import { uzPhoneSchema } from './auth';
import { JUICE_FLAVORS } from './catalog';
import { UZ_REGIONS } from './regions';

export const IMPORT_KINDS = ['products', 'shops'] as const;
export type ImportKind = (typeof IMPORT_KINDS)[number];
export const importKindSchema = z.enum(IMPORT_KINDS);

export interface ImportColumn {
  key: string;
  /** Namuna fayldagi sarlavha (o'qishda shu matn bo'yicha topiladi, katta-kichik harf farqsiz). */
  header: string;
  required: boolean;
  /** Namuna fayldagi izoh. */
  hint: string;
}

export const PRODUCT_IMPORT_COLUMNS: readonly ImportColumn[] = [
  {
    key: 'sku',
    header: 'Kod (SKU)',
    required: true,
    hint: 'Takrorlanmas kod. Shu kod bor bo‘lsa — yangilanadi',
  },
  { key: 'nameUz', header: 'Nomi (lotin)', required: true, hint: 'Olma sharbati 1 L' },
  { key: 'nameRu', header: 'Nomi (rus)', required: true, hint: 'Яблочный сок 1 л' },
  {
    key: 'nameUzCyrl',
    header: 'Nomi (kirill)',
    required: false,
    hint: 'Bo‘sh — lotindan avtomatik',
  },
  { key: 'category', header: 'Kategoriya', required: true, hint: 'Yo‘q bo‘lsa yaratiladi' },
  { key: 'flavor', header: 'Ta’m', required: true, hint: JUICE_FLAVORS.join(', ') },
  { key: 'volumeMl', header: 'Hajmi (ml)', required: true, hint: '1000' },
  { key: 'packSize', header: 'Blokdagi dona', required: true, hint: '12' },
  { key: 'price', header: 'Narx (1 blok, so‘m)', required: true, hint: '156000' },
  {
    key: 'costPrice',
    header: 'Tannarx (1 blok, so‘m)',
    required: false,
    hint: 'Foyda hisobi uchun',
  },
  { key: 'barcode', header: 'Shtrix-kod', required: false, hint: '' },
  { key: 'active', header: 'Faol (ha/yo‘q)', required: false, hint: 'Bo‘sh — ha' },
];

export const SHOP_IMPORT_COLUMNS: readonly ImportColumn[] = [
  {
    key: 'name',
    header: 'Magazin nomi',
    required: true,
    hint: 'Telefon + nom bir xil bo‘lsa — yangilanadi',
  },
  { key: 'ownerFullName', header: 'Egasi (F.I.Sh.)', required: true, hint: '' },
  { key: 'ownerPhone', header: 'Telefon', required: true, hint: '+998 90 123 45 67' },
  { key: 'extraPhone', header: 'Qo‘shimcha telefon', required: false, hint: '' },
  { key: 'region', header: 'Viloyat', required: true, hint: UZ_REGIONS.join(', ') },
  { key: 'district', header: 'Tuman / shahar', required: true, hint: 'Denov' },
  { key: 'addressText', header: 'Manzil', required: true, hint: 'Amir Temur ko‘chasi, 11-uy' },
  { key: 'landmark', header: 'Mo‘ljal', required: false, hint: 'Bozor yonida' },
  { key: 'lat', header: 'Kenglik (lat)', required: false, hint: '38.2672 — xaritadan' },
  { key: 'lng', header: 'Uzunlik (lng)', required: false, hint: '67.8981' },
  { key: 'inn', header: 'INN', required: false, hint: '' },
  { key: 'creditLimit', header: 'Qarz limiti (so‘m)', required: false, hint: 'Bo‘sh — 0' },
  { key: 'agentPhone', header: 'Agent telefoni', required: false, hint: 'Biriktirilgan agent' },
];

export const IMPORT_COLUMNS: Record<ImportKind, readonly ImportColumn[]> = {
  products: PRODUCT_IMPORT_COLUMNS,
  shops: SHOP_IMPORT_COLUMNS,
};

/** "120 000", "120000.0", "120 000 so'm" → 120000. */
const intText = (min: number, max: number) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      const n = Number(v.replace(/so['‘’`]?m/i, '').replace(/[\s\u00a0,]/g, ''));
      if (!Number.isInteger(n) || n < min || n > max) {
        ctx.addIssue({ code: 'custom', message: `butun son ${String(min)}–${String(max)}` });
        return z.NEVER;
      }
      return n;
    });
const optional = <T extends z.ZodType>(s: T) => z.union([z.literal('').transform(() => null), s]);
const yesNo = z
  .string()
  .trim()
  .toLowerCase()
  .transform((v, ctx) => {
    if (v === '' || ['ha', 'да', 'yes', 'true', '1', 'faol'].includes(v)) return true;
    if (["yo'q", 'yo‘q', 'yoq', 'нет', 'no', 'false', '0', 'nofaol'].includes(v)) return false;
    ctx.addIssue({ code: 'custom', message: 'ha yoki yo‘q' });
    return z.NEVER;
  });
const coord = (max: number) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      const n = Number(v.replace(',', '.'));
      if (!Number.isFinite(n) || Math.abs(n) > max) {
        ctx.addIssue({ code: 'custom', message: 'koordinata noto‘g‘ri' });
        return z.NEVER;
      }
      return n;
    });

export const productImportRowSchema = z.object({
  sku: z.string().trim().min(1).max(40),
  nameUz: z.string().trim().min(2).max(120),
  nameRu: z.string().trim().min(2).max(120),
  nameUzCyrl: z.string().trim().max(120),
  category: z.string().trim().min(2).max(80),
  flavor: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.enum(JUICE_FLAVORS, { error: `ta’m: ${JUICE_FLAVORS.join(', ')}` })),
  volumeMl: intText(50, 20_000),
  packSize: intText(1, 200),
  price: intText(0, 1_000_000_000),
  costPrice: optional(intText(0, 1_000_000_000)),
  barcode: z.string().trim().max(32),
  active: yesNo,
});
export type ProductImportRow = z.output<typeof productImportRowSchema>;

export const shopImportRowSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    ownerFullName: z.string().trim().min(3).max(120),
    ownerPhone: uzPhoneSchema,
    extraPhone: optional(uzPhoneSchema),
    region: z
      .string()
      .trim()
      .transform((v, ctx) => {
        const hit = UZ_REGIONS.find((r) => r.toLowerCase() === v.toLowerCase());
        if (!hit) {
          ctx.addIssue({ code: 'custom', message: `viloyat: ${UZ_REGIONS.join(', ')}` });
          return z.NEVER;
        }
        return hit;
      }),
    district: z.string().trim().min(2).max(60),
    addressText: z.string().trim().min(3).max(255),
    landmark: z.string().trim().max(160),
    lat: optional(coord(90)),
    lng: optional(coord(180)),
    inn: z
      .string()
      .trim()
      .regex(/^(\d{9}|\d{14})?$/, 'INN 9 yoki 14 raqam'),
    creditLimit: optional(intText(0, 10_000_000_000)),
    agentPhone: optional(uzPhoneSchema),
  })
  .refine((r) => (r.lat === null) === (r.lng === null), {
    error: 'kenglik va uzunlik birga',
    path: ['lat'],
  });
export type ShopImportRow = z.output<typeof shopImportRowSchema>;

export const importErrorSchema = z.object({
  /** Excel qator raqami (1 dan). */
  row: z.number().int(),
  column: z.string().nullable(),
  message: z.string(),
});
export type ImportError = z.infer<typeof importErrorSchema>;

export const importReportSchema = z.object({
  kind: importKindSchema,
  dryRun: z.boolean(),
  total: z.number().int(),
  created: z.number().int(),
  updated: z.number().int(),
  errors: z.array(importErrorSchema),
});
export type ImportReport = z.infer<typeof importReportSchema>;

export const importQuerySchema = z.object({
  /** `1` — faqat tekshirish, bazaga yozilmaydi. */
  dryRun: z
    .enum(['0', '1'])
    .default('1')
    .transform((v) => v === '1'),
});

export const MOCK_PURGE_CONFIRM = 'TOZALASH';

/** Tozalanadigan sinov ma'lumotlari soni (oldindan ko'rish). */
export const mockSummarySchema = z.object({
  orders: z.number().int(),
  payments: z.number().int(),
  mockShops: z.number().int(),
  mockProducts: z.number().int(),
  mockUsers: z.number().int(),
  realShops: z.number().int(),
  realProducts: z.number().int(),
});
export type MockSummary = z.infer<typeof mockSummarySchema>;

export const mockPurgeInputSchema = z.object({
  confirm: z.literal(MOCK_PURGE_CONFIRM, {
    error: `Tasdiq uchun ${MOCK_PURGE_CONFIRM} deb yozing`,
  }),
});

export const mockPurgeResultSchema = z.object({
  backupFile: z.string(),
  deleted: mockSummarySchema.pick({
    orders: true,
    payments: true,
    mockShops: true,
    mockProducts: true,
    mockUsers: true,
  }),
});
export type MockPurgeResult = z.infer<typeof mockPurgeResultSchema>;

/* B65: to'liq tozalash — faqat xodimlar va mahsulotlar qoladi. */
export const FULL_RESET_CONFIRM = 'NOLDAN';

/**
 * B92: tozalashda nima qoladi — admin belgilaydi. Belgilanmagani o'chadi. Buyurtma, to'lov, kassa,
 * qarz, yetkazish tarixi har doim o'chadi; sozlamalar, obuna va audit jurnali har doim qoladi.
 */
export const RESET_KEEP_KEYS = ['staff', 'products', 'shops', 'stock', 'chat'] as const;
export type ResetKeepKey = (typeof RESET_KEEP_KEYS)[number];
/** Oldingi (B65) xatti-harakat: xodimlar va mahsulotlar qoladi. */
export const RESET_KEEP_DEFAULT: readonly ResetKeepKey[] = ['staff', 'products'];

/** To'liq tozalashdan oldin ko'rinadigan sonlar. */
export const resetSummarySchema = z.object({
  orders: z.number().int(),
  payments: z.number().int(),
  shops: z.number().int(),
  users: z.number().int(),
  products: z.number().int(),
  /** B92: chat xabarlari va qoldig'i bor mahsulot pozitsiyalari. */
  chat: z.number().int().default(0),
  stock: z.number().int().default(0),
});
export type ResetSummary = z.infer<typeof resetSummarySchema>;

export const resetInputSchema = z.object({
  confirm: z.literal(FULL_RESET_CONFIRM, {
    error: `Tasdiq uchun ${FULL_RESET_CONFIRM} deb yozing`,
  }),
  /** B92: qoldiriladiganlar (yuborilmasa — xodimlar va mahsulotlar). */
  keep: z
    .array(z.enum(RESET_KEEP_KEYS))
    .max(RESET_KEEP_KEYS.length)
    .default([...RESET_KEEP_DEFAULT]),
  /** B97: USB fleshkadagi kalit faylining matni (SMY Control yaratadi). */
  usbKey: z.string().max(4096).optional(),
});

export const resetResultSchema = z.object({
  backupFile: z.string(),
  deleted: resetSummarySchema.pick({ orders: true, payments: true, shops: true }).extend({
    /** B92: o'chirilgan xodim, mahsulot, chat xabarlari soni. */
    users: z.number().int().default(0),
    products: z.number().int().default(0),
    chat: z.number().int().default(0),
  }),
  keep: z.array(z.enum(RESET_KEEP_KEYS)).default([]),
});
export type ResetResult = z.infer<typeof resetResultSchema>;

/* ------------------------------------------------------------------ B94: zaxira nusxalar */

/** Tiklash tasdig'i (katta harflar bilan yoziladi). */
export const BACKUP_RESTORE_CONFIRM = 'TIKLASH';
/** Server shuncha soatda bir o'zi zaxira oladi. */
export const BACKUP_AUTO_HOURS = 24;
/** Fayldan tiklash: eng katta zaxira fayli. */
export const BACKUP_UPLOAD_MAX_BYTES = 500 * 1024 * 1024;

export const backupItemSchema = z.object({
  /** `barff-YYYYMMDD-HHMMSS.sql.gz` */
  name: z.string(),
  bytes: z.number().int().nonnegative(),
  /** Fayl nomidagi vaqt (UTC, ISO). */
  createdAt: z.string(),
});
export type BackupItem = z.infer<typeof backupItemSchema>;

export const backupListSchema = z.object({
  items: z.array(backupItemSchema),
  /** Serverda nechta eng yangi zaxira saqlanadi. */
  keep: z.number().int(),
  /** Keyingi avtomatik zaxira taxminan qachon (ISO) — `null`: hozir navbatda. */
  nextAutoAt: z.string().nullable(),
  /** Hozir zaxira olinmoqda yoki tiklanmoqda. */
  busy: z.enum(['backup', 'restore']).nullable(),
});
export type BackupList = z.infer<typeof backupListSchema>;

export const backupCreateResultSchema = backupItemSchema.extend({
  tables: z.number().int(),
  rows: z.number().int(),
  files: z.number().int(),
});
export type BackupCreateResult = z.infer<typeof backupCreateResultSchema>;

export const backupRestoreInputSchema = z.object({
  confirm: z.literal(BACKUP_RESTORE_CONFIRM),
  /** Admin paroli — qayta tasdiq. */
  password: z.string().min(1).max(200),
});
export type BackupRestoreInput = z.infer<typeof backupRestoreInputSchema>;

export const backupRestoreResultSchema = z.object({
  restored: z.string(),
  /** Tiklashdan oldingi holat shu nomda saqlandi (xato bo'lsa — shu bilan qaytariladi). */
  safetyBackup: z.string(),
  statements: z.number().int(),
  files: z.number().int(),
});
export type BackupRestoreResult = z.infer<typeof backupRestoreResultSchema>;

export const backupUploadResultSchema = backupItemSchema.extend({
  /** Zaxira asl olingan vaqt (fayl ichidan) — `null` bo'lishi mumkin. */
  takenAt: z.string().nullable(),
  tables: z.number().int(),
  files: z.number().int(),
});
export type BackupUploadResult = z.infer<typeof backupUploadResultSchema>;
