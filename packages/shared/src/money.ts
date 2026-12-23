/**
 * Pul — butun son so'm (tiyinsiz), float ishlatilmaydi (CLAUDE.md §6).
 * Format: `1 250 000 so'm`, qisqa: `84,6 mln`.
 */
export type Sum = number | bigint;

export const CURRENCY_SUFFIX = "so'm";

function toBigInt(value: Sum): bigint {
  if (typeof value === 'bigint') return value;
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`Pul butun son bo'lishi kerak: ${String(value)}`);
  }
  return BigInt(value);
}

/** 1250000 → "1 250 000" (raqamlar guruhi oddiy bo'sh joy bilan). */
export function groupDigits(value: Sum): string {
  const n = toBigInt(value);
  const sign = n < 0n ? '-' : '';
  const digits = (n < 0n ? -n : n).toString();
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** 1250000 → "1 250 000 so'm" */
export function formatMoney(value: Sum, withSuffix = true): string {
  const s = groupDigits(value);
  return withSuffix ? `${s} ${CURRENCY_SUFFIX}` : s;
}

const UNITS: readonly (readonly [bigint, string])[] = [
  [1_000_000_000n, 'mlrd'],
  [1_000_000n, 'mln'],
  [1_000n, 'ming'],
];

/** 84600000 → "84,6 mln"; 1200000000 → "1,2 mlrd"; 950 → "950". Bir kasr xona, pastga yaxlitlanadi. */
export function formatMoneyShort(value: Sum): string {
  const n = toBigInt(value);
  const abs = n < 0n ? -n : n;
  const sign = n < 0n ? '-' : '';
  for (const [unit, name] of UNITS) {
    if (abs >= unit) {
      const tenths = (abs * 10n) / unit;
      const whole = tenths / 10n;
      const frac = tenths % 10n;
      const head = groupDigits(whole);
      return `${sign}${frac === 0n ? head : `${head},${frac.toString()}`} ${name}`;
    }
  }
  return sign + abs.toString();
}

/** "1 250 000 so'm" / "1250000" → 1250000; raqam bo'lmasa — null. */
export function parseMoney(input: string): number | null {
  const digits = input.replace(/\D/g, '');
  if (digits === '') return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}
