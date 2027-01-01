import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import * as s from '../../db/schema';
import { eq } from 'drizzle-orm';
import { AppError } from '../../lib/errors';
import { requireRole } from '../../plugins/auth';
import { KonkursService } from './service';

export interface KonkursRoutesOptions {
  konkurs: KonkursService | null;
}

const statusSchema = z.object({ configured: z.boolean(), url: z.string().nullable() });
/** Ruxsat etilgan yo'llar (boshqasi uzatilmaydi). */
const PATH_RE =
  /^\/(status|participants(\/\d{1,10}(\/status)?)?|photos\/\d{1,10}(\/retry)?|rejections|settings|bot(\/(webhook|test-channel|banner))?|broadcasts(\/\d{1,10}\/stop)?|prizes(\/\d{1,10}(\/image)?)?|logs|export\.csv|panel-users(\/\d{1,10}(\/logout)?)?|ai(\/test)?)$/;
const QUERY_RE = /^[A-Za-z0-9=&%._+@-]{0,300}$/;

/** K2: SMY Control → Konkurs oynasi. Faqat egasi (VENDOR). */
export const konkursRoutes: FastifyPluginCallbackZod<KonkursRoutesOptions> = (app, opts, done) => {
  const admin = requireRole('VENDOR');
  const svc = () => {
    if (!opts.konkurs) throw AppError.serviceUnavailable('Baza ulanmagan');
    return opts.konkurs;
  };

  app.get(
    '/konkurs/connection',
    { preHandler: admin, schema: { tags: ['konkurs'], response: { 200: statusSchema } } },
    () => svc().status(),
  );

  app.put(
    '/konkurs/connection',
    {
      preHandler: admin,
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        tags: ['konkurs'],
        body: z.object({
          url: z
            .url()
            .max(255)
            .startsWith('https://')
            .or(z.string().regex(/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/)),
          key: z.string().trim().min(32).max(200).nullable(),
        }),
        response: { 200: statusSchema },
      },
    },
    (req) => svc().save(req.body.url, req.body.key),
  );

  app.delete(
    '/konkurs/connection',
    { preHandler: admin, schema: { tags: ['konkurs'], response: { 200: statusSchema } } },
    async () => {
      await svc().clear();
      return svc().status();
    },
  );

  /** Yangi tasodifiy ulash kaliti (konkurs serverining SMY_KEY siga ham yoziladi). */
  app.post(
    '/konkurs/new-key',
    {
      preHandler: admin,
      schema: { tags: ['konkurs'], response: { 200: z.object({ key: z.string() }) } },
    },
    () => ({ key: KonkursService.newKey() }),
  );

  /** Proksi: /konkurs/api/<yo'l> → konkurs serverining /smy/v1/<yo'l>. */
  app.route({
    method: ['GET', 'POST', 'PUT', 'DELETE'],
    url: '/konkurs/api/*',
    preHandler: admin,
    config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
    bodyLimit: 8 * 1024 * 1024,
    handler: async (req, reply) => {
      const raw = (req.params as { '*': string })['*'];
      const qi = req.url.indexOf('?');
      const query = qi >= 0 ? req.url.slice(qi + 1) : '';
      const path = `/${raw}`;
      if (!PATH_RE.test(path) || !QUERY_RE.test(query)) throw AppError.notFound();
      const body =
        req.method === 'GET' || req.method === 'DELETE' || req.body === undefined
          ? ''
          : JSON.stringify(req.body);
      const auth = req.auth;
      let actor = 'SMY';
      if (auth && app.database) {
        const [u] = await app.database.db
          .select({ name: s.users.fullName })
          .from(s.users)
          .where(eq(s.users.id, auth.userId))
          .limit(1);
        actor = u?.name ?? 'SMY';
      }
      const res = await svc().forward(req.method, query ? `${path}?${query}` : path, body, actor);
      const type = res.headers.get('content-type') ?? 'application/octet-stream';
      const buf = Buffer.from(await res.arrayBuffer());
      void reply
        .code(res.status === 401 ? 502 : res.status)
        .header('cache-control', 'no-store')
        .type(type);
      const cd = res.headers.get('content-disposition');
      if (cd) void reply.header('content-disposition', cd);
      return reply.send(buf);
    },
  });

  done();
};
