import { describe, expect, it } from 'vitest';
import {
  creditAvailable,
  deliveryDays,
  firstDeliveryDay,
  formatOrderNumber,
  isDeliveryDayAllowed,
  isoWeekday,
  isPastCutoff,
  orderCreateSchema,
  orderNumberSchema,
  orderTotals,
  parseIsoDay,
  receiptCodeSchema,
  toIsoDay,
} from './orders';

const CFG = { orderCutoffTime: '17:00', workingDays: [1, 2, 3, 4, 5, 6] };
/** Toshkent vaqti bo'yicha Date (UTC+5). */
const tk = (iso: string) => new Date(`${iso}+05:00`);

describe('sana yordamchilari', () => {
  it('toIsoDay / parseIsoDay', () => {
    expect(toIsoDay({ y: 2026, m: 12, d: 9 })).toBe('2026-12-09');
    expect(parseIsoDay('2026-02-30')).toBeNull();
    expect(parseIsoDay('2026-12-09')).toEqual({ y: 2026, m: 12, d: 9 });
  });

  it('isoWeekday: 2026-12-13 — yakshanba (7), 2026-12-14 — dushanba (1)', () => {
    expect(isoWeekday({ y: 2026, m: 12, d: 13 })).toBe(7);
    expect(isoWeekday({ y: 2026, m: 12, d: 14 })).toBe(1);
  });

  it('qabul vaqti Toshkent bo‘yicha', () => {
    expect(isPastCutoff(tk('2026-12-09T16:59:00'), '17:00')).toBe(false);
    expect(isPastCutoff(tk('2026-12-09T17:00:00'), '17:00')).toBe(true);
  });
});

describe('deliveryDays', () => {
  it('ertalab: bugun mavjud, yakshanba — dam olish', () => {
    const days = deliveryDays(tk('2026-12-12T09:00:00'), CFG, 3); // shanba
    expect(days.map((d) => [d.date, d.available, d.reason])).toEqual([
      ['2026-12-12', true, null],
      ['2026-12-13', false, 'dayOff'],
      ['2026-12-14', true, null],
    ]);
  });

  it('kechqurun: bugun o‘chiq (cutoff), birinchi kun — ertaga', () => {
    const now = tk('2026-12-09T18:30:00');
    expect(deliveryDays(now, CFG, 1)[0]).toMatchObject({ available: false, reason: 'cutoff' });
    expect(firstDeliveryDay(now, CFG)).toBe('2026-12-10');
  });

  it('server: o‘tgan sana va 14 kundan uzoq — rad', () => {
    const now = tk('2026-12-09T10:00:00');
    expect(isDeliveryDayAllowed('2026-12-08', now, CFG)).toBe(false);
    expect(isDeliveryDayAllowed('2026-12-09', now, CFG)).toBe(true);
    expect(isDeliveryDayAllowed('2026-12-13', now, CFG)).toBe(false);
    expect(isDeliveryDayAllowed('2026-12-24', now, CFG)).toBe(false);
  });

  it('offline: kecha 16:00 da olingan "bugun" — ertasiga yuborilsa o‘tgan sana', () => {
    const taken = tk('2026-12-09T16:00:00');
    const sent = tk('2026-12-10T08:00:00');
    expect(isDeliveryDayAllowed('2026-12-09', sent, CFG, taken)).toBe(false);
    expect(isDeliveryDayAllowed('2026-12-10', sent, CFG, taken)).toBe(true);
  });
});

describe('raqam va kod', () => {
  it('BRF-YYMMDD-NNNN', () => {
    const n = formatOrderNumber({ y: 2026, m: 12, d: 8 }, 42);
    expect(n).toBe('BRF-261208-0042');
    expect(orderNumberSchema.safeParse(n).success).toBe(true);
    expect(formatOrderNumber({ y: 2026, m: 1, d: 2 }, 12345)).toBe('BRF-260102-12345');
  });

  it('chek kodi — 10 belgi base32', () => {
    expect(receiptCodeSchema.safeParse('7K2M9QXPZA').success).toBe(true);
    expect(receiptCodeSchema.safeParse('7K2M9QXPZI').success).toBe(false);
  });
});

describe('orderCreateSchema', () => {
  const base = {
    clientId: '01JF0000000000000000000000',
    items: [{ productId: 'p1', qtyPacks: 2 }],
    deliveryDate: '2026-12-10',
    deliverySlot: '09:00-12:00',
    paymentMethod: 'CASH' as const,
  };

  it('shopId yoki shopClientId — bittasi majburiy', () => {
    expect(orderCreateSchema.safeParse({ ...base, shopId: 's1' }).success).toBe(true);
    expect(
      orderCreateSchema.safeParse({ ...base, shopClientId: '01JF0000000000000000000001' }).success,
    ).toBe(true);
    expect(orderCreateSchema.safeParse(base).success).toBe(false);
    expect(
      orderCreateSchema.safeParse({
        ...base,
        shopId: 's1',
        shopClientId: '01JF0000000000000000000001',
      }).success,
    ).toBe(false);
  });

  it('takrorlangan mahsulot, 0 blok, ONLINE to‘lov — rad', () => {
    const dup = { ...base, shopId: 's1', items: [...base.items, ...base.items] };
    expect(orderCreateSchema.safeParse(dup).success).toBe(false);
    expect(
      orderCreateSchema.safeParse({
        ...base,
        shopId: 's1',
        items: [{ productId: 'p', qtyPacks: 0 }],
      }).success,
    ).toBe(false);
    expect(
      orderCreateSchema.safeParse({ ...base, shopId: 's1', paymentMethod: 'ONLINE' }).success,
    ).toBe(false);
  });

  it('GPS — ikkalasi birga', () => {
    expect(orderCreateSchema.safeParse({ ...base, shopId: 's1', createdLat: 38.2 }).success).toBe(
      false,
    );
    expect(
      orderCreateSchema.safeParse({ ...base, shopId: 's1', createdLat: 38.2, createdLng: 67.9 })
        .success,
    ).toBe(true);
  });

  it('bo‘sh izoh → null', () => {
    const r = orderCreateSchema.parse({ ...base, shopId: 's1', comment: '  ' });
    expect(r.comment).toBeNull();
  });
});

describe('hisob-kitob', () => {
  it('orderTotals', () => {
    expect(
      orderTotals([
        { qtyPacks: 6, packSize: 12, unitPrice: 52_000 },
        { qtyPacks: 4, packSize: 12, unitPrice: 48_000 },
      ]),
    ).toEqual({ packs: 10, pieces: 120, total: 504_000 });
  });

  it('creditAvailable — manfiy bo‘lmaydi', () => {
    expect(creditAvailable(5_000_000, 2_300_000)).toBe(2_700_000);
    expect(creditAvailable(5_000_000, 2_300_000, 1_000_000)).toBe(1_700_000);
    expect(creditAvailable(1_000_000, 2_000_000)).toBe(0);
  });
});
