import { describe, expect, it } from 'vitest';
import { formatQty, formatUnits, lineTotalOf, splitUnits, totalUnits } from './qty';

describe('qty: blok + dona', () => {
  it('jami dona va ajratish', () => {
    expect(totalUnits(2, 6, 12)).toBe(30);
    expect(splitUnits(30, 12)).toEqual({ packs: 2, loose: 6 });
    expect(splitUnits(24, 12)).toEqual({ packs: 2, loose: 0 });
    expect(splitUnits(5, 12)).toEqual({ packs: 0, loose: 5 });
    expect(splitUnits(7, 1)).toEqual({ packs: 7, loose: 0 });
  });
  it('summa: blok narxi + dona narxi', () => {
    // 180 000 / 12 = 15 000 so'm dona
    expect(lineTotalOf(2, 6, 180_000, 12)).toBe(450_000);
    expect(lineTotalOf(0, 5, 180_000, 12)).toBe(75_000);
    // yaxlitlash: 100 000 / 12 = 8 333
    expect(lineTotalOf(1, 1, 100_000, 12)).toBe(108_333);
  });
  it('format', () => {
    expect(formatQty(2, 6)).toBe('2 blok + 6 dona');
    expect(formatQty(3, 0)).toBe('3 blok');
    expect(formatQty(0, 5)).toBe('5 dona');
    expect(formatUnits(30, 12)).toBe('2 blok + 6 dona');
    expect(formatUnits(-12, 12)).toBe('−1 blok');
  });
});
