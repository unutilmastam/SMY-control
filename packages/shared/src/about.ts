import { z } from 'zod';

/**
 * B50: Sozlamalar → "Ilova haqida" matni. Barcha ilovalarda ko'rinadi, lekin faqat obuna
 * nazoratchisi (VENDOR, SMY ilovasi) o'zgartira oladi. null — ilovadagi standart matn.
 */
export const APP_ABOUT_SETTINGS_KEY = 'app_about';

const TELEGRAM_RE = /^[A-Za-z0-9_]{5,32}$/;
const telegramMessage = 'Telegram nomi: 5–32 ta lotin harf, raqam yoki _';

export const appAboutSchema = z.object({
  /** Sarlavha (masalan "Fikringiz biz uchun muhim!"); null — standart. */
  title: z.string().trim().min(1).max(120).nullable(),
  /** Asosiy matn; null — standart. */
  text: z.string().trim().min(1).max(1000).nullable(),
  /** Telegram foydalanuvchi nomi (`@` siz); null — standart (ilova yaratuvchisi). */
  telegram: z.string().regex(TELEGRAM_RE, telegramMessage).nullable(),
  /** Oxirgi o'zgarish (ISO, UTC); hali o'zgartirilmagan bo'lsa null. */
  updatedAt: z.string().nullable(),
});
export type AppAbout = z.infer<typeof appAboutSchema>;

/** Kirish: Telegram `@` bilan yozilsa ham qabul qilinadi (olib tashlanadi). */
export const updateAppAboutSchema = z.object({
  title: appAboutSchema.shape.title,
  text: appAboutSchema.shape.text,
  telegram: z
    .string()
    .trim()
    .transform((v) => v.replace(/^@/, ''))
    .pipe(z.string().regex(TELEGRAM_RE, telegramMessage))
    .nullable(),
});
export type UpdateAppAbout = z.infer<typeof updateAppAboutSchema>;

export const EMPTY_APP_ABOUT: AppAbout = {
  title: null,
  text: null,
  telegram: null,
  updatedAt: null,
};
