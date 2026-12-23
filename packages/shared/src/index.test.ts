import { describe, expect, it } from 'vitest';
import { API_PREFIX, ORDER_STATUSES, OrderStatus, ROLES, Role } from './index';

describe('Role', () => {
  it('docs/00 §3 dagi 8 ta rolni o‘z ichiga oladi (v2)', () => {
    expect(ROLES).toEqual([
      'AGENT',
      'ADMIN',
      'MANAGER',
      'ACCOUNTANT',
      'OWNER',
      'WAREHOUSE',
      'COURIER',
      'VENDOR',
    ]);
  });

  it('kalit va qiymat bir xil', () => {
    for (const [key, value] of Object.entries(Role)) expect(key).toBe(value);
  });
});

describe('OrderStatus', () => {
  it('docs/02 §2 dagi 12 ta holatni o‘z ichiga oladi', () => {
    expect(ORDER_STATUSES).toHaveLength(12);
    expect(new Set(ORDER_STATUSES).size).toBe(12);
    expect(ORDER_STATUSES[0]).toBe(OrderStatus.NEW);
  });

  it('kalit va qiymat bir xil', () => {
    for (const [key, value] of Object.entries(OrderStatus)) expect(key).toBe(value);
  });
});

describe('API_PREFIX', () => {
  it('/api/v1', () => {
    expect(API_PREFIX).toBe('/api/v1');
  });
});
