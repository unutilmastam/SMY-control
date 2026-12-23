import { describe, expect, it } from 'vitest';
import { formatPlateNumber, isPlateComplete, normalizePlateRegion, parsePlate } from './plate';

describe('B49: avtomobil raqami', () => {
  it('jismoniy shaxs: harf, 3 raqam, 2 harf', () => {
    expect(formatPlateNumber('a123ea')).toBe('A 123 EA');
    expect(formatPlateNumber('A 12')).toBe('A 12');
    expect(formatPlateNumber('A1x23EAZZ')).toBe('A 123 EA');
  });
  it('yuridik shaxs: 3 raqam, 3 harf', () => {
    expect(formatPlateNumber('123abc')).toBe('123 ABC');
    expect(formatPlateNumber('12')).toBe('12');
  });
  it('hudud va to‘liqlik', () => {
    expect(normalizePlateRegion('0a1x5')).toBe('01');
    expect(isPlateComplete('01', 'A 123 EA')).toBe(true);
    expect(isPlateComplete('01', 'A 12')).toBe(false);
  });
  it('saqlangan qiymat; eski erkin matn — null', () => {
    expect(parsePlate('01 A 123 EA')).toEqual({ region: '01', number: 'A 123 EA' });
    expect(parsePlate('Damas · 01 A 123 BC')).toBeNull();
    expect(parsePlate(null)).toBeNull();
  });
});
