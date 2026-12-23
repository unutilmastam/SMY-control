import { describe, expect, it } from 'vitest';
import {
  allowedTransitions,
  assertTransition,
  cashToCollect,
  estimateWeightKg,
  isCourierLate,
  minutesUntilSlotEnd,
  orderTransitionSchema,
  transitionSteps,
} from './index';

describe('kuryer — qabul = yo‘lga chiqish (sozlama)', () => {
  const on = { acceptIsDeparture: true };
  it('ASSIGNED dan to‘g‘ridan-to‘g‘ri ON_THE_WAY (faqat yoqilganda)', () => {
    expect(allowedTransitions('ASSIGNED', 'COURIER', on)).toContain('ON_THE_WAY');
    expect(allowedTransitions('ASSIGNED', 'COURIER', on)).not.toContain('ACCEPTED');
    expect(allowedTransitions('ASSIGNED', 'COURIER')).toContain('ACCEPTED');
    expect(allowedTransitions('ASSIGNED', 'COURIER')).not.toContain('ON_THE_WAY');
    expect(() => {
      assertTransition('ASSIGNED', 'ON_THE_WAY', 'COURIER', on);
    }).not.toThrow();
    expect(() => {
      assertTransition('ASSIGNED', 'ON_THE_WAY', 'COURIER');
    }).toThrow();
    expect(() => {
      assertTransition('ASSIGNED', 'ON_THE_WAY', 'AGENT', on);
    }).toThrow();
  });

  it('o‘tish qadamlari: ACCEPTED avtomatik yoziladi', () => {
    expect(transitionSteps('ASSIGNED', 'ON_THE_WAY')).toEqual([
      { from: 'ASSIGNED', to: 'ACCEPTED', auto: true },
      { from: 'ACCEPTED', to: 'ON_THE_WAY', auto: false },
    ]);
  });
});

describe('kuryer — hisob-kitob', () => {
  it('naqd faqat CASH, to‘langan qismi ayiriladi', () => {
    expect(cashToCollect({ paymentMethod: 'CASH', total: 900_000, paidAmount: 100_000 })).toBe(
      800_000,
    );
    expect(cashToCollect({ paymentMethod: 'CREDIT', total: 900_000, paidAmount: 0 })).toBe(0);
    expect(cashToCollect({ paymentMethod: 'CASH', total: 1, paidAmount: 5 })).toBe(0);
  });

  it('og‘irlik: litr + 8%', () => {
    expect(estimateWeightKg([{ volumeMl: 500, pieces: 24 }])).toBe(13);
    expect(estimateWeightKg([])).toBe(0);
  });

  it('kechikish: oyna tugagach (Toshkent vaqti)', () => {
    const now = new Date('2026-12-09T08:30:00Z'); // 13:30 Toshkent
    expect(minutesUntilSlotEnd('2026-12-09', '09:00-13:00', now)).toBe(-30);
    expect(
      isCourierLate(
        { status: 'ON_THE_WAY', deliveryDate: '2026-12-09', deliverySlot: '09:00-13:00' },
        now,
      ),
    ).toBe(true);
    expect(
      isCourierLate(
        { status: 'DELIVERED', deliveryDate: '2026-12-09', deliverySlot: '09:00-13:00' },
        now,
      ),
    ).toBe(false);
    expect(
      isCourierLate(
        { status: 'ASSIGNED', deliveryDate: '2026-12-09', deliverySlot: '13:00-18:00' },
        now,
      ),
    ).toBe(false);
    expect(minutesUntilSlotEnd('bugun', '09:00-13:00', now)).toBeNull();
  });

  it('o‘tish ma’lumoti: sabab va geo tekshiriladi', () => {
    expect(orderTransitionSchema.safeParse({ to: 'FAILED', failReason: 'CLOSED' }).success).toBe(
      true,
    );
    expect(orderTransitionSchema.safeParse({ to: 'FAILED', failReason: 'nope' }).success).toBe(
      false,
    );
    expect(
      orderTransitionSchema.safeParse({ to: 'DELIVERED', geo: { lat: 200, lng: 69 } }).success,
    ).toBe(false);
    expect(orderTransitionSchema.safeParse({ to: 'DELIVERED', cashCollected: -5 }).success).toBe(
      false,
    );
  });
});
