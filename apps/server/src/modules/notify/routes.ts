import {
  notificationListSchema,
  notificationQuerySchema,
  notificationsReadSchema,
  pushConfigSchema,
  pushSubscribeSchema,
  pushUnsubscribeSchema,
} from '@smy/shared';
import { and, desc, eq, inArray, isNull, lt } from 'drizzle-orm';
import { monitorSchema, pushTestResultSchema } from '@smy/shared/control';
import type { FastifyRequest } from 'fastify';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import * as s from '../../db/schema';
import { AppError } from '../../lib/errors';
import { requireAuth, requireRole } from '../../plugins/auth';
import { uptimePercent, type ProjectMonitor } from './monitor';
import type { Notifier } from './service';

export interface NotifyRoutesOptions {
  notifier: Notifier | null;
  monitor: ProjectMonitor | null;
}

const okSchema = z.object({ ok: z.literal(true) });

function db(req: FastifyRequest) {
  const database = req.server.database;
  if (!database) throw AppError.serviceUnavailable();
  return database.db;
}

/** S3: ilova ichidagi bildirishnomalar, web-push obunasi, loyihalar monitoringi. */
export const notifyRoutes: FastifyPluginCallbackZod<NotifyRoutesOptions> = (app, opts, done) => {
  const auth = requireAuth({ allowPasswordChange: true });
  const owner = requireRole('VENDOR');

  app.get(
    '/notifications',
    {
      preHandler: auth,
      schema: { querystring: notificationQuerySchema, response: { 200: notificationListSchema } },
    },
    async (req) => {
      const userId = req.auth?.userId ?? 0;
      const d = db(req);
      const rows = await d
        .select()
        .from(s.notifications)
        .where(
          and(
            eq(s.notifications.userId, userId),
            req.query.before ? lt(s.notifications.id, req.query.before) : undefined,
          ),
        )
        .orderBy(desc(s.notifications.id))
        .limit(req.query.limit);
      const unread = opts.notifier ? await opts.notifier.unreadCount(userId) : 0;
      return {
        unread,
        items: rows.map((r) => ({
          id: r.id,
          type: r.type,
          title: r.title,
          body: r.body,
          orderId: null,
          link: r.link,
          readAt: r.readAt?.toISOString() ?? null,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  );

  app.post(
    '/notifications/read',
    { preHandler: auth, schema: { body: notificationsReadSchema, response: { 200: okSchema } } },
    async (req) => {
      const userId = req.auth?.userId ?? 0;
      const body = req.body;
      await db(req)
        .update(s.notifications)
        .set({ readAt: new Date() })
        .where(
          and(
            eq(s.notifications.userId, userId),
            isNull(s.notifications.readAt),
            'ids' in body ? inArray(s.notifications.id, body.ids) : undefined,
          ),
        );
      return { ok: true as const };
    },
  );

  app.delete(
    '/notifications',
    { preHandler: auth, schema: { response: { 200: okSchema } } },
    async (req) => {
      await db(req)
        .delete(s.notifications)
        .where(eq(s.notifications.userId, req.auth?.userId ?? 0));
      return { ok: true as const };
    },
  );

  app.get(
    '/push/config',
    { preHandler: auth, schema: { response: { 200: pushConfigSchema } } },
    () => Promise.resolve({ publicKey: opts.notifier?.pushKey ?? null }),
  );

  app.post(
    '/push/subscribe',
    {
      preHandler: auth,
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
      schema: { body: pushSubscribeSchema, response: { 200: okSchema } },
    },
    async (req) => {
      const userId = req.auth?.userId ?? 0;
      const { endpoint, keys } = req.body;
      const ua = req.headers['user-agent']?.slice(0, 255) ?? null;
      await db(req)
        .insert(s.pushSubscriptions)
        .values({ userId, endpoint, p256dh: keys.p256dh, auth: keys.auth, userAgent: ua })
        .onDuplicateKeyUpdate({
          set: { userId, p256dh: keys.p256dh, auth: keys.auth, userAgent: ua },
        });
      return { ok: true as const };
    },
  );

  app.delete(
    '/push/subscribe',
    { preHandler: auth, schema: { body: pushUnsubscribeSchema, response: { 200: okSchema } } },
    async (req) => {
      await db(req)
        .delete(s.pushSubscriptions)
        .where(
          and(
            eq(s.pushSubscriptions.userId, req.auth?.userId ?? 0),
            eq(s.pushSubscriptions.endpoint, req.body.endpoint),
          ),
        );
      return { ok: true as const };
    },
  );

  /** Sinov: ilova ichida + push (natijada nechta qurilmaga yetdi). */
  app.post(
    '/push/test',
    {
      preHandler: auth,
      config: { rateLimit: { max: 6, timeWindow: '1 minute' } },
      schema: { response: { 200: pushTestResultSchema } },
    },
    async (req) => {
      const n = opts.notifier;
      if (!n) throw AppError.serviceUnavailable();
      const input = {
        type: 'TEST' as const,
        title: 'Sinov bildirishnomasi',
        body: 'Push ishlayapti — muhim hodisalar shu tarzda keladi.',
        link: '/notifications',
      };
      const userId = req.auth?.userId ?? 0;
      await db(req)
        .insert(s.notifications)
        .values({ userId, ...input });
      return { devices: await n.sendPush(userId, input) };
    },
  );

  app.get(
    '/monitor',
    { preHandler: owner, schema: { response: { 200: monitorSchema } } },
    async () => {
      const m = opts.monitor;
      if (!m) throw AppError.serviceUnavailable();
      const st = await m.state();
      return {
        lastRunAt: st.lastRunAt,
        items: Object.entries(st.projects).map(([slug, p]) => ({
          slug,
          up: p.up,
          checkedAt: p.checkedAt,
          ms: p.ms,
          error: p.error,
          uptime: uptimePercent(p),
          history: p.history.slice(-48).map(([, ms]) => ms),
        })),
      };
    },
  );

  app.post(
    '/monitor/run',
    {
      preHandler: owner,
      config: { rateLimit: { max: 6, timeWindow: '1 minute' } },
      schema: { response: { 200: okSchema } },
    },
    async () => {
      if (!opts.monitor) throw AppError.serviceUnavailable();
      await opts.monitor.maybeRun(true);
      return { ok: true as const };
    },
  );

  done();
};
