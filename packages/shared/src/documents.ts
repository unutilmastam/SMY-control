import { z } from 'zod';
import { receiptSchema } from './receipts';

/**
 * B63: hujjatlar arxivi manifesti — kompyuterda avtomatik saqlash uchun.
 * Mijoz ro'yxatni `since` kursori bilan sahifalab oladi va yetishmagan fayllarni yuklaydi.
 */
export const DOC_FILE_KINDS = ['PACKED_PHOTO', 'PROOF_PHOTO', 'SIGNATURE'] as const;
export type DocFileKind = (typeof DOC_FILE_KINDS)[number];

/** Bir so'rovda ko'pi bilan nechta buyurtma. */
export const DOC_MANIFEST_LIMIT = 200;
/** Kursor berilmasa — oxirgi necha kun. */
export const DOC_MANIFEST_DEFAULT_DAYS = 90;

export const docManifestQuerySchema = z.object({
  since: z.iso.datetime({ offset: true }).optional(),
  /** Bir xil `updatedAt` dagi buyurtmalarni o'tkazib yubormaslik uchun: oxirgi olingan ID. */
  after: z
    .string()
    .regex(/^[0-9A-HJKMNP-TV-Z]{26}$/)
    .optional(),
  limit: z.coerce.number().int().min(1).max(DOC_MANIFEST_LIMIT).optional(),
});
export type DocManifestQuery = z.infer<typeof docManifestQuerySchema>;

export const docFileSchema = z.object({
  kind: z.enum(DOC_FILE_KINDS),
  /** API yo'li: `/api/v1/files/...`. */
  url: z.string(),
});
export type DocFile = z.infer<typeof docFileSchema>;

export const docOrderSchema = z.object({
  orderId: z.string(),
  number: z.string(),
  shopName: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  /** Nakladnoy PDF yo'li (`/orders/:id/invoice.pdf`) yoki `null` (bu rolga ko'rinmaydi). */
  invoicePath: z.string().nullable(),
  files: z.array(docFileSchema),
  receipts: z.array(receiptSchema),
});
export type DocOrder = z.infer<typeof docOrderSchema>;

export const docManifestSchema = z.object({
  items: z.array(docOrderSchema),
  /** Keyingi so'rov uchun: `since` + `after`. `null` — oxiriga yetildi. */
  next: z.object({ since: z.string(), after: z.string() }).nullable(),
  serverTime: z.string(),
  /** B93: oxirgi "Hammasini tozalash" vaqti — o'zgarsa qurilma arxivi tozalanadi. */
  resetAt: z.string().nullable().default(null),
});
export type DocManifest = z.infer<typeof docManifestSchema>;

/** B93: `settings` kaliti — oxirgi to'liq tozalash vaqti (ISO). */
export const RESET_MARKER_KEY = 'setup.reset_at';
