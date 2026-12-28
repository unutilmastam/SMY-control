import {
  ASSISTANT_DEFAULT_DAILY_LIMIT,
  ASSISTANT_DEFAULT_MODEL,
  assistantSettingsUpdateSchema,
  type assistantAskSchema,
  splitHeard,
  type AssistantCall,
  type AssistantParam,
  type AssistantReply,
  type AssistantSpeech,
  type AssistantSettings,
  type AssistantSettingsUpdate,
  type AssistantTool,
} from '@smy/shared/assistant';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../../db/client';
import * as s from '../../db/schema';
import { AppError } from '../../lib/errors';
import type { SecretBox } from '../../lib/secret-box';

/**
 * S13: ovozli yordamchi — Google Gemini (bepul tarif). Kalit SMY Control → Sozlamalar dan
 * kiritiladi, `settings` jadvalida SecretBox bilan shifrlangan holda saqlanadi va hech qachon
 * qaytarilmaydi. Gemini'ga faqat gap/ovoz, funksiyalar ro'yxati va nomlar ro'yxati boradi.
 */
export const ASSISTANT_SETTINGS_KEY = 'assistant.gemini';
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const REQUEST_TIMEOUT_MS = 15_000;
/** Barcha urinishlar birga — telefon kutib qolmasin. */
const TOTAL_TIMEOUT_MS = 30_000;
/** Tanlangan model band bo'lsa — navbatdagi bepul modellar (yo'q bo'lsa 404 — o'tkazib yuboriladi). */
export const FALLBACK_MODELS = [
  'gemini-flash-lite-latest',
  'gemini-2.5-flash-lite',
  'gemini-flash-latest',
  'gemini-2.5-flash',
];
/** S13 birinchi versiyasining standart modeli — sekin; saqlangan bo'lsa yangi standartga almashtiriladi. */
const OLD_DEFAULT_MODEL = 'gemini-flash-latest';
/** Ovozli javob (TTS) modellari. */
export const TTS_MODELS = [
  'gemini-2.5-flash-preview-tts',
  'gemini-2.5-flash-tts',
  'gemini-2.5-pro-preview-tts',
];

const storedSchema = z.object({
  keyEnc: z.string(),
  model: z.string(),
  dailyLimit: z.number().int(),
});
type Stored = z.infer<typeof storedSchema>;

/** Gemini'ga HTTP so'rov (testlarda — soxta). */
export type AssistantFetch = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: string; signal: AbortSignal },
) => Promise<{ status: number; json: () => Promise<unknown> }>;

const defaultFetch: AssistantFetch = (url, init) => fetch(url, init);

/** Toshkent sanasi (YYYY-MM-DD) — kunlik hisob shu bo'yicha. */
const tashkentDay = (d: Date) => new Date(d.getTime() + 5 * 3600_000).toISOString().slice(0, 10);

const LANG_NAME: Record<string, string> = {
  uz: "o'zbek (lotin)",
  'uz-Cyrl': "o'zbek (kirill)",
  ru: 'rus',
};

function systemPrompt(about: string | undefined, lang: string, context: string | undefined) {
  return [
    `Sen ${about ? `"${about}"` : 'biznes ilovasi'}dagi ovozli yordamchisan.`,
    "Foydalanuvchi o'zbek (lotin yoki kirill), rus yoki aralash tilda, shevada, xato va chala gapirishi mumkin;",
    "ovoz matnga noto'g'ri o'girilgan bo'lishi ham mumkin. Uning NIMA DEMOQCHI ekanini tushun va mos funksiyani chaqir.",
    "Ism, magazin, mahsulot nomlarini KONTEKST ro'yxatidagi eng yaqin (o'xshash talaffuzli) nomga moslashtir va funksiyaga ro'yxatdagi aniq nomni ber.",
    "Ism KONTEKSTda bir nechta odamga mos kelsa (masalan ikkita Alisher) yoki muhim ma'lumot (masalan miqdor) yetishmasa — funksiya CHAQIRMA, qaysi biri ekanini qisqa so'ra (variantlarni ayt).",
    "Ro'yxatda yo'q narsani o'ylab topma. Hech bir funksiya mos kelmasa — buni qisqa ayt.",
    'Raqamlarni (ming, million, "yarim", "bir yarim") butun songa aylantir.',
    `Javobni ${LANG_NAME[lang] ?? "o'zbek"} tilida, 1–2 qisqa gapda yoz.`,
    "Javob matnining BIRINCHI qatori doim: 'ESHITDIM: <foydalanuvchi gapining to'g'rilangan matni>'. Keyingi qatorda — juda qisqa javob (u ovoz bilan o'qiladi).",
    'Funksiya chaqirganda ham shu ikki qatorli matnni albatta yoz (masalan: "Nur market qarzini ochyapman").',
    "Funksiya natijasi (functionResponse) kelsa — undagi haqiqiy raqamlar bilan javob ber yoki kerak bo'lsa keyingi funksiyani chaqir. Ma'lumotni hech qachon o'ylab topma.",
    "Natijada xato (error) bo'lsa — sababini qisqa ayt (masalan: huquq yo'q, topilmadi).",
    context ? `\nKONTEKST:\n${context}` : '',
  ].join('\n');
}

/** Gemini funksiya parametrlari — turlar katta harfda (OpenAPI to'plami). */
function toGeminiParam(p: AssistantParam): Record<string, unknown> {
  const out: Record<string, unknown> = { type: p.type.toUpperCase() };
  if (p.description) out.description = p.description;
  if (p.enum) out.enum = p.enum;
  if (p.items) out.items = toGeminiParam(p.items);
  if (p.properties) {
    out.properties = Object.fromEntries(
      Object.entries(p.properties).map(([k, v]) => [k, toGeminiParam(v)]),
    );
  }
  if (p.required) out.required = p.required;
  return out;
}

const geminiReplySchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z
              .array(
                z.object({
                  text: z.string().optional(),
                  thought: z.boolean().optional(),
                  functionCall: z
                    .object({
                      name: z.string(),
                      args: z.record(z.string(), z.unknown()).optional(),
                    })
                    .optional(),
                  thoughtSignature: z.string().optional(),
                }),
              )
              .default([]),
          })
          .optional(),
      }),
    )
    .default([]),
});

type AskInput = Omit<z.output<typeof assistantAskSchema>, 'app'>;

export class AssistantService {
  /** Bugungi so'rovlar: loyiha → soni (jarayon qayta ishga tushsa — noldan). */
  private usage = new Map<string, number>();
  private usageDay = '';

  constructor(
    private readonly db: Db,
    private readonly box: SecretBox | null,
    private readonly http: AssistantFetch = defaultFetch,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private async load(): Promise<Stored | null> {
    const [row] = await this.db
      .select({ value: s.settings.value })
      .from(s.settings)
      .where(eq(s.settings.key, ASSISTANT_SETTINGS_KEY))
      .limit(1);
    const parsed = storedSchema.safeParse(row?.value);
    return parsed.success ? parsed.data : null;
  }

  private todayUsage(): Map<string, number> {
    const day = tashkentDay(this.now());
    if (day !== this.usageDay) {
      this.usageDay = day;
      this.usage = new Map();
    }
    return this.usage;
  }

  async status(): Promise<AssistantSettings> {
    const st = await this.load();
    const key = st && this.box ? this.box.open(st.keyEnc) : null;
    return {
      configured: Boolean(key),
      canStore: this.box !== null,
      keyTail: key ? `…${key.slice(-4)}` : null,
      model: modelsFor(st?.model ?? ASSISTANT_DEFAULT_MODEL)[0] ?? ASSISTANT_DEFAULT_MODEL,
      dailyLimit: st?.dailyLimit ?? ASSISTANT_DEFAULT_DAILY_LIMIT,
      usage: [...this.todayUsage()].map(([slug, count]) => ({ slug, count })),
    };
  }

  async save(input: AssistantSettingsUpdate): Promise<AssistantSettings> {
    const box = this.box;
    if (!box) {
      throw AppError.serviceUnavailable('Serverda shifrlash kaliti yo‘q (SETTINGS_ENCRYPTION_KEY)');
    }
    const body = assistantSettingsUpdateSchema.parse(input);
    const prev = await this.load();
    const keyEnc = body.apiKey ? box.seal(body.apiKey) : prev?.keyEnc;
    if (!keyEnc) throw AppError.badRequest('Gemini kalitini kiriting', { field: 'apiKey' });
    const value: Stored = { keyEnc, model: body.model, dailyLimit: body.dailyLimit };
    await this.db
      .insert(s.settings)
      .values({ key: ASSISTANT_SETTINGS_KEY, value })
      .onDuplicateKeyUpdate({ set: { value } });
    return this.status();
  }

  async clear(): Promise<AssistantSettings> {
    await this.db.delete(s.settings).where(eq(s.settings.key, ASSISTANT_SETTINGS_KEY));
    return this.status();
  }

  /** Gapni tushunib, qaysi funksiya chaqirilishini qaytaradi. `slug` — kunlik hisob uchun. */
  async ask(slug: string, req: AskInput): Promise<AssistantReply> {
    const st = await this.load();
    const key = st && this.box ? this.box.open(st.keyEnc) : null;
    if (!st || !key) {
      throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Ovozli yordamchi hali sozlanmagan', {
        reason: 'ASSISTANT_NOT_CONFIGURED',
      });
    }
    const usage = this.todayUsage();
    const used = usage.get(slug) ?? 0;
    if (used >= st.dailyLimit) {
      throw new AppError(429, 'RATE_LIMITED', 'Bugungi so‘rovlar chegarasi tugadi', {
        reason: 'ASSISTANT_DAILY_LIMIT',
        limit: st.dailyLimit,
      });
    }
    usage.set(slug, used + 1);

    const userParts: Record<string, unknown>[] = [];
    if (req.audio)
      userParts.push({ inlineData: { mimeType: req.audio.mime, data: req.audio.data } });
    if (req.text) userParts.push({ text: req.text });
    const body = {
      systemInstruction: { parts: [{ text: systemPrompt(req.about, req.lang, req.context) }] },
      contents: [
        ...req.history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })),
        { role: 'user', parts: userParts },
        ...req.steps.flatMap((st) => [
          {
            role: 'model',
            parts: st.calls.map((c) => ({
              functionCall: { name: c.name, args: c.args },
              ...(c.sig ? { thoughtSignature: c.sig } : {}),
            })),
          },
          {
            role: 'user',
            parts: st.results.map((r) => ({
              functionResponse: { name: r.name, response: { result: r.result ?? null } },
            })),
          },
        ]),
      ],
      ...(req.tools.length
        ? {
            tools: [
              {
                functionDeclarations: req.tools.map((t: AssistantTool) => ({
                  name: t.name,
                  description: t.description,
                  ...(t.parameters ? { parameters: toGeminiParam(t.parameters) } : {}),
                })),
              },
            ],
            toolConfig: { functionCallingConfig: { mode: 'AUTO' } },
          }
        : {}),
      generationConfig: { temperature: 0.2 },
    };

    const json = await this.post(key, modelsFor(st.model), (thinking) => ({
      ...body,
      // tez javob: "o'ylash" o'chiq (model qo'llamasa — o'sha model o'ylashsiz qayta so'raladi)
      generationConfig: thinking
        ? body.generationConfig
        : { ...body.generationConfig, thinkingConfig: { thinkingBudget: 0 } },
    }));

    const parsed = geminiReplySchema.safeParse(json);
    const parts = parsed.success ? (parsed.data.candidates[0]?.content?.parts ?? []) : [];
    const text = parts
      .filter((p) => p.text && !p.thought)
      .map((p) => p.text)
      .join('\n');
    const calls: AssistantCall[] = parts
      .flatMap((p) => (p.functionCall ? [{ ...p.functionCall, sig: p.thoughtSignature }] : []))
      .filter((c) => req.tools.some((t) => t.name === c.name))
      .slice(0, 6)
      .map((c) => ({ name: c.name, args: c.args ?? {}, ...(c.sig ? { sig: c.sig } : {}) }));
    const { heard, reply } = splitHeard(text);
    return { heard: heard || (req.text ?? ''), reply, calls };
  }

  /**
   * Javob matnini ovozga aylantiradi (Gemini TTS, 24 kHz PCM). Ilova uni darhol o'qib beradi.
   * Kunlik chegaraga kirmaydi (alohida, qisqa so'rov), lekin kalit va loyiha tekshiriladi.
   */
  async speak(text: string, lang: string): Promise<AssistantSpeech> {
    const st = await this.load();
    const key = st && this.box ? this.box.open(st.keyEnc) : null;
    if (!st || !key) {
      throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Ovozli yordamchi hali sozlanmagan', {
        reason: 'ASSISTANT_NOT_CONFIGURED',
      });
    }
    const how =
      lang === 'ru'
        ? 'Скажи дружелюбно и быстро, по-русски'
        : "O'zbek tilida, do'stona va tez, tabiiy ohangda ayt";
    const json = await this.post(key, TTS_MODELS, () => ({
      contents: [{ role: 'user', parts: [{ text: `${how}: ${text}` }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
      },
    }));
    const p = ttsReplySchema.safeParse(json);
    const data = p.success
      ? p.data.candidates[0]?.content?.parts.find((x) => x.inlineData)?.inlineData
      : undefined;
    if (!data) throw AppError.serviceUnavailable('Ovoz yaratilmadi');
    const rate = /rate=(\d+)/.exec(data.mimeType)?.[1];
    return { rate: rate ? Number(rate) : 24_000, data: data.data };
  }

  /**
   * Gemini'ga so'rov: band (503), chegara (429) yoki model yo'q (404) bo'lsa — keyingi modelga o'tadi.
   * 400 (kalitdan boshqa sabab) — o'sha model "o'ylash" sozlamasisiz bir marta qayta so'raladi.
   */
  private async post(
    key: string,
    models: readonly string[],
    build: (thinking: boolean) => Record<string, unknown>,
  ): Promise<unknown> {
    const started = Date.now();
    let json: unknown = null;
    let lastStatus = 0;
    for (let i = 0; i < models.length; i++) {
      const model = models[i] ?? '';
      for (const thinking of [false, true]) {
        const left = TOTAL_TIMEOUT_MS - (Date.now() - started);
        if (left < 3_000) break;
        let res: Awaited<ReturnType<AssistantFetch>>;
        try {
          res = await this.http(
            `${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`,
            {
              method: 'POST',
              headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
              body: JSON.stringify(build(thinking)),
              signal: AbortSignal.timeout(Math.min(REQUEST_TIMEOUT_MS, left)),
            },
          );
        } catch {
          lastStatus = 504;
          break;
        }
        json = await res.json().catch(() => null);
        lastStatus = res.status;
        if (res.status === 200) return json;
        if (res.status === 401 || res.status === 403) throw geminiError(res.status, json);
        if (res.status === 400) {
          if (isKeyError(json)) throw geminiError(res.status, json);
          continue; // o'ylash sozlamasisiz qayta
        }
        break; // 404, 429, 5xx — keyingi model
      }
      if (lastStatus === 503 && i === 0) await new Promise((r) => setTimeout(r, 400));
    }
    if (lastStatus === 504 || lastStatus === 0) {
      throw AppError.serviceUnavailable('Gemini javob bermadi — keyinroq urinib ko‘ring');
    }
    throw geminiError(lastStatus, json);
  }
}

/** Tanlangan model birinchi, keyin zaxiralar. Eski standart (sekin, "o'ylaydigan") — yangisiga. */
function modelsFor(chosen: string): string[] {
  const first = chosen === OLD_DEFAULT_MODEL ? ASSISTANT_DEFAULT_MODEL : chosen;
  return [first, ...FALLBACK_MODELS.filter((m) => m !== first)];
}

function isKeyError(json: unknown): boolean {
  const e = z.object({ error: z.object({ message: z.string() }) }).safeParse(json);
  return e.success && /api key/i.test(e.data.error.message);
}

const ttsReplySchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z
              .array(
                z.object({
                  inlineData: z.object({ mimeType: z.string(), data: z.string() }).optional(),
                }),
              )
              .default([]),
          })
          .optional(),
      }),
    )
    .default([]),
});

function geminiError(status: number, json: unknown): AppError {
  const e = z.object({ error: z.object({ message: z.string() }) }).safeParse(json);
  const msg = e.success ? e.data.error.message : '';
  if (status === 400 && /api key/i.test(msg)) {
    return AppError.badRequest('Gemini kaliti noto‘g‘ri — SMY Sozlamalarda tekshiring', {
      reason: 'ASSISTANT_BAD_KEY',
    });
  }
  if (status === 403) {
    return AppError.badRequest('Gemini kaliti rad etildi — SMY Sozlamalarda tekshiring', {
      reason: 'ASSISTANT_BAD_KEY',
    });
  }
  if (status === 404) {
    return AppError.badRequest('Gemini modeli topilmadi — model nomini tekshiring', {
      reason: 'ASSISTANT_BAD_MODEL',
    });
  }
  if (status === 429) {
    return new AppError(429, 'RATE_LIMITED', 'Gemini bepul chegarasi tugadi — birozdan keyin', {
      reason: 'ASSISTANT_QUOTA',
    });
  }
  if (status >= 500) {
    return AppError.serviceUnavailable(
      'Gemini hozir band — bir daqiqadan keyin qayta urinib ko‘ring',
    );
  }
  return AppError.serviceUnavailable(`Gemini xatosi (${String(status)}): ${msg.slice(0, 160)}`);
}
