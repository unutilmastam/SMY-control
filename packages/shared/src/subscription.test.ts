import { describe, expect, it } from 'vitest';
import {
  addMonths,
  calendarDaysBetween,
  extendPaidUntil,
  extendSubscriptionSchema,
  extensionPeriodFrom,
  getSubscriptionState,
  isLicenseExemptPath,
  tashkentDate,
  tashkentEndOfDay,
  updateSubscriptionSchema,
  type SubscriptionInput,
} from './subscription';

/** Toshkent vaqti: '2027-02-08 10:00' → UTC instant. */
const tk = (s: string) => new Date(`${s.replace(' ', 'T')}:00+05:00`);
/** paid_until — Toshkent bo'yicha shu sananing 23:59:59. */
const paid = (ymd: string): SubscriptionInput => {
  const [y, m, d] = ymd.split('-').map(Number) as [number, number, number];
  return { paidUntil: tashkentEndOfDay({ y, m, d }), graceDays: 3, manualLock: false };
};

describe('Toshkent vaqti', () => {
  it('UTC 19:30 — Toshkentda ertasi kun 00:30', () => {
    expect(tashkentDate(new Date('2027-02-07T19:30:00Z'))).toEqual({ y: 2027, m: 2, d: 8 });
    expect(tashkentDate(new Date('2027-02-07T18:59:59Z'))).toEqual({ y: 2027, m: 2, d: 7 });
  });

  it('kun oxiri: 23:59:59 +05:00', () => {
    expect(tashkentEndOfDay({ y: 2027, m: 2, d: 8 }).toISOString()).toBe(
      '2027-02-08T18:59:59.000Z',
    );
  });

  it('kalendar kunlar soni — soatga emas, sanaga qarab', () => {
    expect(calendarDaysBetween(tk('2027-02-07 23:59'), tk('2027-02-08 00:01'))).toBe(1);
    expect(calendarDaysBetween(tk('2027-02-08 00:01'), tk('2027-02-08 23:59'))).toBe(0);
  });

  it('oy qo‘shish: oy oxiri, kabisa yili, yil o‘tishi', () => {
    expect(addMonths({ y: 2027, m: 1, d: 31 }, 1)).toEqual({ y: 2027, m: 2, d: 28 });
    expect(addMonths({ y: 2028, m: 1, d: 31 }, 1)).toEqual({ y: 2028, m: 2, d: 29 });
    expect(addMonths({ y: 2027, m: 11, d: 15 }, 3)).toEqual({ y: 2028, m: 2, d: 15 });
    expect(addMonths({ y: 2027, m: 3, d: 31 }, 12)).toEqual({ y: 2028, m: 3, d: 31 });
  });
});

describe('getSubscriptionState', () => {
  const sub = paid('2027-02-08');

  it.each([
    ['2027-01-01 12:00', 'ACTIVE', 38],
    ['2027-01-31 23:59', 'ACTIVE', 8],
    ['2027-02-01 00:00', 'EXPIRING', 7],
    ['2027-02-07 09:00', 'EXPIRING', 1],
    ['2027-02-08 23:59', 'EXPIRING', 0],
  ] as const)('%s → %s (%i kun)', (now, state, daysLeft) => {
    const s = getSubscriptionState(tk(now), sub);
    expect(s.state).toBe(state);
    expect(s.daysLeft).toBe(daysLeft);
    expect(s.graceDaysLeft).toBeNull();
  });

  it('chegara: 23:59:59 — hali to‘langan, 1 soniyadan keyin GRACE', () => {
    expect(getSubscriptionState(sub.paidUntil, sub).state).toBe('EXPIRING');
    const after = new Date(sub.paidUntil.getTime() + 1000);
    const s = getSubscriptionState(after, sub);
    expect(s.state).toBe('GRACE');
    expect(s.graceDaysLeft).toBe(2);
  });

  it.each([
    ['2027-02-09 00:00', 'GRACE', 2],
    ['2027-02-10 12:00', 'GRACE', 1],
    ['2027-02-11 23:59', 'GRACE', 0],
  ] as const)('imtiyozli kunlar: %s → %s (to‘xtashga %i kun)', (now, state, left) => {
    const s = getSubscriptionState(tk(now), sub);
    expect(s.state).toBe(state);
    expect(s.graceDaysLeft).toBe(left);
    expect(s.graceEndsAt.toISOString()).toBe('2027-02-11T18:59:59.000Z');
  });

  it('imtiyozli kunlar tugadi → SUSPENDED (GRACE_OVER)', () => {
    const s = getSubscriptionState(tk('2027-02-12 00:00'), sub);
    expect(s).toMatchObject({ state: 'SUSPENDED', reason: 'GRACE_OVER', daysLeft: -4 });
  });

  it('grace_days = 0 — muddat tugashi bilan to‘xtaydi', () => {
    const s0 = { ...sub, graceDays: 0 };
    expect(getSubscriptionState(sub.paidUntil, s0).state).toBe('EXPIRING');
    expect(getSubscriptionState(tk('2027-02-09 00:00'), s0).state).toBe('SUSPENDED');
  });

  it('manual_lock — muddat bo‘lsa ham SUSPENDED', () => {
    const s = getSubscriptionState(tk('2027-01-01 12:00'), { ...sub, manualLock: true });
    expect(s).toMatchObject({ state: 'SUSPENDED', reason: 'MANUAL_LOCK' });
  });

  it('imzo buzilgan — SUSPENDED (TAMPER), lockdan ham ustun', () => {
    const s = getSubscriptionState(tk('2027-01-01 12:00'), {
      ...sub,
      manualLock: true,
      signatureValid: false,
    });
    expect(s).toMatchObject({ state: 'SUSPENDED', reason: 'TAMPER' });
  });
});

describe('uzaytirish', () => {
  it('muddat o‘tmagan — paid_until dan + N oy', () => {
    const { paidUntil } = paid('2027-02-08');
    const now = tk('2027-02-05 10:00');
    expect(extendPaidUntil(now, paidUntil, 1).toISOString()).toBe('2027-03-08T18:59:59.000Z');
    expect(extensionPeriodFrom(now, paidUntil)).toEqual({ y: 2027, m: 2, d: 9 });
  });

  it('muddat o‘tgan (GRACE/SUSPENDED) — bugundan + N oy', () => {
    const { paidUntil } = paid('2027-02-08');
    const now = tk('2027-02-20 10:00');
    expect(extendPaidUntil(now, paidUntil, 3).toISOString()).toBe('2027-05-20T18:59:59.000Z');
    expect(extensionPeriodFrom(now, paidUntil)).toEqual({ y: 2027, m: 2, d: 20 });
  });

  it('muddat tugaydigan kuning o‘zida — hali o‘tmagan hisoblanadi', () => {
    const { paidUntil } = paid('2027-02-08');
    expect(extendPaidUntil(tk('2027-02-08 15:00'), paidUntil, 12).toISOString()).toBe(
      '2028-02-08T18:59:59.000Z',
    );
  });

  it('kiritish sxemasi: 1–24 oy, butun summa, sana YYYY-MM-DD', () => {
    const ok = { months: 3, amount: 1_500_000, method: 'CASH', paidAt: '2027-02-08' };
    expect(extendSubscriptionSchema.safeParse(ok).success).toBe(true);
    expect(extendSubscriptionSchema.safeParse({ ...ok, months: 0 }).success).toBe(false);
    expect(extendSubscriptionSchema.safeParse({ ...ok, months: 25 }).success).toBe(false);
    expect(extendSubscriptionSchema.safeParse({ ...ok, amount: 1.5 }).success).toBe(false);
    expect(extendSubscriptionSchema.safeParse({ ...ok, paidAt: '08.02.2027' }).success).toBe(false);
    expect(updateSubscriptionSchema.safeParse({}).success).toBe(false);
    expect(updateSubscriptionSchema.safeParse({ graceDays: 31 }).success).toBe(false);
  });
});

describe('to‘xtatilganda ochiq yo‘llar (docs/09 §3)', () => {
  it.each([
    ['/health', true],
    ['/auth/login', true],
    ['/auth/refresh', true],
    ['/license/status', true],
    ['/license/status?x=1', true],
    ['/vendor/subscription', true],
    ['/license/payments', false],
    ['/products', false],
    ['/healthz', false],
    ['/vendors', false],
    ['/telegram/webhook', true],
    ['/cron/tick', true],
    ['/telegram/other', false],
    ['/admin/telegram', false],
  ] as const)('%s → %s', (path, open) => {
    expect(isLicenseExemptPath(path)).toBe(open);
  });
});
