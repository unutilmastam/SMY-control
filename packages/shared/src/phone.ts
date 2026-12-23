/**
 * O'zbekiston telefon raqami: saqlash formati E.164 `+998901234567`,
 * ekranda `+998 90 123 45 67`.
 */
export const UZ_PHONE_PREFIX = '+998';
const LOCAL_LENGTH = 9;

/** Kiritilgan matndan mahalliy 9 ta raqamni ajratadi (998 prefiksi bo'lsa olib tashlanadi). */
export function extractUzLocalDigits(input: string): string {
  const trimmed = input.trim();
  let digits = trimmed.replace(/\D/g, '');
  if (
    trimmed.startsWith(UZ_PHONE_PREFIX) ||
    (digits.length > LOCAL_LENGTH && digits.startsWith('998'))
  ) {
    digits = digits.slice(3);
  }
  return digits.slice(0, LOCAL_LENGTH);
}

/** Mahalliy raqamlar → "+998 90 123 45 67" (qisman kiritilgan bo'lsa ham). */
export function formatUzPhone(input: string): string {
  const d = extractUzLocalDigits(input);
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return [UZ_PHONE_PREFIX, ...parts].join(' ');
}

/** To'liq raqam bo'lsa E.164 (`+998901234567`), aks holda null. */
export function toE164UzPhone(input: string): string | null {
  const d = extractUzLocalDigits(input);
  return d.length === LOCAL_LENGTH ? `${UZ_PHONE_PREFIX}${d}` : null;
}
