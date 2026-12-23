import { z } from 'zod';

/** API xato kodlari — docs/04: `{ error: { code, message, details } }`. Frontend shu kodlar bo'yicha ishlaydi. */
export const ErrorCode = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  /** Login yoki parol noto'g'ri. */
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  /** Hisob bloklangan (is_active = false). */
  ACCOUNT_DISABLED: 'ACCOUNT_DISABLED',
  /** Parolni almashtirmaguncha boshqa amallar yopiq. */
  PASSWORD_CHANGE_REQUIRED: 'PASSWORD_CHANGE_REQUIRED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  INVALID_TRANSITION: 'INVALID_TRANSITION',
  FORBIDDEN_TRANSITION: 'FORBIDDEN_TRANSITION',
  STOCK_NOT_ENOUGH: 'STOCK_NOT_ENOUGH',
  /** Kuryer "Dam" holatida — buyurtmani qabul qilish uchun avval "Ishdaman" (B15). */
  COURIER_OFF_DUTY: 'COURIER_OFF_DUTY',
  TRACKING_CONSENT_REQUIRED: 'TRACKING_CONSENT_REQUIRED',
  /** 50 m ichida o'xshash magazin bor (docs/13 §5.1) — `details.candidates`, `force: true` bilan o'tadi. */
  SHOP_DUPLICATE_SUSPECT: 'SHOP_DUPLICATE_SUSPECT',
  /** Buyurtma summasi minimal summadan kam — `details.minOrderAmount`. */
  ORDER_BELOW_MINIMUM: 'ORDER_BELOW_MINIMUM',
  /** Qarzga buyurtma limitdan oshadi — `details.available`. */
  CREDIT_LIMIT_EXCEEDED: 'CREDIT_LIMIT_EXCEEDED',
  /** "Qarzga" yopilgan: admin bloklagan yoki qarz muddati o'tgan (docs/10 §A3, B17). */
  CREDIT_BLOCKED: 'CREDIT_BLOCKED',
  /** Kassada chiqim uchun yetarli mablag' yo'q (B17). */
  CASH_INSUFFICIENT: 'CASH_INSUFFICIENT',
  /** Yetkazish sanasi/vaqti mavjud emas (qabul vaqti o'tgan, dam olish kuni). */
  DELIVERY_DATE_UNAVAILABLE: 'DELIVERY_DATE_UNAVAILABLE',
  /** Mahsulot narxi shu magazin narx turida yo'q yoki mahsulot faol emas — `details.productIds`. */
  PRODUCT_UNAVAILABLE: 'PRODUCT_UNAVAILABLE',
  /** Buyurtma boshqa foydalanuvchi tomonidan o'zgartirilgan (versiya mos emas). */
  VERSION_CONFLICT: 'VERSION_CONFLICT',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  /** Obuna muddati tugagan yoki tizim bloklangan — 402 (docs/09 §3). */
  SUBSCRIPTION_EXPIRED: 'SUBSCRIPTION_EXPIRED',
  /** B25: hodim qurilmasi maxfiy kod bilan tasdiqlanmagan (yoki boshqa hodimga bog'langan). */
  DEVICE_NOT_VERIFIED: 'DEVICE_NOT_VERIFIED',
  /** B25: maxfiy kod 3 marta xato — qurilma bloklangan, faqat admin ochadi. */
  DEVICE_BLOCKED: 'DEVICE_BLOCKED',
  /** B25: maxfiy kod noto'g'ri — `details.attemptsLeft`. */
  ACCESS_CODE_INVALID: 'ACCESS_CODE_INVALID',
  INTERNAL: 'INTERNAL',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
    requestId: z.string().optional(),
  }),
});

export type ApiError = z.infer<typeof apiErrorSchema>;
