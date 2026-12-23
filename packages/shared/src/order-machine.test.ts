import { describe, expect, it } from 'vitest';
import {
  FINAL_STATUSES,
  ORDER_STATUSES,
  OrderStatus,
  ROLES,
  TRANSITIONS,
  TransitionError,
  allowedTransitions,
  assertTransition,
  canTransition,
  nextStatuses,
  requiresReason,
  transitionSteps,
  type MachineOptions,
  type Role,
} from './index';

/**
 * Kutilgan ruxsatlar — docs/00 §5 dan qo'lda ko'chirilgan, TRANSITIONS jadvalidan MUSTAQIL.
 * Format: "FROM>TO:ROLE". Ro'yxatda yo'q har qanday (from, to, role) — taqiqlangan.
 */
const EXPECTED_ALLOWED = new Set([
  'NEW>CONFIRMED:ADMIN',
  'NEW>CONFIRMED:MANAGER',
  'NEW>CONFIRMED:WAREHOUSE',
  'NEW>PICKING:WAREHOUSE',
  'NEW>REJECTED:ADMIN',
  'NEW>REJECTED:MANAGER',
  'NEW>CANCELLED:AGENT',
  'NEW>CANCELLED:ADMIN',
  'NEW>CANCELLED:MANAGER',
  'CONFIRMED>PICKING:WAREHOUSE',
  'CONFIRMED>CANCELLED:ADMIN',
  'CONFIRMED>CANCELLED:MANAGER',
  'PICKING>READY:WAREHOUSE',
  'PICKING>PICK_ISSUE:WAREHOUSE',
  'PICK_ISSUE>PICKING:ADMIN',
  'PICK_ISSUE>PICKING:MANAGER',
  'PICK_ISSUE>PICKING:AGENT',
  'PICK_ISSUE>PICKING:WAREHOUSE',
  'PICK_ISSUE>CANCELLED:ADMIN',
  'PICK_ISSUE>CANCELLED:MANAGER',
  'READY>ASSIGNED:ADMIN',
  'READY>ASSIGNED:MANAGER',
  'READY>ASSIGNED:WAREHOUSE',
  'ASSIGNED>ASSIGNED:ADMIN',
  'ASSIGNED>ASSIGNED:MANAGER',
  'ASSIGNED>ASSIGNED:WAREHOUSE',
  'ASSIGNED>ACCEPTED:COURIER',
  'ASSIGNED>READY:ADMIN',
  'ASSIGNED>READY:MANAGER',
  'ASSIGNED>READY:WAREHOUSE',
  // B31: kuryer «Rad etish».
  'ASSIGNED>READY:COURIER',
  'ACCEPTED>ON_THE_WAY:COURIER',
  'ON_THE_WAY>DELIVERED:COURIER',
  'ON_THE_WAY>FAILED:COURIER',
  'FAILED>READY:WAREHOUSE',
  // B100: yetkazilmaganni bekor qilish — faqat admin.
  'FAILED>CANCELLED:ADMIN',
]);

/** `require_admin_confirmation = true`: NEW dan CONFIRMED/PICKING faqat ADMIN/MANAGER. */
const EXPECTED_ALLOWED_STRICT = new Set(
  [...EXPECTED_ALLOWED].filter(
    (k) => !['NEW>CONFIRMED:WAREHOUSE', 'NEW>PICKING:WAREHOUSE'].includes(k),
  ),
);

const ALL_CASES: [OrderStatus, OrderStatus, Role][] = ORDER_STATUSES.flatMap((from) =>
  ORDER_STATUSES.flatMap((to) =>
    ROLES.map((role): [OrderStatus, OrderStatus, Role] => [from, to, role]),
  ),
);

const MODES: [string, MachineOptions, Set<string>][] = [
  ['sozlama o‘chiq (standart)', {}, EXPECTED_ALLOWED],
  ['require_admin_confirmation', { requireAdminConfirmation: true }, EXPECTED_ALLOWED_STRICT],
];

describe.each(MODES)('holat mashinasi — %s', (_name, opts, expected) => {
  const allowedCases = ALL_CASES.filter(([f, t, r]) => expected.has(`${f}>${t}:${r}`));
  const forbiddenCases = ALL_CASES.filter(([f, t, r]) => !expected.has(`${f}>${t}:${r}`));

  it('jami 12 × 12 × 8 = 1152 holat tekshiriladi', () => {
    expect(ALL_CASES).toHaveLength(1152);
    expect(allowedCases).toHaveLength(expected.size);
  });

  it.each(allowedCases)('%s → %s (%s) — ruxsat', (from, to, role) => {
    expect(canTransition(from, to, role, opts)).toBe(true);
    expect(() => {
      assertTransition(from, to, role, opts);
    }).not.toThrow();
    expect(allowedTransitions(from, role, opts)).toContain(to);
  });

  it.each(forbiddenCases)('%s → %s (%s) — taqiq', (from, to, role) => {
    expect(canTransition(from, to, role, opts)).toBe(false);
    expect(() => {
      assertTransition(from, to, role, opts);
    }).toThrow(TransitionError);
    expect(allowedTransitions(from, role, opts)).not.toContain(to);
  });
});

describe('holat mashinasi — v2 qoidalari', () => {
  it('ombor admin kutmasdan qabul qiladi (standart)', () => {
    expect(allowedTransitions(OrderStatus.NEW, 'WAREHOUSE')).toEqual(['CONFIRMED', 'PICKING']);
  });

  it('sozlama yoqilsa ombor NEW ni ola olmaydi, admin tasdiqlaydi', () => {
    const strict = { requireAdminConfirmation: true };
    expect(allowedTransitions(OrderStatus.NEW, 'WAREHOUSE', strict)).toEqual([]);
    expect(allowedTransitions(OrderStatus.NEW, 'ADMIN', strict)).toEqual([
      'CONFIRMED',
      'REJECTED',
      'CANCELLED',
    ]);
    // CONFIRMED dan keyin ombor odatdagidek yig'adi
    expect(canTransition(OrderStatus.CONFIRMED, OrderStatus.PICKING, 'WAREHOUSE', strict)).toBe(
      true,
    );
  });

  it('NEW → PICKING: avtomatik CONFIRMED hodisasi bilan 2 qadam', () => {
    expect(transitionSteps(OrderStatus.NEW, OrderStatus.PICKING)).toEqual([
      { from: 'NEW', to: 'CONFIRMED', auto: true },
      { from: 'CONFIRMED', to: 'PICKING', auto: false },
    ]);
    expect(transitionSteps(OrderStatus.READY, OrderStatus.ASSIGNED)).toEqual([
      { from: 'READY', to: 'ASSIGNED', auto: false },
    ]);
  });

  it('VENDOR va ACCOUNTANT buyurtma holatini o‘zgartira olmaydi', () => {
    for (const s of ORDER_STATUSES) {
      expect(allowedTransitions(s, 'VENDOR')).toEqual([]);
      expect(allowedTransitions(s, 'ACCOUNTANT')).toEqual([]);
    }
  });
});

describe('holat mashinasi — qo‘shimcha', () => {
  it('yakuniy holatlardan chiqish yo‘q', () => {
    for (const s of FINAL_STATUSES) {
      expect(nextStatuses(s)).toEqual([]);
      for (const r of ROLES) expect(allowedTransitions(s, r)).toEqual([]);
    }
  });

  it('OWNER (direktor) hech narsani o‘zgartira olmaydi', () => {
    for (const s of ORDER_STATUSES) expect(allowedTransitions(s, 'OWNER')).toEqual([]);
  });

  it('jadvalda faqat mavjud holat va rollar', () => {
    for (const [from, targets] of Object.entries(TRANSITIONS)) {
      expect(ORDER_STATUSES).toContain(from);
      for (const [to, roles] of Object.entries(targets)) {
        expect(ORDER_STATUSES).toContain(to);
        for (const r of roles as readonly string[]) expect(ROLES).toContain(r);
      }
    }
  });

  it('xato kodi: mavjud emas va rolga taqiqlangan farqlanadi', () => {
    const invalid = (() => {
      try {
        assertTransition(OrderStatus.NEW, OrderStatus.DELIVERED, 'ADMIN');
      } catch (e) {
        return e;
      }
      return null;
    })();
    expect(invalid).toBeInstanceOf(TransitionError);
    expect((invalid as TransitionError).code).toBe('INVALID_TRANSITION');

    const forbidden = (() => {
      try {
        assertTransition(OrderStatus.NEW, OrderStatus.CONFIRMED, 'AGENT');
      } catch (e) {
        return e;
      }
      return null;
    })();
    expect((forbidden as TransitionError).code).toBe('FORBIDDEN_TRANSITION');
  });

  it('sabab majburiy: REJECTED va FAILED', () => {
    expect(ORDER_STATUSES.filter(requiresReason)).toEqual(['FAILED', 'REJECTED']);
  });

  it('har bir yakuniy bo‘lmagan holatga kirish yo‘li bor', () => {
    const reachable = new Set<OrderStatus>([OrderStatus.NEW]);
    for (const targets of Object.values(TRANSITIONS)) {
      for (const to of Object.keys(targets)) reachable.add(to as OrderStatus);
    }
    expect([...reachable].sort()).toEqual([...ORDER_STATUSES].sort());
  });
});
