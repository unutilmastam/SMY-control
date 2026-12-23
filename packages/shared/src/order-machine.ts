/**
 * Buyurtma holat mashinasi — v2: docs/00-V2-OZGARISHLAR.md §5 (docs/02 §3 dan ustun).
 * Holat o'zgarishi FAQAT shu modul orqali (CLAUDE.md §5): server har bir o'tishni
 * `assertTransition` bilan tekshiradi, frontend tugmalarni `allowedTransitions` bilan chizadi.
 *
 * v2 asosiy farqi: ombor admin tasdig'ini kutmaydi (NEW → PICKING), kuryerga ombor ham beradi.
 * `require_admin_confirmation` sozlamasi yoqilsa NEW dan chiqish (CONFIRMED/PICKING) faqat ADMIN/MANAGER.
 *
 * Ma'lumot darajasidagi cheklovlar (bu yerda emas, serverda): AGENT faqat O'Z buyurtmasini
 * bekor qiladi / PICK_ISSUE da davom ettiradi; COURIER faqat o'ziga biriktirilganini.
 */
import { OrderStatus } from './order-status';
import { Role } from './roles';

type TransitionTable = Readonly<
  Partial<Record<OrderStatus, Readonly<Partial<Record<OrderStatus, readonly Role[]>>>>>
>;

const { ADMIN, MANAGER, AGENT, WAREHOUSE, COURIER } = Role;

export const TRANSITIONS = {
  NEW: {
    CONFIRMED: [ADMIN, MANAGER, WAREHOUSE],
    // "Qabul qilib yig'ish": CONFIRMED hodisasi avtomatik yoziladi (transitionSteps)
    PICKING: [WAREHOUSE],
    REJECTED: [ADMIN, MANAGER],
    CANCELLED: [AGENT, ADMIN, MANAGER],
  },
  CONFIRMED: { PICKING: [WAREHOUSE], CANCELLED: [ADMIN, MANAGER] },
  PICKING: { READY: [WAREHOUSE], PICK_ISSUE: [WAREHOUSE] },
  // PICK_ISSUE → PICKING: magazin egasi kamaytirilgan miqdorga rozi — Diler ham davom ettiradi
  PICK_ISSUE: { PICKING: [ADMIN, MANAGER, AGENT, WAREHOUSE], CANCELLED: [ADMIN, MANAGER] },
  READY: { ASSIGNED: [ADMIN, MANAGER, WAREHOUSE] },
  // ASSIGNED → ASSIGNED: kuryerni almashtirish; ASSIGNED → READY: kuryerdan qaytarib olish
  // yoki kuryer o'zi rad etadi (B31, "Rad etish") — buyurtma qayta biriktiriladi.
  ASSIGNED: {
    ASSIGNED: [ADMIN, MANAGER, WAREHOUSE],
    ACCEPTED: [COURIER],
    READY: [ADMIN, MANAGER, WAREHOUSE, COURIER],
  },
  ACCEPTED: { ON_THE_WAY: [COURIER] },
  ON_THE_WAY: { DELIVERED: [COURIER], FAILED: [COURIER] },
  // B100/B101: yetkazilmadi — yuk omborda band turadi. Avval admin, menejer yoki agent yangi
  // kunni belgilaydi (`POST /orders/:id/reschedule`, holat o'zgarmaydi), shundan keyingina
  // OMBOR "Tayyor" bosadi (server tekshiradi). Bekor qilish — FAQAT admin (qoldiq bo'shaydi,
  // oldindan olingan to'lov storno qilinadi).
  FAILED: { READY: [WAREHOUSE], CANCELLED: [ADMIN] },
} as const satisfies TransitionTable;

const table: TransitionTable = TRANSITIONS;

/** Mashina sozlamalari (`settings` jadvalidan). */
export interface MachineOptions {
  /** `require_admin_confirmation` (standart: false). true — NEW dan CONFIRMED/PICKING faqat ADMIN/MANAGER. */
  requireAdminConfirmation?: boolean;
  /**
   * `courier_accept_is_departure` (B14, standart: false). true — kuryer ASSIGNED dan to'g'ridan
   * ON_THE_WAY ga o'tadi (bitta qadam), ACCEPTED hodisasi avtomatik yoziladi.
   */
  acceptIsDeparture?: boolean;
}

/** Sozlama yoqilganda NEW dan faqat admin chiqara oladigan maqsadlar. */
const ADMIN_GATED_FROM_NEW: readonly OrderStatus[] = [OrderStatus.CONFIRMED, OrderStatus.PICKING];
const CONFIRMERS: readonly Role[] = [ADMIN, MANAGER];

/** Sozlamaga bog'liq qo'shimcha o'tish: ASSIGNED → ON_THE_WAY (kuryer, bitta qadam). */
function isDirectDeparture(from: OrderStatus, to: OrderStatus, opts: MachineOptions): boolean {
  return (
    opts.acceptIsDeparture === true &&
    from === OrderStatus.ASSIGNED &&
    to === OrderStatus.ON_THE_WAY
  );
}

function rolesFor(from: OrderStatus, to: OrderStatus, opts: MachineOptions): readonly Role[] {
  if (isDirectDeparture(from, to, opts)) return [COURIER];
  const roles = table[from]?.[to] ?? [];
  if (
    opts.requireAdminConfirmation &&
    from === OrderStatus.NEW &&
    ADMIN_GATED_FROM_NEW.includes(to)
  ) {
    return roles.filter((r) => CONFIRMERS.includes(r));
  }
  return roles;
}

/** Yakuniy holatlar — chiqish yo'q. */
export const FINAL_STATUSES: readonly OrderStatus[] = [
  OrderStatus.DELIVERED,
  OrderStatus.REJECTED,
  OrderStatus.CANCELLED,
];

/** Shu o'tishni shu rol bajara oladimi. */
export function canTransition(
  from: OrderStatus,
  to: OrderStatus,
  role: Role,
  opts: MachineOptions = {},
): boolean {
  return rolesFor(from, to, opts).includes(role);
}

/** Holatdan rol bajara oladigan barcha o'tishlar (tugmalar uchun). */
export function allowedTransitions(
  from: OrderStatus,
  role: Role,
  opts: MachineOptions = {},
): OrderStatus[] {
  const targets = nextStatuses(from);
  if (opts.acceptIsDeparture && from === OrderStatus.ASSIGNED) {
    // Bitta qadam: "Qabul qilish" o'rniga darhol "Yo'lga chiqdim".
    const i = targets.indexOf(OrderStatus.ACCEPTED);
    if (i >= 0) targets.splice(i, 1, OrderStatus.ON_THE_WAY);
  }
  return targets.filter((to) => rolesFor(from, to, opts).includes(role));
}

/** Holatdan umuman mumkin bo'lgan o'tishlar (rolsiz). */
export function nextStatuses(from: OrderStatus): OrderStatus[] {
  return Object.keys(table[from] ?? {}) as OrderStatus[];
}

/** O'tishda majburiy izoh/sabab talab qilinadimi (docs/04 transition payload). */
export function requiresReason(to: OrderStatus): boolean {
  return to === OrderStatus.REJECTED || to === OrderStatus.FAILED;
}

export class TransitionError extends Error {
  readonly code: 'INVALID_TRANSITION' | 'FORBIDDEN_TRANSITION';
  constructor(
    readonly from: OrderStatus,
    readonly to: OrderStatus,
    readonly role: Role,
  ) {
    const exists = nextStatuses(from).includes(to);
    super(
      exists
        ? `${role} roli ${from} → ${to} o'tishini bajara olmaydi`
        : `${from} → ${to} o'tishi mavjud emas`,
    );
    this.name = 'TransitionError';
    this.code = exists ? 'FORBIDDEN_TRANSITION' : 'INVALID_TRANSITION';
  }
}

/** Ruxsat bo'lmasa TransitionError tashlaydi. */
export function assertTransition(
  from: OrderStatus,
  to: OrderStatus,
  role: Role,
  opts: MachineOptions = {},
): void {
  if (!canTransition(from, to, role, opts)) throw new TransitionError(from, to, role);
}

/** `order_events` ga yoziladigan bitta qadam. */
export interface TransitionStep {
  from: OrderStatus;
  to: OrderStatus;
  /** true — foydalanuvchi bosmagan, mashina qo'shgan (`meta.auto=true`). */
  auto: boolean;
}

/**
 * O'tish uchun bitta tranzaksiyada yoziladigan hodisalar ketma-ketligi.
 * NEW → PICKING: avval CONFIRMED (auto, actor — omborchi), keyin PICKING (docs/00 §5).
 * Ruxsatni tekshirmaydi — avval `assertTransition`.
 */
export function transitionSteps(from: OrderStatus, to: OrderStatus): TransitionStep[] {
  if (from === OrderStatus.ASSIGNED && to === OrderStatus.ON_THE_WAY) {
    return [
      { from: OrderStatus.ASSIGNED, to: OrderStatus.ACCEPTED, auto: true },
      { from: OrderStatus.ACCEPTED, to: OrderStatus.ON_THE_WAY, auto: false },
    ];
  }
  if (from === OrderStatus.NEW && to === OrderStatus.PICKING) {
    return [
      { from: OrderStatus.NEW, to: OrderStatus.CONFIRMED, auto: true },
      { from: OrderStatus.CONFIRMED, to: OrderStatus.PICKING, auto: false },
    ];
  }
  return [{ from, to, auto: false }];
}

/**
 * B71: daftardan kiritilgan eski savdo (`source = LEDGER`) — oddiy o'tish emas, shuning uchun
 * jadvalda yo'q. Yaratilganda bitta tranzaksiyada NEW → DELIVERED yoziladi (ombor va kuryer
 * qadamlari yo'q, qoldiq o'zgarmaydi). Faqat AGENT, faqat yaratish paytida.
 */
export const LEDGER_IMPORT_STATUS = OrderStatus.DELIVERED;
export const LEDGER_IMPORT_ROLES: readonly Role[] = [AGENT];

export function ledgerImportSteps(): TransitionStep[] {
  return [{ from: OrderStatus.NEW, to: LEDGER_IMPORT_STATUS, auto: false }];
}
