import { describe, expect, it } from 'vitest';
import { isLate, minutesUntilSlot, stockMovementInputSchema, warehouseTabOf } from './warehouse';

describe('warehouse', () => {
  it('minutesUntilSlot — Toshkent vaqti (UTC+5)', () => {
    // 2026-12-10 09:00 Toshkent = 04:00 UTC
    expect(minutesUntilSlot('2026-12-10', '09:00-13:00', new Date('2026-12-10T03:00:00Z'))).toBe(
      60,
    );
    expect(minutesUntilSlot('2026-12-10', '09:00-13:00', new Date('2026-12-10T05:00:00Z'))).toBe(
      -60,
    );
    expect(minutesUntilSlot('x', '09:00', new Date())).toBeNull();
  });

  it('isLate — faqat yig‘ilmagan buyurtmalar, oynaga < 60 daqiqa', () => {
    const now = new Date('2026-12-10T03:30:00Z'); // 08:30 Toshkent
    const o = { deliveryDate: '2026-12-10', deliverySlot: '09:00-13:00' };
    expect(isLate({ ...o, status: 'CONFIRMED' }, now)).toBe(true);
    expect(isLate({ ...o, status: 'READY' }, now)).toBe(false);
    expect(isLate({ ...o, deliveryDate: '2026-12-11', status: 'NEW' }, now)).toBe(false);
  });

  it('warehouseTabOf', () => {
    expect(warehouseTabOf('NEW')).toBe('pick');
    expect(warehouseTabOf('PICK_ISSUE')).toBe('pick');
    expect(warehouseTabOf('FAILED')).toBe('ready');
    expect(warehouseTabOf('ASSIGNED')).toBe('handed');
    expect(warehouseTabOf('DELIVERED')).toBeNull();
  });

  it('stockMovementInputSchema: kirim musbat, tuzatish sababi majburiy', () => {
    expect(
      stockMovementInputSchema.safeParse({ productId: 'p', type: 'IN', qty: 10 }).success,
    ).toBe(true);
    expect(
      stockMovementInputSchema.safeParse({ productId: 'p', type: 'IN', qty: -1 }).success,
    ).toBe(false);
    expect(stockMovementInputSchema.safeParse({ productId: 'p', type: 'IN', qty: 0 }).success).toBe(
      false,
    );
    expect(
      stockMovementInputSchema.safeParse({ productId: 'p', type: 'ADJUST', qty: -3 }).success,
    ).toBe(false);
    expect(
      stockMovementInputSchema.safeParse({
        productId: 'p',
        type: 'ADJUST',
        qty: -3,
        note: 'singan',
      }).success,
    ).toBe(true);
  });
});
