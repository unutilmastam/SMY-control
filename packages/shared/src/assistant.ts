import { z } from 'zod';

/**
 * S13: Ovozli yordamchi (Google Gemini, bepul tarif). Gemini kaliti faqat SMY serverida saqlanadi;
 * loyihalar (BARFF, Unutilmas Ta'm) SMY orqali so'raydi — ulash kaliti bilan imzolangan
 * `POST /api/v1/connect/assistant`. Qaysi loyihaning qaysi ilovasida ishlashi — SMY Control →
 * Boshqaruv → "Ovozli yordamchi" (`setupControls.assistantApps`).
 *
 * Yordamchi o'zi hech narsani bajarmaydi: u faqat foydalanuvchi nima demoqchi ekanini tushunib,
 * loyiha bergan funksiyalardan (tools) qaysi biri va qanday qiymatlar bilan chaqirilishini qaytaradi.
 * Bajarish va ruxsat (RBAC) — loyiha serverida.
 */

export const ASSISTANT_PATH = '/connect/assistant';
/** Ovoz yozuvi (base64) chegarasi — 16 kHz mono WAV ~ 25 soniya. */
export const ASSISTANT_MAX_AUDIO_B64 = 1_100_000;
export const ASSISTANT_MAX_BODY_BYTES = 1_600_000;
/** Bitta yozuvning eng uzun davomiyligi (soniya) — ilovalar shundan keyin yozishni to'xtatadi. */
export const ASSISTANT_MAX_SECONDS = 20;
/** Tez model (o'ylamaydi) — ovozli yordamchi uchun eng mosi. */
export const ASSISTANT_DEFAULT_MODEL = 'gemini-flash-lite-latest';
export const ASSISTANT_DEFAULT_DAILY_LIMIT = 300;
/** Ilova nomi (`admin`, `diler`, `client` ...). */
export const ASSISTANT_APP_RE = /^[a-z][a-z0-9-]{1,23}$/;
export const ASSISTANT_TOOL_RE = /^[a-z][a-z0-9_]{1,47}$/;

/* ---------------------------------------------------------------- SMY sozlamasi (faqat egasi) */

export const assistantSettingsSchema = z.object({
  /** Kalit kiritilgan va ishlatsa bo'ladi. */
  configured: z.boolean(),
  /** Serverda shifrlash kaliti bor (kalitni saqlash mumkin). */
  canStore: z.boolean(),
  /** Kalitning oxirgi 4 belgisi (`…AbCd`) — kalitning o'zi hech qachon qaytarilmaydi. */
  keyTail: z.string().nullable(),
  model: z.string(),
  dailyLimit: z.number().int(),
  /** Bugungi so'rovlar soni (Toshkent vaqti bilan), loyiha bo'yicha. */
  usage: z.array(z.object({ slug: z.string(), count: z.number().int() })),
});
export type AssistantSettings = z.infer<typeof assistantSettingsSchema>;

export const assistantSettingsUpdateSchema = z.object({
  /** Bo'sh qoldirilsa — eskisi saqlanadi. */
  apiKey: z
    .string()
    // nusxa olishda qo'shilib qolgan bo'shliq, yangi qator va ko'rinmas belgilar olib tashlanadi
    .transform((v) => v.replace(/[\s\u200B-\u200D\u2060\uFEFF]+/g, ''))
    .pipe(
      z
        .string()
        .regex(
          /^[\x21-\x7E]{20,300}$/,
          'Kalit noto‘g‘ri ko‘rinishda — qaytadan nusxa olib qo‘ying',
        ),
    )
    .optional(),
  model: z
    .string()
    .trim()
    .regex(/^[a-z0-9.-]{3,60}$/, 'Model nomi noto‘g‘ri')
    .default(ASSISTANT_DEFAULT_MODEL),
  dailyLimit: z.number().int().min(10).max(20_000).default(ASSISTANT_DEFAULT_DAILY_LIMIT),
});
export type AssistantSettingsUpdate = z.input<typeof assistantSettingsUpdateSchema>;

/* ---------------------------------------------------------------- funksiyalar (tools) */

export interface AssistantParam {
  type: 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object';
  description?: string | undefined;
  enum?: string[] | undefined;
  items?: AssistantParam | undefined;
  properties?: Record<string, AssistantParam> | undefined;
  required?: string[] | undefined;
}

export const assistantParamSchema: z.ZodType<AssistantParam> = z.lazy(() =>
  z.object({
    type: z.enum(['string', 'number', 'integer', 'boolean', 'array', 'object']),
    description: z.string().max(400).optional(),
    enum: z.array(z.string().max(120)).max(80).optional(),
    items: assistantParamSchema.optional(),
    properties: z
      .record(z.string().regex(/^[A-Za-z_][A-Za-z0-9_]{0,40}$/), assistantParamSchema)
      .optional(),
    required: z.array(z.string().max(41)).max(30).optional(),
  }),
);

export const assistantToolSchema = z.object({
  name: z.string().regex(ASSISTANT_TOOL_RE),
  description: z.string().trim().min(3).max(600),
  parameters: assistantParamSchema.optional(),
});
export type AssistantTool = z.infer<typeof assistantToolSchema>;

/* ---------------------------------------------------------------- so'rov va javob */

export const ASSISTANT_AUDIO_MIME = [
  'audio/wav',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/aac',
] as const;

export const assistantCallSchema = z.object({
  name: z.string(),
  args: z.record(z.string(), z.unknown()),
  /** Gemini "fikr imzosi" — keyingi qadamda o'zgarishsiz qaytariladi (shaffof). */
  sig: z.string().max(20_000).optional(),
});
export type AssistantCall = z.infer<typeof assistantCallSchema>;

/**
 * Ko'p qadamli ish: ilova chaqiruvlarni bajarib, natijasini qaytaradi — yordamchi davom etadi
 * (masalan: do'konni topdi → qarzini so'radi → javob berdi).
 */
export const assistantStepSchema = z.object({
  calls: z.array(assistantCallSchema).min(1).max(6),
  results: z.array(z.object({ name: z.string().max(64), result: z.unknown() })).max(6),
});
export type AssistantStep = z.infer<typeof assistantStepSchema>;

export const assistantAskSchema = z
  .object({
    /** Qaysi ilovadan (SMY'da shu ilova uchun yoqilgan bo'lishi shart). */
    app: z.string().regex(ASSISTANT_APP_RE),
    lang: z.enum(['uz', 'uz-Cyrl', 'ru']).default('uz'),
    /** Yozib yuborilgan gap (yoki ovoz). */
    text: z.string().trim().min(1).max(1000).optional(),
    audio: z
      .object({
        mime: z.enum(ASSISTANT_AUDIO_MIME),
        data: z
          .string()
          .max(ASSISTANT_MAX_AUDIO_B64)
          .regex(/^[A-Za-z0-9+/]+=*$/, 'Ovoz noto‘g‘ri'),
      })
      .optional(),
    /** Ilova qila oladigan amallar (faqat shu foydalanuvchiga ruxsat etilganlari). */
    tools: z.array(assistantToolSchema).max(40).default([]),
    /** Ilova haqida bir-ikki gap (masalan: "BARFF Agent — magazinlardan buyurtma olish"). */
    about: z.string().trim().max(600).optional(),
    /** Nomlarni moslash uchun ro'yxatlar: magazinlar, mahsulotlar, xodimlar (qisqa matn). */
    context: z.string().max(8000).optional(),
    /** Shu gap bo'yicha bajarilgan qadamlar (chaqiruv + natija), tartib bilan. */
    steps: z.array(assistantStepSchema).max(5).default([]),
    /** Oldingi gaplar (qayta so'raganda — "qaysi Alisher?" → "Karimov"). */
    history: z
      .array(z.object({ role: z.enum(['user', 'model']), text: z.string().max(1500) }))
      .max(12)
      .default([]),
  })
  .refine((v) => Boolean(v.text) || Boolean(v.audio), { error: 'Gap yoki ovoz kerak' });
export type AssistantAsk = z.input<typeof assistantAskSchema>;

export const assistantReplySchema = z.object({
  /** Yordamchi eshitgan gap (to'g'rilangan holda). */
  heard: z.string(),
  /** Foydalanuvchiga qisqa javob yoki savol. */
  reply: z.string(),
  /** Bajarilishi kerak bo'lgan amallar (bo'sh — faqat javob yoki savol). */
  calls: z.array(assistantCallSchema).max(6),
});
export type AssistantReply = z.infer<typeof assistantReplySchema>;

/** SMY Control'dagi sinov: faqat gap yoki ovoz (namuna funksiyalar serverda). */
export const assistantTestSchema = z
  .object({
    lang: z.enum(['uz', 'uz-Cyrl', 'ru']).default('uz'),
    text: z.string().trim().min(1).max(1000).optional(),
    audio: z
      .object({
        mime: z.enum(ASSISTANT_AUDIO_MIME),
        data: z
          .string()
          .max(ASSISTANT_MAX_AUDIO_B64)
          .regex(/^[A-Za-z0-9+/]+=*$/, 'Ovoz noto‘g‘ri'),
      })
      .optional(),
    history: z
      .array(z.object({ role: z.enum(['user', 'model']), text: z.string().max(1500) }))
      .max(12)
      .default([]),
  })
  .refine((v) => Boolean(v.text) || Boolean(v.audio), { error: 'Gap yoki ovoz kerak' });
export type AssistantTest = z.input<typeof assistantTestSchema>;

/** Javob matnidan "ESHITDIM: ..." qatorini ajratadi. */
export function splitHeard(text: string): { heard: string; reply: string } {
  const lines = text.replace(/\r/g, '').split('\n');
  const i = lines.findIndex((l) => /^\s*\**\s*(ESHITDIM|ЭШИТДИМ|УСЛЫШАЛ)\s*\**\s*:/i.test(l));
  if (i < 0) return { heard: '', reply: text.trim() };
  const heard = (lines[i] ?? '').replace(/^\s*\**\s*[^:]+:\s*\**\s*/, '').trim();
  const reply = lines
    .filter((_, k) => k !== i)
    .join('\n')
    .trim();
  return { heard: heard.replace(/^["«“]|["»”]$/g, ''), reply };
}

/* ---------------------------------------------------------------- ovozli javob (TTS) */

export const ASSISTANT_SPEAK_PATH = '/connect/assistant/speak';

export const assistantSpeakSchema = z.object({
  /** Loyihadan: qaysi ilova (SMY'ning o'z sinovida — yo'q). */
  app: z.string().regex(ASSISTANT_APP_RE).optional(),
  lang: z.enum(['uz', 'uz-Cyrl', 'ru']).default('uz'),
  text: z.string().trim().min(1).max(500),
});
export type AssistantSpeak = z.input<typeof assistantSpeakSchema>;

/** 16-bit PCM (little-endian, mono), base64; `rate` — Hz. */
export const assistantSpeechSchema = z.object({
  rate: z.number().int(),
  data: z.string(),
});
export type AssistantSpeech = z.infer<typeof assistantSpeechSchema>;
