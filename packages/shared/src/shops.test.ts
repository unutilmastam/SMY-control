import { describe, expect, it } from 'vitest';
import {
  distanceMeters,
  formatDistance,
  latLngParamSchema,
  newClientId,
  normalizeShopName,
  shopCreateSchema,
  shopListQuerySchema,
  similarShopNames,
  ulidSchema,
} from './shops';

describe('masofa', () => {
  it('Denov markazi → 100 m sharqqa ≈ 100 m', () => {
    const a = { lat: 38.2672, lng: 67.8987 };
    const b = {
      lat: 38.2672,
      lng: 67.8987 + 100 / (111_320 * Math.cos((38.2672 * Math.PI) / 180)),
    };
    expect(Math.round(distanceMeters(a, b))).toBeGreaterThanOrEqual(99);
    expect(Math.round(distanceMeters(a, b))).toBeLessThanOrEqual(101);
  });

  it.each([
    [0, '0 m'],
    [118, '120 m'],
    [999, '1000 m'],
    [1240, '1,2 km'],
    [15_600, '16 km'],
  ])('%d → %s', (m, s) => {
    expect(formatDistance(m)).toBe(s);
  });
});

describe('magazin nomi o`xshashligi', () => {
  it.each([
    ['Mehrob market', 'Mehrob', true],
    ['"Mehrob" magazini', 'Mehrob market', true],
    ['Mehrob', 'Mexrob', true],
    ['Магазин Мехроб', 'Мехроб маркет', true],
    ['Mehrob', 'Baraka', false],
    ['Oila', 'Ozod', false],
  ])('%s ~ %s = %s', (a, b, r) => {
    expect(similarShopNames(a, b)).toBe(r);
  });

  it('normalizeShopName', () => {
    expect(normalizeShopName('«Mehrob» Mini-Market')).toBe('mehrob');
  });
});

describe('sxemalar', () => {
  it('near "lat,lng"', () => {
    expect(latLngParamSchema.parse('38.27,67.89')).toEqual({ lat: 38.27, lng: 67.89 });
    expect(latLngParamSchema.safeParse('abc').success).toBe(false);
    expect(latLngParamSchema.safeParse('95,67').success).toBe(false);
  });

  it('ro`yxat filtrlari', () => {
    const q = shopListQuerySchema.parse({ mine: '1', debt: 'false', near: '38.2,67.8' });
    expect(q).toMatchObject({ mine: true, debt: false, near: { lat: 38.2, lng: 67.8 }, page: 1 });
  });

  it('yangi magazin: telefon E.164, bo`sh mo`ljal → null', () => {
    const s = shopCreateSchema.parse({
      name: 'Mehrob market',
      ownerFullName: 'Alisher Karimov',
      ownerPhone: '90 123 45 67',
      addressText: "Denov, Amir Temur ko'chasi, 11-uy",
      landmark: '',
      lat: 38.2672,
      lng: 67.8987,
      geoPrecision: 'exact',
    });
    expect(s.ownerPhone).toBe('+998901234567');
    expect(s.landmark).toBeNull();
  });

  it('telefon noto`g`ri — xato', () => {
    const r = shopCreateSchema.safeParse({
      name: 'X market',
      ownerFullName: 'Ali Valiyev',
      ownerPhone: '123',
      addressText: 'Denov',
      lat: 38,
      lng: 67,
      geoPrecision: 'manual',
    });
    expect(r.success).toBe(false);
  });
});

describe('newClientId', () => {
  it('ULID formatida, vaqt bo‘yicha tartiblanadi', () => {
    const a = newClientId(1_700_000_000_000);
    const b = newClientId(1_700_000_000_001);
    expect(ulidSchema.safeParse(a).success).toBe(true);
    expect(a.slice(0, 10) < b.slice(0, 10)).toBe(true);
    expect(newClientId()).not.toBe(newClientId());
  });
});
