import { describe, expect, it } from 'vitest';
import { bucketLabel, revenueBuckets } from './revenue';

const pay = (amount: number, paidAt: string) => ({
  id: paidAt,
  amount,
  months: 1,
  method: 'CASH' as const,
  paidAt,
  periodFrom: '2026-12-01',
  periodTo: '2027-01-01',
  note: null,
  createdAt: paidAt,
});

describe('revenueBuckets (B108)', () => {
  const now = Date.parse('2026-12-23T10:00:00.000Z');
  const items = [
    pay(1_000_000, '2026-12-23T05:00:00.000Z'),
    pay(2_000_000, '2026-12-18T05:00:00.000Z'),
    pay(500_000, '2026-10-01T05:00:00.000Z'),
    pay(9_000_000, '2025-06-01T05:00:00.000Z'),
  ];

  it('7 kun — kunlik, o‘sib boruvchi jami, oxirgisi davr jami', () => {
    const b = revenueBuckets(items, 'd7', now);
    expect(b).toHaveLength(7);
    expect(b.map((x) => x.sum)).toEqual([
      0, 2_000_000, 2_000_000, 2_000_000, 2_000_000, 2_000_000, 3_000_000,
    ]);
    const last = b[6];
    if (!last) throw new Error('bo‘lak yo‘q');
    expect(bucketLabel(last, 'd7')).toBe('23.12');
  });

  it('Toshkent kuni chegarasi: 23.12 00:30 (UTC 22.12 19:30) — 23-kunga', () => {
    const b = revenueBuckets([pay(100, '2026-12-22T19:30:00.000Z')], 'd7', now);
    expect(b.at(-1)?.sum).toBe(100);
    expect(b.at(-2)?.sum).toBe(0);
  });

  it('90 kun — haftalik, yil — 12 oy', () => {
    expect(revenueBuckets(items, 'd90', now).at(-1)?.sum).toBe(3_500_000);
    const y = revenueBuckets(items, 'year', now);
    expect(y).toHaveLength(12);
    expect(y.at(-1)?.sum).toBe(3_500_000);
    const dec = y.at(-1);
    if (!dec) throw new Error('bo‘lak yo‘q');
    expect(bucketLabel(dec, 'year')).toBe('12.26');
  });
});
