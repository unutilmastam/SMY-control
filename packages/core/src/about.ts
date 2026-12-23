/**
 * B35: ilova yaratuvchisi bilan aloqa (Sozlamalar → "Ilova haqida").
 * Telegram foydalanuvchi nomi `@` siz (SAVOLLAR 172: yaratuvchi bergan, 2026-12-14).
 */
export const CREATOR_TELEGRAM: string | null = 'ITcoDe_Uz';

export function telegramUrl(username: string): string {
  return `https://t.me/${encodeURIComponent(username.replace(/^@/, ''))}`;
}
