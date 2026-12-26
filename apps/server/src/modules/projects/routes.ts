import {
  appAboutSchema,
  createProjectSchema,
  designPolicySchema,
  extendSubscriptionSchema,
  lockSubscriptionSchema,
  projectConnectSchema,
  projectListSchema,
  projectSummarySchema,
  regionSettingsSchema,
  resetKeyCreatedSchema,
  setupControlsSchema,
  subscriptionNavSchema,
  subscriptionPaymentListSchema,
  updateAppAboutSchema,
  updateProjectSchema,
  updateSubscriptionSchema,
  vendorHealthSchema,
  vendorRegionSchema,
  vendorSetupControlsSchema,
  vendorSubscriptionSchema,
  vendorUsageSchema,
} from '@smy/shared';
import { projectSlugSchema } from '@smy/shared/connect';
import { vendorSystemSchema } from '@smy/shared/vendor-system';
import type { FastifyRequest } from 'fastify';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { AppError } from '../../lib/errors';
import { clientIp } from '../../lib/runtime';
import { requireRole } from '../../plugins/auth';
import type { Actor, ProjectRow, ProjectService } from './service';

export interface ProjectRoutesOptions {
  projects: ProjectService | null;
  /** SMY'ning tashqi manzili (loyiha `.env` iga yoziladi). */
  appUrl: string;
}

const params = z.object({ project: projectSlugSchema });
const noStore = (reply: { header: (k: string, v: string) => unknown }) => {
  reply.header('cache-control', 'no-store');
};

function actor(req: FastifyRequest): Actor {
  if (!req.auth) throw AppError.unauthorized();
  return { userId: req.auth.userId, ip: clientIp(req) };
}

function you(req: FastifyRequest) {
  return { ip: clientIp(req), host: req.hostname };
}

/**
 * SMY Control boshqaruvi (faqat VENDOR). Loyihaga tegishli hamma narsa `/vendor/p/:project/...`.
 */
export const projectRoutes: FastifyPluginCallbackZod<ProjectRoutesOptions> = (app, opts, done) => {
  const svc = () => {
    if (!opts.projects) throw AppError.serviceUnavailable();
    return opts.projects;
  };
  const vendor = requireRole('VENDOR');
  const connectInfo = (row: ProjectRow, connectKey: string | null) => ({
    slug: row.slug,
    smyUrl: opts.appUrl,
    publicKey: svc().publicKey,
    connectKey,
    lastSyncAt: row.lastSyncAt?.toISOString() ?? null,
    lastSyncIp: row.lastSyncIp,
    appVersion: row.appVersion,
    online: svc().online(row),
  });

  app.addHook('onSend', async (_req, reply) => {
    noStore(reply);
  });

  app.get(
    '/vendor/projects',
    { preHandler: vendor, schema: { tags: ['vendor'], response: { 200: projectListSchema } } },
    async () => ({ items: await svc().list() }),
  );

  app.post(
    '/vendor/projects',
    {
      preHandler: vendor,
      schema: {
        tags: ['vendor'],
        summary: 'Yangi loyiha (ulash kaliti faqat shu javobda ko‘rinadi)',
        body: createProjectSchema,
        response: { 201: projectConnectSchema },
      },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      const { row, connectKey } = await svc().create(req.body, actor(req));
      return reply.code(201).send(connectInfo(row, connectKey));
    },
  );

  app.patch(
    '/vendor/p/:project',
    {
      preHandler: vendor,
      schema: {
        tags: ['vendor'],
        params,
        body: updateProjectSchema,
        response: { 200: projectSummarySchema },
      },
    },
    async (req) => {
      const out = await svc().update(req.params.project, req.body, actor(req));
      // S3: manzil o'zgardi — monitoring yangidan boshlanadi va darhol tekshiriladi.
      if (req.body.url !== undefined && app.monitor) {
        await app.monitor.forget(req.params.project);
        await app.monitor.maybeRun(true);
      }
      return out;
    },
  );

  app.get(
    '/vendor/p/:project/connect',
    {
      preHandler: vendor,
      schema: { tags: ['vendor'], params, response: { 200: projectConnectSchema } },
    },
    async (req) => connectInfo(await svc().get(req.params.project), null),
  );

  app.post(
    '/vendor/p/:project/connect/key',
    {
      preHandler: vendor,
      schema: {
        tags: ['vendor'],
        summary: 'Yangi ulash kaliti (eskisi bekor)',
        params,
        response: { 200: projectConnectSchema },
      },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (req) => {
      const key = await svc().rotateKey(req.params.project, actor(req));
      return connectInfo(await svc().get(req.params.project), key);
    },
  );

  // ── Obuna ──────────────────────────────────────────────────────────────

  app.get(
    '/vendor/p/:project/subscription',
    {
      preHandler: vendor,
      schema: { tags: ['vendor'], params, response: { 200: vendorSubscriptionSchema } },
    },
    async (req) => svc().vendorView(req.params.project),
  );

  app.patch(
    '/vendor/p/:project/subscription',
    {
      preHandler: vendor,
      schema: {
        tags: ['vendor'],
        params,
        body: updateSubscriptionSchema,
        response: { 200: vendorSubscriptionSchema },
      },
    },
    async (req) => svc().updateSubscription(req.params.project, req.body, actor(req)),
  );

  app.post(
    '/vendor/p/:project/subscription/extend',
    {
      preHandler: vendor,
      schema: {
        tags: ['vendor'],
        params,
        body: extendSubscriptionSchema,
        response: { 200: vendorSubscriptionSchema },
      },
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (req) => svc().extend(req.params.project, req.body, actor(req)),
  );

  app.post(
    '/vendor/p/:project/subscription/lock',
    {
      preHandler: vendor,
      schema: {
        tags: ['vendor'],
        params,
        body: lockSubscriptionSchema,
        response: { 200: vendorSubscriptionSchema },
      },
    },
    async (req) => svc().lock(req.params.project, req.body.reason, actor(req)),
  );

  app.post(
    '/vendor/p/:project/subscription/unlock',
    {
      preHandler: vendor,
      schema: {
        tags: ['vendor'],
        params,
        body: lockSubscriptionSchema,
        response: { 200: vendorSubscriptionSchema },
      },
    },
    async (req) => svc().unlock(req.params.project, req.body.reason, actor(req)),
  );

  app.put(
    '/vendor/p/:project/subscription/nav',
    {
      preHandler: vendor,
      schema: {
        tags: ['vendor'],
        params,
        body: subscriptionNavSchema,
        response: { 200: vendorSubscriptionSchema },
      },
    },
    async (req) => svc().setNavHidden(req.params.project, req.body.hidden, actor(req)),
  );

  app.get(
    '/vendor/p/:project/payments',
    {
      preHandler: vendor,
      schema: { tags: ['vendor'], params, response: { 200: subscriptionPaymentListSchema } },
    },
    async (req) => ({ items: await svc().payments(req.params.project) }),
  );

  // ── Loyiha hisoboti (loyiha sync orqali yuboradi) ──────────────────────

  app.get(
    '/vendor/p/:project/usage',
    {
      preHandler: vendor,
      schema: { tags: ['vendor'], params, response: { 200: vendorUsageSchema } },
    },
    async (req) => svc().reportPart(await svc().get(req.params.project), 'usage'),
  );

  app.get(
    '/vendor/p/:project/health',
    {
      preHandler: vendor,
      schema: { tags: ['vendor'], params, response: { 200: vendorHealthSchema } },
    },
    async (req) => svc().reportPart(await svc().get(req.params.project), 'health'),
  );

  app.get(
    '/vendor/p/:project/system',
    {
      preHandler: vendor,
      schema: { tags: ['vendor'], params, response: { 200: vendorSystemSchema } },
    },
    async (req) => svc().reportPart(await svc().get(req.params.project), 'system'),
  );

  // ── Loyiha sozlamalari ─────────────────────────────────────────────────

  app.get(
    '/vendor/p/:project/about',
    { preHandler: vendor, schema: { tags: ['vendor'], params, response: { 200: appAboutSchema } } },
    async (req) => svc().about(await svc().get(req.params.project)),
  );

  app.put(
    '/vendor/p/:project/about',
    {
      preHandler: vendor,
      schema: {
        tags: ['vendor'],
        params,
        body: updateAppAboutSchema,
        response: { 200: appAboutSchema },
      },
    },
    async (req) => svc().saveAbout(req.params.project, req.body, actor(req)),
  );

  // S6: loyiha ilovalarida yoqilgan dizaynlar (Klassik / Yumshoq).
  app.get(
    '/vendor/p/:project/designs',
    {
      preHandler: vendor,
      schema: { tags: ['vendor'], params, response: { 200: designPolicySchema } },
    },
    async (req) => svc().designs(await svc().get(req.params.project)),
  );

  app.put(
    '/vendor/p/:project/designs',
    {
      preHandler: vendor,
      schema: {
        tags: ['vendor'],
        params,
        body: designPolicySchema,
        response: { 200: designPolicySchema },
      },
    },
    async (req) => svc().saveDesigns(req.params.project, req.body, actor(req)),
  );

  app.get(
    '/vendor/p/:project/region',
    {
      preHandler: vendor,
      schema: { tags: ['vendor'], params, response: { 200: vendorRegionSchema } },
    },
    async (req) => svc().region(await svc().get(req.params.project), you(req)),
  );

  app.put(
    '/vendor/p/:project/region',
    {
      preHandler: vendor,
      schema: {
        tags: ['vendor'],
        params,
        body: regionSettingsSchema,
        response: { 200: vendorRegionSchema },
      },
    },
    async (req) => svc().saveRegion(req.params.project, req.body, actor(req), you(req)),
  );

  app.get(
    '/vendor/p/:project/setup-controls',
    {
      preHandler: vendor,
      schema: { tags: ['vendor'], params, response: { 200: vendorSetupControlsSchema } },
    },
    async (req) => svc().setupControls(await svc().get(req.params.project)),
  );

  app.put(
    '/vendor/p/:project/setup-controls',
    {
      preHandler: vendor,
      schema: {
        tags: ['vendor'],
        params,
        body: setupControlsSchema,
        response: { 200: vendorSetupControlsSchema },
      },
    },
    async (req) => svc().saveSetupControls(req.params.project, req.body, actor(req)),
  );

  app.post(
    '/vendor/p/:project/setup-controls/key',
    {
      preHandler: vendor,
      schema: { tags: ['vendor'], params, response: { 201: resetKeyCreatedSchema } },
      config: { rateLimit: { max: 12, timeWindow: '1 minute' } },
    },
    async (req, reply) =>
      reply.code(201).send(await svc().createResetKey(req.params.project, actor(req))),
  );

  done();
};
