import { z } from 'zod';
import { emailSchema, passwordSchema } from './auth';

/**
 * B61: parolni tiklash va pochta (SMTP) sozlamalari. Alohida modul — Diler va boshqa
 * ilovalarning boshlang'ich JS'iga tushmaydi (faqat kerakli sahifalar lazy yuklaydi).
 */

/** B61: "Parolni unutdim" — pochta manzili. Javob doim bir xil (pochta bor-yo'qligi oshkor emas). */
export const forgotPasswordRequestSchema = z.object({ email: emailSchema });
export type ForgotPasswordRequest = z.infer<typeof forgotPasswordRequestSchema>;

/** Havoladagi token: 32 bayt, base64url (43 belgi). */
export const RESET_TOKEN_RE = /^[\w-]{43}$/;
/** Tiklash havolasi amal qilish muddati (daqiqa). */
export const RESET_TOKEN_TTL_MIN = 30;

export const resetPasswordRequestSchema = z.object({
  token: z.string().trim().regex(RESET_TOKEN_RE, 'Havola buzilgan'),
  newPassword: passwordSchema,
});
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;

/* ---------------------------------------------------------------- B61: pochta (SMTP) */

/** Admin ilovasida ko'rinadigan holat — parolsiz. */
export const mailSettingsSchema = z.object({
  /** Sozlangan va ishlatsa bo'ladi. */
  configured: z.boolean(),
  /** Serverda shifrlash kaliti bor (parolni saqlash mumkin). */
  canStore: z.boolean(),
  host: z.string().nullable(),
  port: z.number().int().nullable(),
  secure: z.boolean(),
  user: z.string().nullable(),
  fromName: z.string().nullable(),
  hasPassword: z.boolean(),
});
export type MailSettings = z.infer<typeof mailSettingsSchema>;

export const mailSettingsUpdateSchema = z.object({
  host: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(253)
    .regex(/^[a-z0-9.-]+$/, "Server nomi noto'g'ri"),
  port: z.number().int().min(1).max(65535),
  /** 465 — SSL; 587 — STARTTLS. */
  secure: z.boolean(),
  /** Login — odatda to'liq pochta manzili (xat shu manzildan yuboriladi). */
  user: emailSchema,
  /** Bo'sh qoldirilsa — eskisi saqlanadi. */
  password: z.string().min(1).max(256).optional(),
  fromName: z.string().trim().min(1).max(80).default('SMY Control'),
});
export type MailSettingsUpdate = z.input<typeof mailSettingsUpdateSchema>;

export const mailTestSchema = z.object({ to: emailSchema });
export type MailTest = z.infer<typeof mailTestSchema>;
