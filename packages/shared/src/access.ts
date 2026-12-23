import { z } from 'zod';
import { uzPhoneSchema } from './auth';
import { STAFF_ROLES } from './staff';

/**
 * B25 — hodim ilovasiga kirish: maxfiy kod (docs/16 §6, R17–R19).
 *
 * Oqim: qurilma `POST /auth/device/start` bilan token oladi → hodim admin bergan 5 xonali kodni
 * kiritadi (`/auth/device/unlock`) → qurilma shu hodimga bog'lanadi → login/parol oynasi.
 * Login paytida server qurilma tokeni shu hodimga bog'langanini tekshiradi — login/parolni bilgan
 * begona odam boshqa qurilmadan kira olmaydi. Kod 3 marta xato — qurilma bloklanadi, faqat admin
 * ochadi (SAVOLLAR 140, 146).
 */

/** Maxfiy kod talab qilinadigan ilovalar va rollar. */
export const ACCESS_CODE_APPS = ['diler', 'ombor', 'kuryer'] as const;
export type AccessCodeApp = (typeof ACCESS_CODE_APPS)[number];
export const ACCESS_CODE_ROLES = ['AGENT', 'WAREHOUSE', 'COURIER'] as const;
export type AccessCodeRole = (typeof ACCESS_CODE_ROLES)[number];

export function roleNeedsAccessCode(role: string): role is AccessCodeRole {
  return (ACCESS_CODE_ROLES as readonly string[]).includes(role);
}

/** Ilova → rol (har ilova bitta hodim turiga). */
export const ACCESS_CODE_APP_ROLE: Readonly<Record<AccessCodeApp, AccessCodeRole>> = {
  diler: 'AGENT',
  ombor: 'WAREHOUSE',
  kuryer: 'COURIER',
};

export const ACCESS_CODE_LENGTH = 5;
/** Shuncha xato urinishdan keyin qurilma bloklanadi. */
export const ACCESS_CODE_MAX_ATTEMPTS = 3;

export const accessCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{5}$/, '5 xonali raqam kiriting');

/** Qurilma tokeni (base64url, 32 bayt). Faqat shu qurilmada saqlanadi. */
export const deviceTokenSchema = z
  .string()
  .trim()
  .regex(/^[\w-]{43}$/, 'Qurilma tokeni');

export const DEVICE_STATUSES = ['PENDING', 'ACTIVE', 'BLOCKED', 'REVOKED'] as const;
export type DeviceStatus = (typeof DEVICE_STATUSES)[number];

export const deviceStartRequestSchema = z.object({ app: z.enum(ACCESS_CODE_APPS) });
export const deviceStartResponseSchema = z.object({ deviceToken: z.string() });

export const deviceTokenRequestSchema = z.object({ deviceToken: deviceTokenSchema });

export const deviceUnlockRequestSchema = z.object({
  deviceToken: deviceTokenSchema,
  code: accessCodeSchema,
});

/**
 * Qurilma holati (kod oynasi, blok oynasi). `required: false` — serverda kod talabi o'chiq
 * (dev/test), ilova to'g'ridan-to'g'ri login oynasini ochadi.
 */
export const deviceStatusSchema = z.object({
  required: z.boolean(),
  status: z.enum(DEVICE_STATUSES),
  attemptsLeft: z.number().int().min(0),
  appealSent: z.boolean(),
});
export type DeviceStatusInfo = z.infer<typeof deviceStatusSchema>;

export const deviceAppealRequestSchema = z.object({
  deviceToken: deviceTokenSchema,
  fullName: z.string().trim().min(2, 'Ismingizni yozing').max(120),
  phone: uzPhoneSchema.optional(),
  note: z.string().trim().max(300).optional(),
});
export type DeviceAppealRequest = z.input<typeof deviceAppealRequestSchema>;

/* ------------------------------------------------------------------ admin */

/** Oson topiladigan kodlar (11111, 12345, 98765 ...) — admin qo'lda bera olmaydi. */
export function isWeakAccessCode(code: string): boolean {
  if (/^(\d)\1{4}$/.test(code)) return true;
  const d = Array.from(code, Number);
  const step = (d[1] ?? 0) - (d[0] ?? 0);
  return (step === 1 || step === -1) && d.every((v, i) => i === 0 || v - (d[i - 1] ?? 0) === step);
}

export const staffAccessCodeRequestSchema = z.object({
  /** Berilmasa — server tasodifiy kod yaratadi. */
  code: accessCodeSchema
    .refine((c) => !isWeakAccessCode(c), { error: 'Juda oson kod — boshqasini tanlang' })
    .optional(),
});
export type StaffAccessCodeRequest = z.input<typeof staffAccessCodeRequestSchema>;

/** Kod faqat shu javobda bir marta ko'rsatiladi; serverda faqat xeshi saqlanadi. */
export const staffAccessCodeResponseSchema = z.object({
  code: z.string(),
  setAt: z.string(),
});

export const staffDeviceSchema = z.object({
  id: z.string(),
  app: z.enum(ACCESS_CODE_APPS),
  status: z.enum(DEVICE_STATUSES),
  failedAttempts: z.number().int(),
  /** Bog'langan hodim (PENDING/BLOCKED qurilmada yo'q bo'lishi mumkin). */
  user: z
    .object({
      id: z.string(),
      fullName: z.string(),
      role: z.enum(STAFF_ROLES),
      avatarUrl: z.string().nullable(),
    })
    .nullable(),
  userAgent: z.string().nullable(),
  ip: z.string().nullable(),
  appeal: z
    .object({
      fullName: z.string(),
      phone: z.string().nullable(),
      note: z.string().nullable(),
      at: z.string(),
    })
    .nullable(),
  blockedAt: z.string().nullable(),
  unlockedAt: z.string().nullable(),
  lastUsedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type StaffDevice = z.infer<typeof staffDeviceSchema>;

export const staffDeviceQuerySchema = z.object({
  /** `blocked` — bloklangan (murojaatlar), `active` — bog'langan qurilmalar. */
  filter: z.enum(['blocked', 'active']).default('blocked'),
  userId: z.string().optional(),
});
export type StaffDeviceQuery = z.input<typeof staffDeviceQuerySchema>;

export const staffDeviceListSchema = z.object({
  items: z.array(staffDeviceSchema),
  /** Bloklangan qurilmalar soni (menyu belgisi). */
  blockedCount: z.number().int(),
});
export type StaffDeviceList = z.infer<typeof staffDeviceListSchema>;
