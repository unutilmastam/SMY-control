import { z } from 'zod';
import { loginNameSchema, passwordSchema, uzPhoneSchema } from './auth';
import { COURIER_STATUSES, ROLE_VALUES } from './enums';

/**
 * Xodimlar (Admin → Foydalanuvchilar): admin Agent, Omborchi, Kuryer va Menejerni o'zi ro'yxatdan
 * o'tkazadi va parol beradi — xodim shu parol bilan o'z ilovasiga kiradi.
 * ADMIN / OWNER / ACCOUNTANT / VENDOR bu yerda yaratilmaydi (server CLI, docs/DEPLOY).
 */
export const STAFF_ROLES = ['AGENT', 'WAREHOUSE', 'COURIER', 'MANAGER'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const staffQuerySchema = z.object({
  role: z.enum(STAFF_ROLES).optional(),
  q: z.string().trim().max(60).optional(),
});
export type StaffQuery = z.input<typeof staffQuerySchema>;

export const staffUserSchema = z.object({
  id: z.string(),
  role: z.enum(STAFF_ROLES),
  fullName: z.string(),
  phone: z.string().nullable(),
  login: z.string().nullable(),
  /** Xodim rasmi (admin yuklaydi). */
  avatarUrl: z.string().nullable(),
  vehicle: z.string().nullable(),
  courierStatus: z.enum(COURIER_STATUSES).nullable(),
  isActive: z.boolean(),
  mustChangePassword: z.boolean(),
  /** B25: maxfiy kod qachon berilgan (null — berilmagan; Agent/Ombor/Kuryer kira olmaydi). */
  accessCodeSetAt: z.string().nullable().default(null),
  lastSeenAt: z.string().nullable(),
  createdAt: z.string(),
});
export type StaffUser = z.infer<typeof staffUserSchema>;

export const staffListSchema = z.object({ items: z.array(staffUserSchema) });
export type StaffList = z.infer<typeof staffListSchema>;

const fullNameSchema = z.string().trim().min(2, 'Ism kamida 2 belgi').max(120);
const vehicleSchema = z.string().trim().max(60);

export const staffCreateSchema = z
  .object({
    role: z.enum(STAFF_ROLES),
    fullName: fullNameSchema,
    /** Ixtiyoriy: SMS kod yuborilmaydi, raqam shunchaki yoziladi. */
    phone: uzPhoneSchema.optional(),
    /** Ixtiyoriy login (telefonsiz xodim shu bilan kiradi). Telefon yoki login — kamida bittasi. */
    login: loginNameSchema.optional(),
    password: passwordSchema,
    /** Faqat kuryer: mashina (ixtiyoriy). */
    vehicle: vehicleSchema.optional(),
    /** true — xodim birinchi kirishda parolni o'zi almashtiradi. Standart: yo'q (admin bergan parol bilan ishlaydi). */
    mustChangePassword: z.boolean().default(false),
  })
  .refine((v) => !v.vehicle || v.role === 'COURIER', {
    path: ['vehicle'],
    error: 'Mashina faqat kuryer uchun',
  })
  .refine((v) => Boolean(v.phone ?? v.login), {
    path: ['login'],
    error: 'Telefon yoki login kiriting',
  });
export type StaffCreate = z.input<typeof staffCreateSchema>;

export const staffUpdateSchema = z
  .object({
    fullName: fullNameSchema.optional(),
    /** null — raqamni olib tashlash (login qolishi shart). */
    phone: uzPhoneSchema.nullable().optional(),
    login: loginNameSchema.nullable().optional(),
    vehicle: vehicleSchema.nullable().optional(),
    /** false — xodim kira olmaydi, ochiq sessiyalari yopiladi. */
    isActive: z.boolean().optional(),
  })
  .refine(
    (v) =>
      v.fullName !== undefined ||
      v.phone !== undefined ||
      v.login !== undefined ||
      v.vehicle !== undefined ||
      v.isActive !== undefined,
    {
      error: 'O‘zgartirish yo‘q',
    },
  );
export type StaffUpdate = z.input<typeof staffUpdateSchema>;

export const staffPasswordSchema = z.object({
  password: passwordSchema,
  mustChangePassword: z.boolean().default(false),
});
export type StaffPassword = z.input<typeof staffPasswordSchema>;

/* ------------------------------------------------------------------ B53: xodimlar ro'yxati */

/** Barcha ilovalarda: hamkasblar (rasm, ism, rol, telefon). VENDOR ko'rinmaydi. */
export const staffDirectoryEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.enum(ROLE_VALUES),
  avatarUrl: z.string().nullable(),
  phone: z.string().nullable(),
  /** Kuryer: mashina raqami. */
  vehicle: z.string().nullable(),
});
export type StaffDirectoryEntry = z.infer<typeof staffDirectoryEntrySchema>;
export const staffDirectorySchema = z.object({ items: z.array(staffDirectoryEntrySchema) });
export type StaffDirectory = z.infer<typeof staffDirectorySchema>;
