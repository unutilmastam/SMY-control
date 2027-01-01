import {
  CONNECT_HEADERS,
  CONNECT_MAX_BODY_BYTES,
  CONNECT_MAX_SKEW_MS,
  CONNECT_PATH,
  KONKURS_CONNECT_MAX_BODY_BYTES,
  KONKURS_CONNECT_PATH,
  PROJECT_SLUG_RE,
  konkursConnectRequestSchema,
  syncRequestSchema,
  syncResponseSchema,
} from '@smy/shared/connect';
import {
  ASSISTANT_MAX_BODY_BYTES,
  ASSISTANT_PATH,
  ASSISTANT_SPEAK_PATH,
  assistantAskSchema,
  assistantReplySchema,
  assistantSpeakSchema,
  assistantSpeechSchema,
} from '@smy/shared/assistant';
import { setupControlsSchema } from '@smy/shared';
import type { FastifyRequest } from 'fastify';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { AppError } from '../../lib/errors';
import { clientIp } from '../../lib/runtime';
import type { AssistantService } from '../assistant/service';
import type { KonkursService } from '../konkurs/service';
import type { ProjectService } from '../projects/service';

export interface ConnectRoutesOptions {
  projects: ProjectService | null;
  assistant?: AssistantService | null;
  konkurs?: KonkursService | null;
  now?: () => number;
}

declare module 'fastify' {
  interface FastifyRequest {
    rawBody?: string;
  }
}

/** `hex(HMAC-SHA256(kalit, "${time}.${body}"))` — loyiha tomoni ham shunday hisoblaydi. */
export function connectSignature(key: string, time: string, body: string): string {
  return createHmac('sha256', key).update(`${time}.${body}`).digest('hex');
}

function header(req: FastifyRequest, name: string): string | null {
  const v = req.headers[name];
  return typeof v === 'string' ? v : null;
}

/**
 * POST /api/v1/connect/sync — loyiha (masalan BARFF) SMY bilan bog'lanadi (docs/PROTOKOL.md).
 * Foydalanuvchi tokeni yo'q: so'rov loyihaning ulash kaliti bilan imzolanadi (HMAC). Xato javob
 * hech qachon sababini oshkor qilmaydi ("imzo noto'g'ri" / "loyiha yo'q" — bir xil 401).
 */
export const connectRoutes: FastifyPluginCallbackZod<ConnectRoutesOptions> = (app, opts, done) => {
  const now = opts.now ?? Date.now;
  // Imzo tananing aynan o'zi bo'yicha — JSON'ni matn sifatida olib, keyin o'zimiz o'qiymiz.
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser(
    'application/json',
    { parseAs: 'string', bodyLimit: CONNECT_MAX_BODY_BYTES },
    (req, body, cb) => {
      const text = typeof body === 'string' ? body : body.toString('utf8');
      req.rawBody = text;
      try {
        cb(null, JSON.parse(text));
      } catch {
        cb(AppError.badRequest('JSON noto‘g‘ri'), undefined);
      }
    },
  );

  app.post(
    CONNECT_PATH,
    {
      bodyLimit: CONNECT_MAX_BODY_BYTES,
      schema: { tags: ['connect'], response: { 200: syncResponseSchema } },
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      void reply.header('cache-control', 'no-store');
      const projects = opts.projects;
      if (!projects) throw AppError.serviceUnavailable();
      const denied = () => AppError.unauthorized('Ulanish rad etildi');

      const slug = header(req, CONNECT_HEADERS.project);
      const time = header(req, CONNECT_HEADERS.time);
      const signature = header(req, CONNECT_HEADERS.signature);
      if (!slug || !PROJECT_SLUG_RE.test(slug) || !time || !/^\d{13}$/.test(time)) throw denied();
      if (!signature || !/^[0-9a-f]{64}$/.test(signature)) throw denied();
      const nonce = Number(time);
      if (Math.abs(now() - nonce) > CONNECT_MAX_SKEW_MS) {
        throw new AppError(401, 'UNAUTHORIZED', 'Soat farqi katta — server vaqtini tekshiring', {
          reason: 'CLOCK_SKEW',
          serverTime: new Date(now()).toISOString(),
        });
      }

      const row = await projects.get(slug).catch(() => null);
      const key = row ? projects.connectKeyOf(row) : null;
      const expected = Buffer.from(connectSignature(key ?? 'x', time, req.rawBody ?? ''), 'hex');
      const given = Buffer.from(signature, 'hex');
      const valid = timingSafeEqual(expected, given);
      if (!row || !key || !valid) {
        req.log.warn({ slug }, 'connect: rad etildi');
        throw denied();
      }
      // Eski (yoki takroriy) so'rov — oldingisidan keyin bo'lishi shart.
      if (nonce <= row.lastNonce) throw denied();

      const body = syncRequestSchema.safeParse(req.body);
      if (!body.success) {
        throw AppError.badRequest('Hisobot formati noto‘g‘ri', {
          issues: body.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`),
        });
      }
      return projects.acceptSync(row, nonce, body.data, clientIp(req));
    },
  );

  /*
   * S13: POST /api/v1/connect/assistant — loyiha ilovasidagi ovozli yordamchi. Imzo sync bilan bir xil,
   * lekin `lastNonce` ga tegmaydi (sync bilan bir vaqtda kelishi mumkin): takror — imzo xotirasi bilan.
   */
  const seen = new Map<string, number>();
  /** Imzo, vaqt, takror va ilova ruxsatini tekshiradi; loyiha slug'ini qaytaradi. */
  /** Imzo, vaqt va takrorni tekshiradi (lastNonce ga tegmaydi); loyiha yozuvini qaytaradi. */
  const verifySigned = async (req: FastifyRequest, what: string) => {
    const projects = opts.projects;
    if (!projects) throw AppError.serviceUnavailable();
    const denied = () => AppError.unauthorized('Ulanish rad etildi');
    const slug = header(req, CONNECT_HEADERS.project);
    const time = header(req, CONNECT_HEADERS.time);
    const signature = header(req, CONNECT_HEADERS.signature);
    if (!slug || !PROJECT_SLUG_RE.test(slug) || !time || !/^\d{13}$/.test(time)) throw denied();
    if (!signature || !/^[0-9a-f]{64}$/.test(signature)) throw denied();
    const at = now();
    if (Math.abs(at - Number(time)) > CONNECT_MAX_SKEW_MS) throw denied();
    for (const [k, exp] of seen) if (exp < at) seen.delete(k);
    if (seen.has(signature)) throw denied();

    const row = await projects.get(slug).catch(() => null);
    const key = row ? projects.connectKeyOf(row) : null;
    const expected = Buffer.from(connectSignature(key ?? 'x', time, req.rawBody ?? ''), 'hex');
    const valid = timingSafeEqual(expected, Buffer.from(signature, 'hex'));
    if (!row || !key || !valid) {
      req.log.warn({ slug }, `connect/${what}: rad etildi`);
      throw denied();
    }
    seen.set(signature, at + CONNECT_MAX_SKEW_MS * 2);
    return { slug, row };
  };
  const verifyAssistant = async (req: FastifyRequest, appId: string | undefined) => {
    if (!opts.assistant) throw AppError.serviceUnavailable();
    const { slug, row } = await verifySigned(req, 'assistant');
    const controls = setupControlsSchema.safeParse(row.setupControls);
    const apps = controls.success ? controls.data.assistantApps : [];
    if (!appId || !apps.includes(appId)) {
      throw new AppError(403, 'FORBIDDEN', 'Bu ilovada ovozli yordamchi yoqilmagan', {
        reason: 'ASSISTANT_OFF',
      });
    }
    return { slug, assistant: opts.assistant };
  };
  const parse = <T>(
    r:
      | { success: true; data: T }
      | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } },
  ): T => {
    if (!r.success) {
      throw AppError.badRequest('So‘rov formati noto‘g‘ri', {
        issues: r.error.issues
          .slice(0, 5)
          .map((i) => `${i.path.map(String).join('.')}: ${i.message}`),
      });
    }
    return r.data;
  };

  /*
   * S13: POST /api/v1/connect/assistant — loyiha ilovasidagi ovozli yordamchi. Imzo sync bilan bir xil,
   * lekin `lastNonce` ga tegmaydi (sync bilan bir vaqtda kelishi mumkin): takror — imzo xotirasi bilan.
   */
  app.post(
    ASSISTANT_PATH,
    {
      bodyLimit: ASSISTANT_MAX_BODY_BYTES,
      schema: { tags: ['connect'], response: { 200: assistantReplySchema } },
      config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      void reply.header('cache-control', 'no-store');
      const raw = req.body as { app?: unknown } | null;
      const { slug, assistant } = await verifyAssistant(
        req,
        typeof raw?.app === 'string' ? raw.app : undefined,
      );
      return assistant.ask(slug, parse(assistantAskSchema.safeParse(req.body)));
    },
  );

  /** S13: javobni ovozga aylantirish — o'sha imzo va ruxsat bilan. */
  app.post(
    ASSISTANT_SPEAK_PATH,
    {
      schema: { tags: ['connect'], response: { 200: assistantSpeechSchema } },
      config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      void reply.header('cache-control', 'no-store');
      const raw = req.body as { app?: unknown } | null;
      const { assistant } = await verifyAssistant(
        req,
        typeof raw?.app === 'string' ? raw.app : undefined,
      );
      const body = parse(assistantSpeakSchema.safeParse(req.body));
      return assistant.speak(body.text, body.lang);
    },
  );

  /*
   * S22: POST /api/v1/connect/konkurs — loyiha admin ilovasi konkurs ishtirokchilarini ko'radi.
   * Faqat SMY'da shu loyiha uchun "Admin ilovasiga chiqarish" yoqilgan bo'lsa: o'qish yo'llari va sovg'alar (K14).
   */
  app.post(
    KONKURS_CONNECT_PATH,
    {
      bodyLimit: KONKURS_CONNECT_MAX_BODY_BYTES,
      config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      void reply.header('cache-control', 'no-store');
      const konkurs = opts.konkurs;
      if (!konkurs) throw AppError.serviceUnavailable();
      const { row } = await verifySigned(req, 'konkurs');
      const controls = setupControlsSchema.safeParse(row.setupControls);
      if (!controls.success || !controls.data.konkurs) {
        throw new AppError(403, 'FORBIDDEN', 'Konkurs bu loyihaga ochilmagan', {
          reason: 'KONKURS_OFF',
        });
      }
      const body = parse(konkursConnectRequestSchema.safeParse(req.body));
      const res = await konkurs.forward(
        body.method,
        body.path,
        body.body === undefined ? '' : JSON.stringify(body.body),
        `${row.slug}: ${body.actor}`.slice(0, 60),
      );
      const type = res.headers.get('content-type') ?? 'application/octet-stream';
      const buf = Buffer.from(await res.arrayBuffer());
      return reply
        .code(res.status === 401 ? 502 : res.status)
        .type(type)
        .send(buf);
    },
  );
  done();
};
