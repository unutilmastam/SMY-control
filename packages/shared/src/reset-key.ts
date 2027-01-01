import { z } from 'zod';

/* ------------------------------------------------------------------ B97: tozalash menyulari va USB kalit */

/**
 * SMY Control boshqaradi: admin ilovasidagi "Sinov ma'lumotlarini tozalash" va "Hammasini
 * noldan boshlash" menyulari ko'rinadimi (server ham tekshiradi).
 */
export const setupControlsSchema = z.object({
  mockPurge: z.boolean(),
  fullReset: z.boolean(),
  /** Admin ilovasi tepasidagi SINO (ovozli yordamchi) tugmasi — Unutilmas Ta'm. Eski yozuvlarda yo'q — yoqiq. */
  sino: z.boolean().default(true),
  /** Unutilmas Ta'm: agent ilovasi ishlaydimi (false — to'xtatilgan oyna chiqadi). */
  agent: z.boolean().default(true),
  /** Yangi yil bezagi (qor, gulchambar) loyihaning barcha ilovalarida. Eski yozuvlarda yo'q — o'chiq. */
  newYear: z.boolean().default(false),
  /** S22: BARFF konkurs ishtirokchilari loyiha admin ilovasida ko'rinadimi. Eski yozuvlarda yo'q — o'chiq. */
  konkurs: z.boolean().default(false),
  /** Unutilmas Ta'm: "Silliq" ikkinchi dizayn — admin ilovasida. Eski yozuvlarda yo'q — o'chiq (hozirgi dizayn). */
  softAdmin: z.boolean().default(false),
  /** Unutilmas Ta'm: "Silliq" ikkinchi dizayn — mijoz ilovasida. Eski yozuvlarda yo'q — o'chiq. */
  softClient: z.boolean().default(false),
  /** S13: ovozli yordamchi qaysi ilovalarda yoqilgan (`admin`, `diler`, `client` ...). Eski yozuvlarda yo'q — hech qayerda. */
  assistantApps: z
    .array(z.string().regex(/^[a-z][a-z0-9-]{1,23}$/))
    .max(12)
    .default([]),
  /** To'xtatish sababi (oynada ko'rinadi); null — standart matn. */
  agentNote: z.string().trim().max(300).nullable().default(null),
  /** Oynadagi aloqa: ilova yaratuvchisining telefoni va Telegrami. */
  contactPhone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/, 'Telefon raqami noto‘g‘ri')
    .nullable()
    .default(null),
  contactTelegram: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_]{5,32}$/, 'Telegram nomi: 5–32 ta lotin harf, raqam yoki _')
    .nullable()
    .default(null),
});
export type SetupControls = z.infer<typeof setupControlsSchema>;

/** Xavfsiz standart: ikkala menyu yoqiq (avvalgidek), lekin noldan boshlash USB kalitsiz ishlamaydi. */
export const SETUP_CONTROLS_DEFAULTS: SetupControls = {
  mockPurge: true,
  fullReset: true,
  sino: true,
  agent: true,
  newYear: false,
  konkurs: false,
  softAdmin: false,
  softClient: false,
  assistantApps: [],
  agentNote: null,
  contactPhone: null,
  contactTelegram: null,
};

/** USB fleshkadagi kalit faylining nomi va birinchi qatori. */
export const RESET_KEY_FILE_NAME = 'BARFF-NOLDAN-KALIT.key';
export const RESET_KEY_HEADER = 'BARFF-NOLDAN-KALIT v1';
/** Kalit fayli hajmi chegarasi (bayt). */
export const RESET_KEY_MAX_BYTES = 4096;

/** USB kalit bilan bog'liq xato sababi — `details.usbKey` (403). */
export const RESET_KEY_ERRORS = ['NOT_SET', 'MISSING', 'INVALID'] as const;
export type ResetKeyError = (typeof RESET_KEY_ERRORS)[number];

/** Kalit faylidan maxfiy qatorni ajratadi (format: sarlavha + `key: ...`). Noto'g'ri — null. */
export function parseResetKeyFile(text: string): string | null {
  if (text.length > RESET_KEY_MAX_BYTES) return null;
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lines[0]?.trim() !== RESET_KEY_HEADER) return null;
  for (const l of lines) {
    const m = /^key:\s*([A-Za-z0-9_-]{32,128})\s*$/.exec(l.trim());
    if (m?.[1]) return m[1];
  }
  return null;
}

/** GET/PUT /vendor/setup-controls javobi. */
export const vendorSetupControlsSchema = setupControlsSchema.extend({
  /** USB kalit qachon yaratilgan (null — hali yaratilmagan). */
  keyCreatedAt: z.string().nullable(),
});
export type VendorSetupControls = z.infer<typeof vendorSetupControlsSchema>;

/** POST /vendor/setup-controls/key — yangi kalit fayli (faqat bir marta ko'rsatiladi). */
export const resetKeyCreatedSchema = z.object({
  fileName: z.string(),
  content: z.string(),
  createdAt: z.string(),
});
export type ResetKeyCreated = z.infer<typeof resetKeyCreatedSchema>;

/** GET /admin/setup-controls — admin ilovasi qaysi menyuni ko'rsatadi. */
export const adminSetupControlsSchema = setupControlsSchema.extend({
  /** SMY Control'da USB kalit yaratilganmi. */
  usbKey: z.boolean(),
});
export type AdminSetupControls = z.infer<typeof adminSetupControlsSchema>;

/** Javobdagi (vendor) qiymatdan saqlanadigan qismini ajratadi. */
export function setupControlsOf(v: VendorSetupControls): SetupControls {
  return {
    mockPurge: v.mockPurge,
    fullReset: v.fullReset,
    sino: v.sino,
    agent: v.agent,
    newYear: v.newYear,
    konkurs: v.konkurs,
    softAdmin: v.softAdmin,
    softClient: v.softClient,
    assistantApps: v.assistantApps,
    agentNote: v.agentNote,
    contactPhone: v.contactPhone,
    contactTelegram: v.contactTelegram,
  };
}
