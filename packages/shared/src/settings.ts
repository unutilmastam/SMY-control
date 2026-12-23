import { z } from 'zod';

/**
 * Tizim sozlamalari (`settings` jadvali, kalit → JSON) — v2 kalitlari, docs/00 §6.
 * Migratsiya (0002) shu qiymatlarni `INSERT IGNORE` bilan yozadi; seed ham shu yerdan oladi.
 */
export const V2_SETTING_DEFAULTS = {
  /** true — NEW dan CONFIRMED/PICKING faqat ADMIN/MANAGER (order-machine `requireAdminConfirmation`). */
  require_admin_confirmation: false,
  /** Qaror (SAVOLLAR #37): barcha dilerlar barcha magazinlarni ko'radi. */
  agent_can_see_all_shops: true,
  /** Buyurtma magazindan shuncha metrdan uzoqda rasmiylashtirilsa — "magazindan uzoqda" belgisi. */
  order_far_from_shop_m: 300,
  /** Cheklar (docs/14): B43 dan standart yoqiq (migratsiya 0018), admin o'chira oladi. */
  receipt_enabled_agent: true,
  receipt_enabled_courier: true,
  receipt_footer_text: 'Rahmat!',
} as const;

export type V2SettingKey = keyof typeof V2_SETTING_DEFAULTS;

/** B10 (buyurtma olish) sozlamalari — migratsiya 0006 `INSERT IGNORE` bilan yozadi. */
export const B10_SETTING_DEFAULTS = {
  /** Offline buyurtma narxi (docs/13 §9): `current` — joriy narx, `cached` — keshdagi narx muzlatiladi. */
  offline_price_policy: 'current',
  /** Chek sarlavhasidagi telefon (docs/14 §2); bo'sh — ko'rsatilmaydi. */
  receipt_phone: '',
  /** Rasmiylashtirishdagi tez izoh chiplari (docs/13 §5.4). */
  order_comment_chips: ['Orqa eshikdan', 'Ertalab', "Qo'ng'iroq qiling"],
} as const;

/** Admin → Tizim sozlamalari → Buyurtma jarayoni (B20): `require_admin_confirmation`. */
export const orderFlowSettingsSchema = z.object({
  /** true — ombor yangi buyurtmani faqat admin/menejer tasdig'idan keyin oladi. */
  requireAdminConfirmation: z.boolean(),
});
export type OrderFlowSettings = z.infer<typeof orderFlowSettingsSchema>;

/**
 * B90: Admin → Tizim sozlamalari → Ish vaqti: qaysi kunlari yetkaziladi (1 = dushanba … 7 =
 * yakshanba), "bugun" uchun buyurtma qabul qilish tugash soati va yetkazish vaqt oraliqlari.
 */
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Vaqt: SS:DD');
export const scheduleSettingsSchema = z.object({
  workingDays: z
    .array(z.number().int().min(1).max(7))
    .min(1, 'Kamida bitta ish kuni')
    .max(7)
    .refine((d) => new Set(d).size === d.length, { error: 'Kunlar takrorlanmasin' }),
  orderCutoffTime: hhmm,
  deliverySlots: z
    .array(
      z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/, 'Oraliq: 09:00-12:00')
        .refine((v) => v.slice(0, 5) < v.slice(6), { error: 'Boshlanish tugashdan oldin bo‘lsin' }),
    )
    .min(1, 'Kamida bitta vaqt oralig‘i')
    .max(8),
});
export type ScheduleSettings = z.infer<typeof scheduleSettingsSchema>;
