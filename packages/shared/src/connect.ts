import { z } from 'zod';
import { appAboutSchema } from './about';
import { DESIGN_POLICY_DEFAULTS, designPolicySchema } from './design-policy';
import { regionSettingsSchema, vendorRegionSchema } from './region';
import { setupControlsSchema } from './reset-key';
import {
  MAX_GRACE_DAYS,
  SUBSCRIPTION_PAYMENT_METHODS,
  subscriptionPaymentSchema,
  vendorHealthSchema,
  vendorUsageSchema,
} from './subscription';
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
/**
 * S22/S24: loyiha admin ilovasi konkursni SMY orqali ko'radi va cheklangan boshqaradi.
 * Tana: `{ path, actor }`, imzo sync bilan bir xil. Javob — konkurs serverining javobi (JSON yoki rasm).
 */
export const KONKURS_CONNECT_PATH = '/connect/konkurs';
/** O'qish uchun ruxsat etilgan yo'llar: holat, ishtirokchilar, rasm, sovg'alar, e'lonlar, sozlamalar. */
export const KONKURS_READ_PATH_RE =
  /^\/(status|participants|participants\/\d{1,10}|photos\/\d{1,10}|prizes|prizes\/\d{1,10}\/image|broadcasts|settings)(\?[A-Za-z0-9=&%._+@-]{0,300})?$/;
/**
 * S24: loyiha admini boshqara oladigan sozlamalar. Bot tokeni, AI kaliti, saqlash kanali,
 * ekran/AI chegaralari — faqat SMY'da (maxfiy va texnik).
 */
export const KONKURS_ADMIN_SETTINGS_KEYS = [
  'contestTitle',
  'contestStart',
  'contestEnd',
  'welcomeText',
  'rulesText',
  'helpText',
  'successText',
  'closedText',
  'paused',
  'pausedText',
  'notBarffText',
] as const;
const ADMIN_KEYS: readonly string[] = KONKURS_ADMIN_SETTINGS_KEYS;
export const KONKURS_CONNECT_MAX_BODY_BYTES = 3 * 1024 * 1024;

/** Yozish amallari: sovg'alar, ishtirokchi holati/o'chirish, e'lon, sozlamalar (faqat ruxsat etilgan kalitlar). */
function writeAllowed(method: string, path: string, body: Record<string, unknown> | undefined) {
  if (method === 'POST') {
    return (
      path === '/prizes' ||
      path === '/broadcasts' ||
      /^\/participants\/\d{1,10}\/status$/.test(path) ||
      /^\/broadcasts\/\d{1,10}\/stop$/.test(path)
    );
  }
  if (method === 'PUT') {
    if (path === '/settings') {
      const keys = Object.keys(body ?? {});
      return keys.length > 0 && keys.every((k) => ADMIN_KEYS.includes(k));
    }
    return /^\/prizes\/\d{1,10}$/.test(path);
  }
  return /^\/prizes\/\d{1,10}$/.test(path) || /^\/participants\/\d{1,10}(\?notify=1)?$/.test(path);
}

export const konkursConnectRequestSchema = z
  .object({
    method: z.enum(['GET', 'POST', 'PUT', 'DELETE']).default('GET'),
    path: z.string().max(400),
    actor: z.string().trim().min(1).max(60),
    body: z.record(z.string(), z.unknown()).optional(),
  })
  .refine(
    (r) =>
      r.method === 'GET'
        ? KONKURS_READ_PATH_RE.test(r.path)
        : writeAllowed(r.method, r.path, r.body),
    { error: "Bu yo'l ruxsat etilmagan", path: ['path'] },
  );
export type KonkursConnectRequest = z.infer<typeof konkursConnectRequestSchema>;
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

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Ko'chirish: loyihadagi eski obuna to'lovi (o'z identifikatori bilan — takror yozilmaydi). */
export const importedPaymentSchema = z.object({
  id: z.string().length(26),
  amount: z.number().int().nonnegative(),
  months: z.number().int().min(1).max(255),
  method: z.enum(SUBSCRIPTION_PAYMENT_METHODS),
  paidAt: z.iso.datetime({ offset: true }),
  periodFrom: isoDate,
  periodTo: isoDate,
  note: z.string().max(500).nullable(),
});

/**
 * Ko'chirish (bir marta): loyiha SMY'ga birinchi ulanganda o'zidagi obuna holati va
 * sozlamalarini yuboradi. SMY uni faqat loyiha hali ko'chirilmagan bo'lsa qabul qiladi.
 */
export const projectImportSchema = z.object({
  installId: z.string().length(26),
  clientName: z.string().trim().min(1).max(160),
  plan: z.string().trim().min(1).max(40),
  monthlyFee: z.number().int().nonnegative(),
  paidUntil: z.iso.datetime({ offset: true }),
  graceDays: z.number().int().min(0).max(MAX_GRACE_DAYS),
  manualLock: z.boolean(),
  lockReason: z.string().max(255).nullable(),
  navHidden: z.boolean(),
  region: regionSettingsSchema,
  about: appAboutSchema,
  setupControls: setupControlsSchema,
  resetKey: z
    .object({
      hash: z.string().regex(/^[0-9a-f]{64}$/),
      createdAt: z.iso.datetime({ offset: true }),
    })
    .nullable(),
  payments: z.array(importedPaymentSchema).max(500),
});
export type ProjectImport = z.infer<typeof projectImportSchema>;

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
  /** Birinchi ulanishda eski ma'lumotlar (javobda `imported: true` kelguncha yuboriladi). */
  import: projectImportSchema.optional(),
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
  resetKeyCreatedAt: z.iso.datetime({ offset: true }).nullable(),
  /** B113/S6: ilovalarda yoqilgan dizaynlar (eski SMY yubormasa — hammasi yoqilgan). */
  designs: designPolicySchema.default(DESIGN_POLICY_DEFAULTS),
});
export type ProjectConfig = z.infer<typeof projectConfigSchema>;

export const syncResponseSchema = z.object({
  serverTime: z.iso.datetime({ offset: true }),
  license: z.string(),
  /** Ochiq kalit (base64url, 32 bayt) — loyiha `.env` dagisi bilan solishtirsa bo'ladi. */
  publicKey: z.string(),
  config: projectConfigSchema,
  /** Loyiha ma'lumotlari SMY'ga ko'chirilganmi (true — `import` endi yuborilmaydi). */
  imported: z.boolean(),
  /** Oxirgi obuna to'lovlari (loyiha admin ilovasida ko'rinadi), eng yangisi birinchi. */
  payments: z.array(subscriptionPaymentSchema).max(50).default([]),
});
export type SyncResponse = z.infer<typeof syncResponseSchema>;
