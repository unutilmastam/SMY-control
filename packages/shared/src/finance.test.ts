import { describe, expect, it } from 'vitest';
import {
  agingBucket,
  allocateFifo,
  buildReconciliationRows,
  cashTransferInputSchema,
  checkManualAllocation,
  debtOf,
  financeAccess,
  paymentInputSchema,
  paymentStatusOf,
} from './finance';
import { Role } from './roles';

describe('allocateFifo', () => {
  const open = [
    { orderId: 'A', due: 300 },
    { orderId: 'B', due: 500 },
    { orderId: 'C', due: 200 },
  ];
  it('eng eskisidan boshlab yopadi', () => {
    expect(allocateFifo(open, 600)).toEqual({
      allocations: [
        { orderId: 'A', amount: 300 },
        { orderId: 'B', amount: 300 },
      ],
      unallocated: 0,
    });
  });
  it('ortiqcha — avans', () => {
    const r = allocateFifo(open, 1200);
    expect(r.allocations.map((a) => a.amount)).toEqual([300, 500, 200]);
    expect(r.unallocated).toBe(200);
  });
  it('ochiq buyurtma yo‘q — hammasi avans', () => {
    expect(allocateFifo([], 100)).toEqual({ allocations: [], unallocated: 100 });
  });
  it('nol qoldiqli buyurtmani o‘tkazib yuboradi', () => {
    expect(allocateFifo([{ orderId: 'X', due: 0 }, ...open], 100).allocations).toEqual([
      { orderId: 'A', amount: 100 },
    ]);
  });
});

describe('checkManualAllocation', () => {
  const open = [
    { orderId: 'A', due: 300 },
    { orderId: 'B', due: 500 },
  ];
  it('to‘g‘ri taqsimlash', () => {
    expect(checkManualAllocation(open, [{ orderId: 'B', amount: 500 }], 600)).toBeNull();
  });
  it('xatolar', () => {
    expect(checkManualAllocation(open, [{ orderId: 'Z', amount: 1 }], 10)).toBe('UNKNOWN_ORDER');
    expect(checkManualAllocation(open, [{ orderId: 'A', amount: 301 }], 1000)).toBe('OVER_DUE');
    expect(
      checkManualAllocation(
        open,
        [
          { orderId: 'A', amount: 300 },
          { orderId: 'B', amount: 300 },
        ],
        500,
      ),
    ).toBe('OVER_AMOUNT');
    expect(
      checkManualAllocation(
        open,
        [
          { orderId: 'A', amount: 1 },
          { orderId: 'A', amount: 1 },
        ],
        5,
      ),
    ).toBe('DUPLICATE');
  });
});

describe('yordamchilar', () => {
  it('agingBucket chegaralari', () => {
    expect([0, 7, 8, 30, 31, 60, 61, 400].map(agingBucket)).toEqual([
      '0-7',
      '0-7',
      '8-30',
      '8-30',
      '31-60',
      '31-60',
      '60+',
      '60+',
    ]);
  });
  it('paymentStatusOf va debtOf', () => {
    expect(paymentStatusOf(100, 0)).toBe('UNPAID');
    expect(paymentStatusOf(100, 40)).toBe('PARTIAL');
    expect(paymentStatusOf(100, 100)).toBe('PAID');
    expect(debtOf(-500)).toBe(500);
    expect(debtOf(200)).toBe(0);
  });
  it('akt-sverka satrlari va yakuniy qoldiq', () => {
    const r = buildReconciliationRows(-1000, [
      { date: '2026-12-01', kind: 'ORDER', ref: 'B-1', amount: -500 },
      { date: '2026-12-02', kind: 'PAYMENT', ref: 'Naqd', amount: 1200 },
      { date: '2026-12-03', kind: 'REVERSAL', ref: 'Storno', amount: -200 },
    ]);
    expect(r.rows.map((x) => x.balance)).toEqual([-1500, -300, -500]);
    expect(r.totalDebit).toBe(700);
    expect(r.totalCredit).toBe(1200);
    expect(r.closing).toBe(-500);
  });
});

describe('ruxsatlar (docs/10)', () => {
  it('rollar jadvali', () => {
    expect(financeAccess(Role.ADMIN)).toMatchObject({ view: 'full', reverse: true, cash: true });
    expect(financeAccess(Role.ACCOUNTANT)).toMatchObject({
      view: 'full',
      expense: true,
      limit: true,
    });
    expect(financeAccess(Role.MANAGER)).toEqual({
      view: 'partial',
      receive: true,
      reverse: false,
      expense: false,
      cash: false,
      limit: false,
    });
    expect(financeAccess(Role.OWNER)).toMatchObject({ view: 'full', receive: false });
    expect(financeAccess(Role.AGENT).view).toBeNull();
    expect(financeAccess(Role.COURIER).receive).toBe(false);
  });
});

describe('sxemalar', () => {
  it('to‘lov: standart FIFO, musbat summa', () => {
    const p = paymentInputSchema.parse({ shopId: 'S', amount: 1000, method: 'CASH', accountId: 1 });
    expect(p.allocation).toEqual({ mode: 'FIFO' });
    expect(
      paymentInputSchema.safeParse({ shopId: 'S', amount: 0, method: 'CASH', accountId: 1 })
        .success,
    ).toBe(false);
    expect(
      paymentInputSchema.safeParse({ shopId: 'S', amount: 10, method: 'CREDIT', accountId: 1 })
        .success,
    ).toBe(false);
  });
  it('o‘tkazma bir kassaga emas', () => {
    expect(cashTransferInputSchema.safeParse({ fromId: 1, toId: 1, amount: 5 }).success).toBe(
      false,
    );
    expect(cashTransferInputSchema.safeParse({ fromId: 1, toId: 2, amount: 5 }).success).toBe(true);
  });
});
