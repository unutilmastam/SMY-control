import type { ROLE_VALUES } from './enums';

/**
 * Foydalanuvchi rollari — docs/00-V2-OZGARISHLAR.md §3 (docs/02 §1 dan ustun).
 * Bitta foydalanuvchi — bitta rol.
 */
export const Role = {
  /** Diler — savdo agenti: magazinlardan buyurtma oladi. */
  AGENT: 'AGENT',
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  /** Buxgalter — Moliya (docs/10). */
  ACCOUNTANT: 'ACCOUNTANT',
  /** Direktor — faqat ko'rish. */
  OWNER: 'OWNER',
  WAREHOUSE: 'WAREHOUSE',
  COURIER: 'COURIER',
  /** SMY (ITcoDe) — faqat obuna, zavod ma'lumotlarini ko'rmaydi (docs/09). */
  VENDOR: 'VENDOR',
} as const satisfies Record<(typeof ROLE_VALUES)[number], string>;

export type Role = (typeof Role)[keyof typeof Role];

export const ROLES = Object.values(Role) as readonly Role[];
