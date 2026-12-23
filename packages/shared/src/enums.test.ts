import { describe, expect, it } from 'vitest';
import { ORDER_STATUSES, ORDER_STATUS_VALUES, ROLES, ROLE_VALUES } from './index';

describe('enum kortejlari', () => {
  it('Role / OrderStatus obyektlari bilan bir xil', () => {
    expect([...ROLE_VALUES]).toEqual([...ROLES]);
    expect([...ORDER_STATUS_VALUES]).toEqual([...ORDER_STATUSES]);
  });
});
