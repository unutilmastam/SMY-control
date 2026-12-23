import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { APP_VERSION } from '../../config';
import { lifecycleInfo } from '../../lib/lifecycle';

const healthSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  db: z.enum(['ok', 'down', 'not_configured']),
  version: z.string(),
  uptime: z.number().int().nonnegative(),
  /** B104: jarayon xotirasi (MB) va oldingi jarayon qanday to'xtagani (diagnostika). */
  rssMb: z.number().int().nonnegative().optional(),
  prev: z
    .object({ lived: z.number(), rssMb: z.number(), end: z.string(), at: z.string() })
    .nullable()
    .optional(),
});

/** GET /api/v1/health — monitoring (UptimeRobot), deploy tekshiruvi (docs/07 §5). */
export const healthRoutes: FastifyPluginCallbackZod = (app, _opts, done) => {
  app.get(
    '/health',
    {
      schema: {
        tags: ['system'],
        summary: 'Tizim holati',
        response: { 200: healthSchema, 503: healthSchema },
      },
    },
    async (_req, reply) => {
      const db = app.database ? ((await app.database.ping()) ? 'ok' : 'down') : 'not_configured';
      const payload = {
        status: db === 'down' ? ('degraded' as const) : ('ok' as const),
        db,
        version: APP_VERSION,
        uptime: Math.floor(process.uptime()),
        rssMb: lifecycleInfo().rssMb,
        prev: lifecycleInfo().previous,
      } as const;
      return reply.status(db === 'down' ? 503 : 200).send(payload);
    },
  );
  done();
};
