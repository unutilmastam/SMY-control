/**
 * B49: O'zbekiston avtomobil raqami. Saqlanishi: "01 A 123 EA" (jismoniy shaxs: harf, 3 raqam,
 * 2 harf) yoki "01 123 ABC" (yuridik shaxs: 3 raqam, 3 harf). Chapdagi 2 raqam — hudud kodi.
 */
const LETTER = /^[A-Z]$/;
const DIGIT = /^\d$/;

/** Hudud kodi: faqat 2 ta raqam. */
export function normalizePlateRegion(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 2);
}

/** Asosiy qism: kiritilgan matn → "A 123 EA" / "123 ABC" (ortiqcha va noto'g'ri belgilar tashlanadi). */
export function formatPlateNumber(raw: string): string {
  const chars = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!chars) return '';
  const legal = DIGIT.test(chars[0] ?? '');
  const pattern = legal ? ['d', 'd', 'd', 'l', 'l', 'l'] : ['l', 'd', 'd', 'd', 'l', 'l'];
  const out: string[] = [];
  for (const c of chars) {
    const want = pattern[out.length];
    if (!want) break;
    if ((want === 'd' && DIGIT.test(c)) || (want === 'l' && LETTER.test(c))) out.push(c);
  }
  const groups = legal ? [3, 3] : [1, 3, 2];
  const parts: string[] = [];
  let i = 0;
  for (const g of groups) {
    const part = out.slice(i, i + g).join('');
    if (part) parts.push(part);
    i += g;
  }
  return parts.join(' ');
}

/** To'liq raqammi (hudud 2 raqam + asosiy qism to'liq). */
export function isPlateComplete(region: string, number: string): boolean {
  return /^\d{2}$/.test(region) && /^([A-Z] \d{3} [A-Z]{2}|\d{3} [A-Z]{3})$/.test(number);
}

export interface ParsedPlate {
  region: string;
  number: string;
}

/** Saqlangan qiymat → qismlar; raqam ko'rinishida bo'lmasa (eski erkin matn) — null. */
export function parsePlate(value: string | null | undefined): ParsedPlate | null {
  const m = /^(\d{2})\s+([A-Z0-9 ]+)$/.exec((value ?? '').trim().toUpperCase());
  if (!m) return null;
  const number = formatPlateNumber(m[2] ?? '');
  return number ? { region: m[1] ?? '', number } : null;
}

export function joinPlate(region: string, number: string): string {
  return [region, number].filter(Boolean).join(' ');
}
