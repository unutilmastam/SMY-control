import { describe, expect, it } from 'vitest';
import {
  availabilityOf,
  formatAmount,
  fromBaseAmount,
  guessFlavor,
  isJuiceFlavor,
  priceListItemsUpdateSchema,
  productInputSchema,
  productPatchSchema,
  slugify,
  toBaseAmount,
  unitPrice,
} from './catalog';

describe('availabilityOf', () => {
  it('OUT / LOW / IN_STOCK', () => {
    expect(availabilityOf(0, 10)).toBe('OUT');
    expect(availabilityOf(-3, 10)).toBe('OUT');
    expect(availabilityOf(10, 10)).toBe('LOW');
    expect(availabilityOf(1, 0)).toBe('IN_STOCK');
    expect(availabilityOf(11, 10)).toBe('IN_STOCK');
  });
});

describe('unitPrice', () => {
  it('blok narxi / dona, butun so‘m', () => {
    expect(unitPrice(156_000, 12)).toBe(13_000);
    expect(unitPrice(100_000, 3)).toBe(33_333);
    expect(unitPrice(100, 0)).toBe(0);
  });
});

describe('isJuiceFlavor', () => {
  it('faqat ma’lum ta’mlar', () => {
    expect(isJuiceFlavor('granat')).toBe(true);
    expect(isJuiceFlavor('banan')).toBe(false);
  });
});

describe('productInputSchema', () => {
  const valid = {
    slug: 'Anor-1L',
    categorySlug: 'premium',
    nameUz: 'Anor sharbati',
    nameUzCyrl: 'Анор шарбати',
    nameRu: 'Гранатовый сок',
    flavor: 'granat',
    volumeMl: 1000,
    measureUnit: 'ml',
    packSize: 12,
    packWeightG: null,
    shelfLifeDays: 365,
    sku: '  ',
    barcode: '',
    imageKey: 'products/01ABC.webp',
    isActive: true,
    sort: 1,
    minLevel: 10,
    location: 'A-01',
  };
  it('slug kichik harfga, bo‘sh matn → null', () => {
    const p = productInputSchema.parse(valid);
    expect(p.slug).toBe('anor-1l');
    expect(p.sku).toBeNull();
    expect(p.barcode).toBeNull();
  });
  it('noto‘g‘ri slug, ta’m, rasm kaliti, kasr hajm — rad', () => {
    for (const bad of [
      { slug: 'anor sharbati' },
      { flavor: 'banan' },
      { imageKey: '../etc/passwd' },
      { imageKey: 'products/a.gif' },
      { volumeMl: 1000.5 },
      { packSize: 0 },
    ]) {
      expect(productInputSchema.safeParse({ ...valid, ...bad }).success).toBe(false);
    }
  });
});

describe('priceListItemsUpdateSchema', () => {
  it('butun musbat narx yoki null; takror mahsulot — rad', () => {
    expect(
      priceListItemsUpdateSchema.safeParse({
        items: [
          { productId: 'a', packPrice: 150_000 },
          { productId: 'b', packPrice: null },
        ],
      }).success,
    ).toBe(true);
    expect(
      priceListItemsUpdateSchema.safeParse({ items: [{ productId: 'a', packPrice: 1.5 }] }).success,
    ).toBe(false);
    expect(
      priceListItemsUpdateSchema.safeParse({ items: [{ productId: 'a', packPrice: 0 }] }).success,
    ).toBe(false);
    expect(
      priceListItemsUpdateSchema.safeParse({
        items: [
          { productId: 'a', packPrice: 1 },
          { productId: 'a', packPrice: 2 },
        ],
      }).success,
    ).toBe(false);
  });
});

describe('B30: sodda mahsulot', () => {
  it('toBaseAmount / fromBaseAmount — ml, L, g, kg', () => {
    expect(toBaseAmount('1,5', 'l')).toEqual({ amount: 1500, measureUnit: 'ml' });
    expect(toBaseAmount('350', 'ml')).toEqual({ amount: 350, measureUnit: 'ml' });
    expect(toBaseAmount('0.25', 'kg')).toEqual({ amount: 250, measureUnit: 'g' });
    expect(toBaseAmount('', 'g')).toBeNull();
    expect(toBaseAmount('-1', 'g')).toBeNull();
    expect(fromBaseAmount(1500, 'ml')).toEqual({ value: '1,5', unit: 'l' });
    expect(fromBaseAmount(250, 'g')).toEqual({ value: '250', unit: 'g' });
    expect(fromBaseAmount(2000, 'g')).toEqual({ value: '2', unit: 'kg' });
    expect(formatAmount(1000)).toBe('1 L');
    expect(formatAmount(500, 'g')).toBe('500 g');
  });
  it('guessFlavor va slugify', () => {
    expect(guessFlavor('Anor sharbati')).toBe('granat');
    expect(guessFlavor('Mango')).toBe('multifrukt');
    expect(slugify("Qulupnay-o'rik 1 L")).toBe('qulupnay-orik-1-l');
  });
  it('minimal kirish: nom, rasm, miqdor, blokdagi dona — qolgani standart', () => {
    const p = productInputSchema.parse({
      nameUz: 'Anor sharbati',
      volumeMl: 1000,
      packSize: 12,
      imageKey: 'products/01ABC.webp',
      slug: '',
      categorySlug: '',
      flavor: '',
      nameRu: ' ',
    });
    expect(p.slug).toBeUndefined();
    expect(p.flavor).toBeUndefined();
    expect(p.nameRu).toBeUndefined();
    expect(p.measureUnit).toBe('ml');
    expect(p.isActive).toBe(true);
    expect(p.minLevel).toBe(0);
    expect(p.sku).toBeNull();
  });
  it('PATCH standart qiymat qo‘ymaydi', () => {
    expect(productPatchSchema.parse({ nameUz: 'Olma' })).toEqual({ nameUz: 'Olma' });
  });
});
