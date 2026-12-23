import { describe, expect, it } from 'vitest';
import {
  ORDER_STATUSES,
  ORDER_STATUS_META,
  PAYMENT_BADGE_META,
  formatMoney,
  formatMoneyShort,
  formatUzPhone,
  groupDigits,
  parseMoney,
  toE164UzPhone,
} from './index';

describe('formatMoney', () => {
  it.each([
    [0, "0 so'm"],
    [950, "950 so'm"],
    [52_000, "52 000 so'm"],
    [1_250_000, "1 250 000 so'm"],
    [-3_450_000, "-3 450 000 so'm"],
    [12_345_678_901_234n, "12 345 678 901 234 so'm"],
  ])('%s → %s', (value, expected) => {
    expect(formatMoney(value)).toBe(expected);
  });

  it('suffiks ixtiyoriy', () => {
    expect(formatMoney(1_250_000, false)).toBe('1 250 000');
    expect(groupDigits(1000)).toBe('1 000');
  });

  it('kasr sonni rad etadi', () => {
    expect(() => formatMoney(10.5)).toThrow(RangeError);
  });
});

describe('formatMoneyShort', () => {
  it.each([
    [950, '950'],
    [52_000, '52 ming'],
    [84_600_000, '84,6 mln'],
    [84_690_000, '84,6 mln'],
    [3_000_000, '3 mln'],
    [1_200_000_000, '1,2 mlrd'],
    [-2_500_000, '-2,5 mln'],
  ])('%s → %s', (value, expected) => {
    expect(formatMoneyShort(value)).toBe(expected);
  });
});

describe('parseMoney', () => {
  it('raqamlarni ajratadi', () => {
    expect(parseMoney("1 250 000 so'm")).toBe(1_250_000);
    expect(parseMoney('')).toBeNull();
    expect(parseMoney('abc')).toBeNull();
  });
});

describe('telefon', () => {
  it('maska', () => {
    expect(formatUzPhone('')).toBe('+998');
    expect(formatUzPhone('90')).toBe('+998 90');
    expect(formatUzPhone('+998 99')).toBe('+998 99');
    expect(formatUzPhone('998')).toBe('+998 99 8');
    expect(formatUzPhone('901234567')).toBe('+998 90 123 45 67');
    expect(formatUzPhone('+998 90 123-45-67')).toBe('+998 90 123 45 67');
    expect(formatUzPhone('9012345678999')).toBe('+998 90 123 45 67');
  });

  it('E.164', () => {
    expect(toE164UzPhone('+998 90 123 45 67')).toBe('+998901234567');
    expect(toE164UzPhone('90 123')).toBeNull();
  });
});

describe('holat xaritasi', () => {
  it('har bir holat uchun nom va rang bor', () => {
    for (const s of ORDER_STATUSES) {
      expect(ORDER_STATUS_META[s].label.length).toBeGreaterThan(0);
      expect(ORDER_STATUS_META[s].tone).toMatch(/^[a-z]+$/);
    }
    expect(new Set(ORDER_STATUSES.map((s) => ORDER_STATUS_META[s].tone)).size).toBe(12);
  });

  it("to'lov belgilari", () => {
    expect(Object.keys(PAYMENT_BADGE_META)).toEqual(['PAID', 'CASH', 'CREDIT']);
  });
});
