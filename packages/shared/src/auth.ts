import { z } from 'zod';
import { LOCALES, ROLE_VALUES } from './enums';
import { APP_IDS } from './apps';
import { toE164UzPhone } from './phone';

/** Parol qoidasi (docs/07 §1): kamida 8 belgi. bcrypt 72 baytdan uzunini kesadi. */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Parol kamida ${String(PASSWORD_MIN)} belgi`)
  .max(PASSWORD_MAX, `Parol ko'pi bilan ${String(PASSWORD_MAX)} belgi`);

/** Har qanday ko'rinishdagi raqam → E.164 `+998901234567`. */
export const uzPhoneSchema = z
  .string()
  .trim()
  .max(32)
  .transform((v, ctx) => {
    const e164 = toE164UzPhone(v);
    if (!e164) {
      ctx.addIssue({ code: 'custom', message: "Telefon raqami noto'g'ri" });
      return z.NEVER;
    }
    return e164;
  });

/**
 * Xodim logini (telefonsiz xodimlar uchun, admin beradi): 3–32 belgi, lotin harfi bilan
 * boshlanadi — shuning uchun telefon raqamidan doim farqlanadi. Kichik harfga o'tkaziladi.
 */
export const LOGIN_NAME_MAX = 32;
export const LOGIN_NAME_RE = /^[a-z][a-z0-9._-]{2,31}$/;
export const loginNameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(LOGIN_NAME_RE, 'Login: 3–32 belgi, lotin harfi bilan boshlanadi (a-z, 0-9, . _ -)');

/** Kirish identifikatori: telefon (`+998…`) yoki login. Harf bilan boshlansa — login. */
export function parseLoginIdentifier(
  input: string,
): { kind: 'phone'; phone: string } | { kind: 'login'; login: string } | null {
  const v = input.trim();
  if (/^[a-z]/i.test(v)) {
    const login = v.toLowerCase();
    return LOGIN_NAME_RE.test(login) ? { kind: 'login', login } : null;
  }
  const phone = toE164UzPhone(v);
  return phone ? { kind: 'phone', phone } : null;
}

export const loginRequestSchema = z
  .object({
    /** Telefon yoki login. */
    login: z.string().trim().max(LOGIN_NAME_MAX).optional(),
    /** Eski mijozlar (keshdagi ilova) uchun: faqat telefon. */
    phone: z.string().trim().max(32).optional(),
    // Login paytida faqat bo'sh emasligi tekshiriladi (eski qisqa parollar ham kirsin).
    password: z.string().min(1, 'Parolni kiriting').max(PASSWORD_MAX),
    /** B25: maxfiy kod bilan tasdiqlangan qurilma tokeni (Agent, Ombor, Kuryer). */
    deviceToken: z
      .string()
      .trim()
      .regex(/^[\w-]{43}$/)
      .optional(),
    /**
     * B60: qaysi ilovadan kirilyapti. Berilsa va rol shu ilovaga tegishli bo'lmasa — oddiy
     * "login yoki parol xato" (boshqa ilova hisobi borligi oshkor qilinmaydi).
     */
    app: z.enum(APP_IDS).optional(),
  })
  .refine((v) => Boolean(v.login ?? v.phone), {
    path: ['login'],
    error: 'Telefon yoki loginni kiriting',
  });
export type LoginRequest = z.input<typeof loginRequestSchema>;

export const changePasswordRequestSchema = z
  .object({
    currentPassword: z.string().min(1, 'Joriy parolni kiriting').max(PASSWORD_MAX),
    newPassword: passwordSchema,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ['newPassword'],
    error: 'Yangi parol eskisidan farq qilishi kerak',
  });
export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;

/**
 * O'z profilini o'zgartirish. Til — hamma; ism va telefon — faqat ADMIN (R16, B25).
 * Xodimlar ism/telefonini admin o'zgartiradi (Xodimlar sahifasi).
 */
/** B61: elektron pochta — bo'shliqsiz, kichik harf, 254 belgigacha. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Pochta juda uzun')
  .pipe(z.email("Pochta manzili noto'g'ri"));

/** B73: foydalanuvchi sozlamalari — akkauntga bog'liq (qaysi qurilmadan kirsa ham bir xil). */
export const userPrefsSchema = z.object({
  /** B71: agent — "Daftardan kiritish" rejimi. */
  ledgerMode: z.boolean().optional(),
  /** B75: agent bonus funksiyasini yoqqan (admin ruxsat bergan bo'lsa). */
  bonusMode: z.boolean().optional(),
  /** S3 (SMY): muhim hodisalar nusxasi pochtaga. */
  emailAlerts: z.boolean().optional(),
});
export type UserPrefs = z.infer<typeof userPrefsSchema>;

export const updateMeRequestSchema = z
  .object({
    locale: z.enum(LOCALES).optional(),
    fullName: z.string().trim().min(2, 'Ism kamida 2 belgi').max(120).optional(),
    phone: uzPhoneSchema.optional(),
    /** B61: parolni tiklash pochtasi (faqat ADMIN). `null` — olib tashlash. */
    email: emailSchema.nullable().optional(),
    /** B73: o'z sozlamalari (qisman — faqat berilgan kalitlar o'zgaradi). */
    prefs: userPrefsSchema.optional(),
  })
  .refine(
    (v) =>
      v.locale !== undefined ||
      v.fullName !== undefined ||
      v.phone !== undefined ||
      v.email !== undefined ||
      v.prefs !== undefined,
    { error: "O'zgartirish yo'q" },
  );
export type UpdateMeRequest = z.infer<typeof updateMeRequestSchema>;

export const authUserSchema = z.object({
  id: z.string(),
  /** Telefonsiz xodimda null (login bilan kiradi). */
  phone: z.string().nullable(),
  login: z.string().nullable().default(null),
  fullName: z.string(),
  role: z.enum(ROLE_VALUES),
  locale: z.enum(LOCALES),
  mustChangePassword: z.boolean(),
  /** Profil rasmi (admin yuklaydi; admin o'zinikini o'zi) — B25, R15. */
  avatarUrl: z.string().nullable().default(null),
  /** B61: parolni tiklash pochtasi (faqat o'z profilida ko'rinadi). */
  email: z.string().nullable().default(null),
  /** B73: akkaunt sozlamalari. */
  prefs: userPrefsSchema.default({}),
});
export type AuthUser = z.infer<typeof authUserSchema>;

export const authTokenResponseSchema = z.object({
  accessToken: z.string(),
  /** Soniyalarda (900 = 15 daq). */
  expiresIn: z.number().int().positive(),
  user: authUserSchema,
});
export type AuthTokenResponse = z.infer<typeof authTokenResponseSchema>;

/** Access token muddati (docs/07): 15 daqiqa. */
export const ACCESS_TOKEN_TTL_SEC = 15 * 60;
/** Refresh token muddati: 30 kun. */
export const REFRESH_TOKEN_TTL_SEC = 30 * 24 * 60 * 60;
/** Refresh cookie nomi (docs/04). */
export const REFRESH_COOKIE = 'brf_rt';
