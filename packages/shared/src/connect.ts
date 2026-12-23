import { z } from 'zod';
import { appAboutSchema } from './about';
import { regionSettingsSchema, vendorRegionSchema } from './region';
import { setupControlsSchema } from './reset-key';
import { vendorHealthSchema, vendorUsageSchema } from './subscription';
import { vendorSystemSchema } from './vendor-system';

/**
 * SMY Control ↔ loyiha ulanish protokoli (docs/PROTOKOL.md).
 *
 * Loyiha har ~5 daqiqada `POST /api/v1/connect/sync` yuboradi:
 * - sarlavhalar: `X-Smy-Project` (loyiha nomi), `X-Smy-Time` (unix ms),
 *   `X-Smy-Signature` = hex(HMAC-SHA256(ulash kaliti, `${time}.${body}`));
 * - tana: o'z hisoboti (salomatlik, foydalanish, resurslar, bloklangan urinishlar).
 * Javob: SMY maxfiy kaliti bilan imzolangan litsenziya (Ed25519) va sozlamalar.
 * SMY ishlamay qolsa loyiha oxirgi litsenziya bilan `paidUntil + graceDays` gacha ishlaydi.
 */
export const CONNECT_PATH = '/connect/sync';
export const CONNECT_HEADERS = {
  project: 'x-smy-project',
  time: 'x-smy-time',
  signature: 'x-smy-signature',
} as const;
/** Imzo vaqti shu chegaradan ko'p farq qilsa — rad etiladi. */
export const CONNECT_MAX_SKEW_MS = 5 * 60_000;
/** Loyiha so'rovi tanasining chegarasi. */
export const CONNECT_MAX_BODY_BYTES = 256 * 1024;
/** Litsenziya formati prefiksi: `smy1.<payload>.<imzo>` (base64url). */
export const LICENSE_TOKEN_PREFIX = 'smy1';

export const PROJECT_SLUG_RE = /^[a-z][a-z0-9-]{1,38}[a-z0-9]$/;
export const projectSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(PROJECT_SLUG_RE, 'lotin kichik harf, raqam va "-" (3–40 belgi)');

/** Imzolangan litsenziya ichidagi ma'lumot. */
export const licensePayloadSchema = z.object({
  v: z.literal(1),
  /** Loyiha nomi (slug). */
  pid: z.string(),
  /** O'rnatish identifikatori — litsenziya boshqa loyihaga ko'chirilmaydi. */
  iid: z.string(),
  plan: z.string(),
  paidUntil: z.iso.datetime({ offset: true }),
  graceDays: z.number().int().min(0),
  manualLock: z.boolean(),
  lockReason: z.string().nullable(),
  monthlyFee: z.number().int().nonnegative(),
  /** Imzolangan vaqt (unix ms) — loyiha eskisini yangisi bilan almashtirmaydi. */
  iat: z.number().int().positive(),
});
export type LicensePayload = z.infer<typeof licensePayloadSchema>;

export const blockedAttemptSchema = vendorRegionSchema.shape.blocked.element;

/** Loyiha hisoboti (har bir qismi ixtiyoriy — loyiha nimani bera olsa). */
export const syncRequestSchema = z.object({
  appVersion: z.string().trim().min(1).max(60),
  /** Loyihadagi sozlamalar versiyasi (bilmasa 0). */
  configVersion: z.number().int().nonnegative().default(0),
  health: vendorHealthSchema.optional(),
  usage: vendorUsageSchema.optional(),
  system: vendorSystemSchema.optional(),
  region: z
    .object({ dataDate: z.string().max(40), blocked: z.array(blockedAttemptSchema).max(50) })
    .optional(),
});
export type SyncRequest = z.infer<typeof syncRequestSchema>;

/** Loyihaga yuboriladigan sozlamalar. */
export const projectConfigSchema = z.object({
  version: z.number().int().positive(),
  navHidden: z.boolean(),
  region: regionSettingsSchema,
  about: appAboutSchema,
  setupControls: setupControlsSchema,
  /** USB "noldan boshlash" kaliti izi (SHA-256 hex); null — kalit yaratilmagan. */
  resetKeyHash: z.string().length(64).nullable(),
});
export type ProjectConfig = z.infer<typeof projectConfigSchema>;

export const syncResponseSchema = z.object({
  serverTime: z.iso.datetime({ offset: true }),
  license: z.string(),
  /** Ochiq kalit (base64url, 32 bayt) — loyiha `.env` dagisi bilan solishtirsa bo'ladi. */
  publicKey: z.string(),
  config: projectConfigSchema,
});
export type SyncResponse = z.infer<typeof syncResponseSchema>;
