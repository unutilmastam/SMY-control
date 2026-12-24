import { authUserSchema } from '@smy/shared';
import { desc, eq, inArray, lt } from 'drizzle-orm';
import { activityListSchema, sessionListSchema } from '@smy/shared/control';
import type { FastifyRequest } from 'fastify';
import type { FastifyPluginCallbackZod, ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import * as s from '../../db/schema';
import { AppError } from '../../lib/errors';
import { requireAuth, requireRole } from '../../plugins/auth';
import { loadAuthUser, revokeAllUserTokens } from '../auth/service';

/** Brauzer kvadrat qilib siqadi (≈ 50–200 KB); server chegarasi — 1.5 MB. */
export const AVATAR_MAX_BYTES = 1_500_000;
const AVATAR_TYPES = ['image/webp', 'image/jpeg', 'image/png'] as const;

/** Fayl boshidagi belgilar bo'yicha haqiqiy turi (sarlavhaga ishonilmaydi). */
export function sniffImage(buf: Buffer): (typeof AVATAR_TYPES)[number] | null {
  if (
    buf.length > 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.toString('hex', 0, 8) === '89504e470d0a1a0a') return 'image/png';
  return null;
}

const okSchema = z.object({ ok: z.literal(true) });

function db(req: FastifyRequest) {
  const database = req.server.database;
  if (!database) throw AppError.serviceUnavailable();
  return database.db;
}

/**
 * S3: admin profili — rasm (bazada saqlanadi), faoliyat jurnali, faol sessiyalar.
 * Ism, telefon, pochta — `PATCH /auth/me`.
 */
export const profileRoutes: FastifyPluginCallbackZod = (app, _opts, done) => {
  const auth = requireAuth({ allowPasswordChange: true });
  const owner = requireRole('VENDOR');

  const setAvatarUrl = async (req: FastifyRequest, url: string | null) => {
    const userId = req.auth?.userId ?? 0;
    const d = db(req);
    await d.update(s.users).set({ avatarUrl: url }).where(eq(s.users.id, userId));
    const user = await loadAuthUser(d, userId);
    if (!user) throw AppError.unauthorized();
    return user;
  };

  app.register((scope, _o, next) => {
    const up = scope.withTypeProvider<ZodTypeProvider>();
    up.addContentTypeParser(
      [...AVATAR_TYPES, 'application/octet-stream'],
      { parseAs: 'buffer', bodyLimit: AVATAR_MAX_BYTES },
      (_req, body, cb) => {
        cb(null, body);
      },
    );
    up.post(
      '/auth/me/avatar',
      {
        preHandler: auth,
        bodyLimit: AVATAR_MAX_BYTES,
        config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
        schema: { response: { 200: authUserSchema } },
      },
      async (req) => {
        const body: unknown = req.body;
        if (!Buffer.isBuffer(body) || body.length === 0) {
          throw AppError.badRequest('Rasm fayli yuborilmadi');
        }
        const mime = sniffImage(body);
        if (!mime) throw AppError.badRequest('Faqat rasm (WebP, JPEG, PNG)');
        const userId = req.auth?.userId ?? 0;
        const data = body.toString('base64');
        await db(req)
          .insert(s.avatars)
          .values({ userId, mime, data })
          .onDuplicateKeyUpdate({ set: { mime, data } });
        const pub = req.auth?.publicId ?? '';
        return setAvatarUrl(req, `/api/v1/avatar/${pub}?v=${Date.now().toString(36)}`);
      },
    );
    next();
  });

  app.delete(
    '/auth/me/avatar',
    { preHandler: auth, schema: { response: { 200: authUserSchema } } },
    async (req) => {
      await db(req)
        .delete(s.avatars)
        .where(eq(s.avatars.userId, req.auth?.userId ?? 0));
      return setAvatarUrl(req, null);
    },
  );

  /** Rasm — `<img>` bilan ochiladi (cookie/token shart emas; manzilda tasodifiy ULID). */
  app.get(
    '/avatar/:id',
    { schema: { params: z.object({ id: z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/) }) } },
    async (req, reply) => {
      const d = db(req);
      const [row] = await d
        .select({ mime: s.avatars.mime, data: s.avatars.data })
        .from(s.avatars)
        .innerJoin(s.users, eq(s.users.id, s.avatars.userId))
        .where(eq(s.users.publicId, req.params.id))
        .limit(1);
      if (!row) throw AppError.notFound('Rasm topilmadi');
      return reply
        .header('content-type', row.mime)
        .header('cache-control', 'private, max-age=31536000, immutable')
        .header('x-content-type-options', 'nosniff')
        .send(Buffer.from(row.data, 'base64'));
    },
  );

  /** Faoliyat jurnali: kirishlar, loyiha o'zgarishlari, to'lovlar. */
  app.get(
    '/activity',
    {
      preHandler: owner,
      schema: {
        querystring: z.object({
          before: z.coerce.number().int().positive().optional(),
          limit: z.coerce.number().int().min(1).max(100).default(40),
        }),
        response: { 200: activityListSchema },
      },
    },
    async (req) => {
      const d = db(req);
      const rows = await d
        .select({
          id: s.auditLogs.id,
          action: s.auditLogs.action,
          entity: s.auditLogs.entity,
          projectId: s.auditLogs.projectId,
          user: s.users.fullName,
          ip: s.auditLogs.ip,
          after: s.auditLogs.after,
          createdAt: s.auditLogs.createdAt,
        })
        .from(s.auditLogs)
        .leftJoin(s.users, eq(s.users.id, s.auditLogs.userId))
        .where(req.query.before ? lt(s.auditLogs.id, req.query.before) : undefined)
        .orderBy(desc(s.auditLogs.id))
        .limit(req.query.limit);
      const ids = [...new Set(rows.map((r) => r.projectId).filter((v): v is number => v !== null))];
      const names = new Map<number, string>();
      if (ids.length) {
        const ps = await d
          .select({ id: s.projects.id, name: s.projects.name })
          .from(s.projects)
          .where(inArray(s.projects.id, ids));
        for (const p of ps) names.set(p.id, p.name);
      }
      return {
        items: rows.map((r) => ({
          id: r.id,
          action: r.action,
          entity: r.entity,
          project: r.projectId !== null ? (names.get(r.projectId) ?? null) : null,
          user: r.user,
          ip: r.ip,
          details: r.after ?? null,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  );

  /** Faol sessiyalar (qurilmalar). */
  app.get(
    '/auth/sessions',
    { preHandler: auth, schema: { response: { 200: sessionListSchema } } },
    async (req) => {
      const userId = req.auth?.userId ?? 0;
      const rows = await db(req)
        .select({
          id: s.refreshTokens.id,
          userAgent: s.refreshTokens.userAgent,
          ip: s.refreshTokens.ip,
          createdAt: s.refreshTokens.createdAt,
          familyId: s.refreshTokens.familyId,
          expiresAt: s.refreshTokens.expiresAt,
          revokedAt: s.refreshTokens.revokedAt,
        })
        .from(s.refreshTokens)
        .where(eq(s.refreshTokens.userId, userId))
        .orderBy(desc(s.refreshTokens.id))
        .limit(100);
      const now = Date.now();
      const seen = new Set<string>();
      const items = [];
      for (const r of rows) {
        if (r.revokedAt || r.expiresAt.getTime() < now) continue;
        const fam = r.familyId ?? String(r.id);
        if (seen.has(fam)) continue;
        seen.add(fam);
        items.push({
          id: r.id,
          userAgent: r.userAgent,
          ip: r.ip,
          createdAt: r.createdAt.toISOString(),
        });
      }
      return { items };
    },
  );

  /** Boshqa barcha qurilmalardan chiqish (joriy sessiya ham yopiladi — qayta kiriladi). */
  app.post(
    '/auth/sessions/revoke-all',
    { preHandler: auth, schema: { response: { 200: okSchema } } },
    async (req) => {
      const userId = req.auth?.userId ?? 0;
      const d = db(req);
      await revokeAllUserTokens(d, userId);
      await d.insert(s.auditLogs).values({
        userId,
        action: 'auth.revoke_all',
        entity: 'user',
        entityId: req.auth?.publicId ?? null,
        before: null,
        after: null,
        ip: null,
      });
      return { ok: true as const };
    },
  );

  done();
};
