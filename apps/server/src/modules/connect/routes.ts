import {
  CONNECT_HEADERS,
  CONNECT_MAX_BODY_BYTES,
  CONNECT_MAX_SKEW_MS,
  CONNECT_PATH,
  PROJECT_SLUG_RE,
  syncRequestSchema,
  syncResponseSchema,
} from '@smy/shared/connect';
import type { FastifyRequest } from 'fastify';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { AppError } from '../../lib/errors';
import { clientIp } from '../../lib/runtime';
import type { ProjectService } from '../projects/service';

export interface ConnectRoutesOptions {
  projects: ProjectService | null;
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
  done();
};
