import { describe, expect, it } from 'vitest';
import { computeBonus, parseBonusRule } from './bonus';
import { computeDiscount, scaleDiscount, type DiscountRule } from './discount';

const rule: DiscountRule = {
  enabled: true,
  products: [{ productId: 'olma', pct: 5 }],
  tiers: [
    { minPacks: 50, pct: 3 },
    { minPacks: 100, pct: 5 },
  ],
};

describe('B76: chegirma', () => {
  it('mahsulot foizi + eng katta mos blok bosqichi (qolgan summaga)', () => {
    const r = computeDiscount(
      [
        { productId: 'olma', qtyPacks: 40, lineTotal: 1_920_000 },
        { productId: 'anor', qtyPacks: 20, lineTotal: 960_000 },
      ],
      rule,
    );
    expect(r.products).toEqual([{ productId: 'olma', pct: 5, amount: 96_000 }]);
    // 60 blok → 3%: (2 880 000 − 96 000) × 3% = 83 520
    expect(r.tier).toEqual({ minPacks: 50, pct: 3, amount: 83_520 });
    expect(r.total).toBe(179_520);
  });

  it('o‘chiq yoki mos kelmasa — 0', () => {
    expect(
      computeDiscount([{ productId: 'anor', qtyPacks: 10, lineTotal: 480_000 }], rule).total,
    ).toBe(0);
    expect(
      computeDiscount([{ productId: 'olma', qtyPacks: 10, lineTotal: 480_000 }], {
        ...rule,
        enabled: false,
      }).total,
    ).toBe(0);
  });

  it('qisman topshirishda mutanosib', () => {
    expect(scaleDiscount(100_000, 1_000_000, 500_000)).toBe(50_000);
    expect(scaleDiscount(0, 1_000_000, 500_000)).toBe(0);
  });
});

const ON = { enabled: true, everyPacks: 10, bonusPacks: 1 };
const OFF = { ...ON, enabled: false };

describe('B75: bonus', () => {
  it('har mahsulot o‘zidan: floor(qty/10)×1', () => {
    expect(
      computeBonus(
        [
          { productId: 'a', qtyPacks: 25 },
          { productId: 'b', qtyPacks: 9 },
        ],
        { product: ON, order: OFF },
      ),
    ).toEqual([{ productId: 'a', packs: 2 }]);
  });

  it('B81: barcha mahsulot birga — jami bloklar, tanlangan yoki eng ko‘p olingan', () => {
    const rule = { product: OFF, order: ON };
    const items = [
      { productId: 'a', qtyPacks: 4 },
      { productId: 'b', qtyPacks: 7 },
      { productId: 'c', qtyPacks: 9 },
    ];
    expect(computeBonus(items, rule)).toEqual([{ productId: 'c', packs: 2 }]);
    expect(computeBonus(items, rule, 'a')).toEqual([{ productId: 'a', packs: 2 }]);
    expect(computeBonus(items, rule, 'zz')).toEqual([{ productId: 'c', packs: 2 }]);
    expect(computeBonus(items.slice(0, 1), rule)).toEqual([]);
  });

  it('B89: agent tanlagan mahsulotdan — butun bonus bitta qatorda', () => {
    const items = [
      { productId: 'a', qtyPacks: 25 },
      { productId: 'b', qtyPacks: 12 },
    ];
    // Har mahsulot: 2 + 1 = 3 blok → hammasi "b" dan.
    expect(computeBonus(items, { product: ON, order: OFF }, 'b')).toEqual([
      { productId: 'b', packs: 3 },
    ]);
    // Tanlanmasa — har mahsulot o'zidan.
    expect(computeBonus(items, { product: ON, order: OFF })).toEqual([
      { productId: 'a', packs: 2 },
      { productId: 'b', packs: 1 },
    ]);
    // Savatda yo'q mahsulot tanlansa — e'tiborsiz; bonus bo'lmasa — bo'sh.
    expect(computeBonus(items, { product: ON, order: OFF }, 'zz')).toHaveLength(2);
    expect(
      computeBonus([{ productId: 'a', qtyPacks: 3 }], { product: ON, order: OFF }, 'a'),
    ).toEqual([]);
  });

  it('B84: ikkalasi yoqilsa — qo‘shilmaydi, kattasi; eski ko‘rinish o‘qiladi', () => {
    const items = [
      { productId: 'a', qtyPacks: 12 },
      { productId: 'b', qtyPacks: 8 },
    ];
    expect(computeBonus(items, { product: ON, order: ON })).toEqual([{ productId: 'a', packs: 2 }]);
    // 10 blok bitta mahsulot: ikkala qoida ham 1 — faqat 1 blok.
    expect(computeBonus([{ productId: 'a', qtyPacks: 10 }], { product: ON, order: ON })).toEqual([
      { productId: 'a', packs: 1 },
    ]);
    // Har mahsulot kattaroq: 25 + 25 → 2 + 2 = 4 blok; jami 50 / 20 → 2 blok — har mahsulot bo'yicha.
    expect(
      computeBonus(
        [
          { productId: 'a', qtyPacks: 25 },
          { productId: 'b', qtyPacks: 25 },
        ],
        { product: ON, order: { ...ON, everyPacks: 20 } },
      ),
    ).toEqual([
      { productId: 'a', packs: 2 },
      { productId: 'b', packs: 2 },
    ]);
    expect(computeBonus(items, { product: OFF, order: OFF })).toEqual([]);
    expect(parseBonusRule({ enabled: true, everyPacks: 5, bonusPacks: 2 })).toEqual({
      product: { enabled: true, everyPacks: 5, bonusPacks: 2 },
      order: { enabled: false, everyPacks: 5, bonusPacks: 2 },
    });
  });
});
