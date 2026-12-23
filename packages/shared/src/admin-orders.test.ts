import { describe, expect, it } from 'vitest';
import {
  ACTIVE_ORDER_STATUSES,
  adminOrdersQuerySchema,
  kanbanColumnOf,
  stockEffect,
} from './admin-orders';
import { ORDER_STATUS_VALUES } from './enums';
import { FINAL_STATUSES } from './order-machine';

describe('stockEffect', () => {
  it('tasdiqlash / ombor qabul — band qilinadi', () => {
    expect(stockEffect('NEW', 'CONFIRMED')).toBe('reserve');
    expect(stockEffect('NEW', 'PICKING')).toBe('reserve');
  });
  it('band holatlar ichida — o‘zgarmaydi', () => {
    expect(stockEffect('CONFIRMED', 'PICKING')).toBeNull();
    expect(stockEffect('ON_THE_WAY', 'FAILED')).toBeNull();
    expect(stockEffect('FAILED', 'READY')).toBeNull();
  });
  it('bekor/rad — bo‘shatiladi; NEW dan bekor — ta’sirsiz', () => {
    expect(stockEffect('CONFIRMED', 'CANCELLED')).toBe('release');
    expect(stockEffect('PICK_ISSUE', 'CANCELLED')).toBe('release');
    expect(stockEffect('NEW', 'REJECTED')).toBeNull();
    expect(stockEffect('NEW', 'CANCELLED')).toBeNull();
  });
  it('yetkazildi — sarflanadi', () => {
    expect(stockEffect('ON_THE_WAY', 'DELIVERED')).toBe('consume');
    expect(stockEffect('NEW', 'DELIVERED')).toBe('consumeUnreserved');
  });
  it('majburiy qaytarish: CANCELLED → CONFIRMED — qayta band', () => {
    expect(stockEffect('CANCELLED', 'CONFIRMED')).toBe('reserve');
    expect(stockEffect('READY', 'NEW')).toBe('release');
  });
});

describe('Kanban', () => {
  it('har bir faol holat bitta ustunda, yakuniylar — hech birida', () => {
    for (const st of ORDER_STATUS_VALUES) {
      const col = kanbanColumnOf(st);
      if (FINAL_STATUSES.includes(st)) expect(col).toBeNull();
      else expect(col).not.toBeNull();
    }
    expect(ACTIVE_ORDER_STATUSES).toHaveLength(ORDER_STATUS_VALUES.length - FINAL_STATUSES.length);
  });
});

describe('adminOrdersQuerySchema', () => {
  it('status ro‘yxati vergul bilan', () => {
    const q = adminOrdersQuerySchema.parse({ status: 'NEW,PICK_ISSUE' });
    expect(q.status).toEqual(['NEW', 'PICK_ISSUE']);
    expect(q.view).toBe('active');
    expect(() => adminOrdersQuerySchema.parse({ status: 'NEW,XYZ' })).toThrow();
  });
});
