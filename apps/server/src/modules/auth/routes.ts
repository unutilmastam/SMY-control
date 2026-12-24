import {
  authTokenResponseSchema,
  authUserSchema,
  canUseApp,
  changePasswordRequestSchema,
  ErrorCode,
  loginRequestSchema,
  parseLoginIdentifier,
  REFRESH_COOKIE,
  REFRESH_TOKEN_TTL_SEC,
  updateMeRequestSchema,
  type UserPrefs,
} from '@smy/shared';
import type { CookieSerializeOptions } from '@fastify/cookie';
import { eq } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import * as s from '../../db/schema';
import { AppError } from '../../lib/errors';
import { clientIp } from '../../lib/runtime';
import { DbThrottle } from '../../lib/db-throttle';
import { ACCOUNT_LOGIN_THROTTLE, LOGIN_THROTTLE, type RateGuard } from '../../lib/throttle';
import { requireAuth } from '../../plugins/auth';
import { recordLogin } from './login-log';
import {
  hashPassword,
  issueRefreshToken,
  loadAuthUser,
  pruneUserTokens,
  revokeAllUserTokens,
  revokeRefreshToken,
  rotateRefreshToken,
  touchLastSeen,
  verifyPassword,
} from './service';

export interface AuthRoutesOptions {
  /** Cookie `Secure` (productionda true; lokal http uchun false). */
  secureCookie: boolean;
  loginThrottle?: RateGuard;
  /** B66: hisob bo'yicha (IP'siz) login cheklovi. */
  accountThrottle?: RateGuard;
}

const okSchema = z.object({ ok: z.literal(true) });

function db(req: FastifyRequest) {
  const database = req.server.database;
  if (!database) throw AppError.serviceUnavailable();
  return database.db;
}

function clientInfo(req: FastifyRequest) {
  return { userAgent: req.headers['user-agent'], ip: clientIp(req) };
}

/**
 * Auth (docs/04, docs/07 §1).
 * Refresh cookie `brf_rt`: httpOnly, SameSite=Strict, path `/api` — JavaScript o'qiy olmaydi.
 */
export const authRoutes: FastifyPluginCallbackZod<AuthRoutesOptions> = (app, opts, done) => {
  // B66: hisoblagichlar bazada — server qayta ishga tushsa ham, bir nechta jarayon bo'lsa ham.
  const appDb = () => {
    const database = app.database;
    if (!database) throw AppError.serviceUnavailable();
    return database.db;
  };
  const throttle = opts.loginThrottle ?? new DbThrottle(appDb, 'login-ip', LOGIN_THROTTLE);
  const accountThrottle =
    opts.accountThrottle ?? new DbThrottle(appDb, 'login-account', ACCOUNT_LOGIN_THROTTLE);
  const cookieOpts: CookieSerializeOptions = {
    httpOnly: true,
    secure: opts.secureCookie,
    sameSite: 'strict',
    path: '/api',
    maxAge: REFRESH_TOKEN_TTL_SEC,
  };
  const setRefreshCookie = (reply: FastifyReply, token: string) =>
    reply.setCookie(REFRESH_COOKIE, token, cookieOpts);
  const clearRefreshCookie = (reply: FastifyReply) =>
    reply.clearCookie(REFRESH_COOKIE, { ...cookieOpts, maxAge: 0 });

  // Auth javoblari keshlanmaydi.
  app.addHook('onSend', async (_req, reply) => {
    void reply.header('cache-control', 'no-store');
  });

  app.post(
    '/auth/login',
    {
      schema: {
        tags: ['auth'],
        summary: 'Kirish (telefon + parol)',
        body: loginRequestSchema,
        response: { 200: authTokenResponseSchema },
      },
      // IP bo'yicha qo'shimcha chegara; asosiy himoya — IP+telefon throttle (5 xato → 15 daq).
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      const { password } = req.body;
      const raw = req.body.login ?? req.body.phone ?? '';
      const ident = parseLoginIdentifier(raw);
      const account = ident
        ? ident.kind === 'phone'
          ? ident.phone
          : ident.login
        : raw.toLowerCase().slice(0, 64);
      const key = `${clientIp(req)}|${account}`;
      const accountKey = `acct|${account}`;
      const ipCheck = await throttle.check(key);
      const acctCheck = await accountThrottle.check(accountKey);
      const check = ipCheck.allowed ? acctCheck : ipCheck;
      if (!check.allowed) {
        void reply.header('retry-after', String(check.retryAfterSec));
        throw new AppError(
          429,
          ErrorCode.RATE_LIMITED,
          "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring.",
          { retryAfterSec: check.retryAfterSec },
        );
      }

      const d = db(req);
      const [user] = ident
        ? await d
            .select({
              id: s.users.id,
              passwordHash: s.users.passwordHash,
              isActive: s.users.isActive,
              role: s.users.role,
            })
            .from(s.users)
            .where(
              ident.kind === 'phone'
                ? eq(s.users.phone, ident.phone)
                : eq(s.users.login, ident.login),
            )
            .limit(1)
        : [];

      const ok = await verifyPassword(password, user?.passwordHash ?? null);
      // B60: boshqa ilovaning hisobi — xuddi noto'g'ri parol kabi javob (va throttle hisobiga).
      const wrongApp = Boolean(user && req.body.app && !canUseApp(req.body.app, user.role));
      if (!user || !ok || wrongApp) {
        const after = await throttle.fail(key);
        await accountThrottle.fail(accountKey);
        req.log.warn({ identTail: raw.slice(-4), blocked: !after.allowed }, 'login: xato urinish');
        throw new AppError(
          401,
          ErrorCode.INVALID_CREDENTIALS,
          "Telefon (login) yoki parol noto'g'ri",
        );
      }
      await throttle.reset(key);
      await accountThrottle.reset(accountKey);
      if (!user.isActive) {
        throw new AppError(
          403,
          ErrorCode.ACCOUNT_DISABLED,
          'Hisob bloklangan. Admin bilan bog‘laning.',
        );
      }

      await pruneUserTokens(d, user.id);
      const refresh = await issueRefreshToken(d, app.tokens, user.id, clientInfo(req));
      await touchLastSeen(d, user.id);
      const authUser = await loadAuthUser(d, user.id);
      if (!authUser) throw AppError.unauthorized();
      setRefreshCookie(reply, refresh);
      await recordLogin(req, user.id, 'parol');
      return {
        accessToken: await app.tokens.signAccess({ sub: authUser.id, role: authUser.role }),
        expiresIn: app.tokens.accessTtl,
        user: authUser,
      };
    },
  );

  app.post(
    '/auth/refresh',
    {
      schema: {
        tags: ['auth'],
        summary: 'Access tokenni yangilash (cookie → yangi access, refresh almashadi)',
        response: { 200: authTokenResponseSchema },
      },
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      const raw = req.cookies[REFRESH_COOKIE];
      if (!raw) throw AppError.unauthorized('Sessiya topilmadi');
      const d = db(req);
      const res = await rotateRefreshToken(d, app.tokens, raw, clientInfo(req));
      if (!res.ok) {
        if (res.reason === 'reused') {
          req.log.warn(
            'refresh: bekor qilingan token qayta ishlatildi — barcha sessiyalar yopildi',
          );
        }
        clearRefreshCookie(reply);
        throw AppError.unauthorized('Sessiya tugagan. Qayta kiring.');
      }
      const authUser = await loadAuthUser(d, res.userId);
      if (!authUser) throw AppError.unauthorized();
      await touchLastSeen(d, res.userId);
      setRefreshCookie(reply, res.token);
      return {
        accessToken: await app.tokens.signAccess({ sub: authUser.id, role: authUser.role }),
        expiresIn: app.tokens.accessTtl,
        user: authUser,
      };
    },
  );

  app.post(
    '/auth/logout',
    {
      schema: { tags: ['auth'], summary: 'Chiqish', response: { 200: okSchema } },
    },
    async (req, reply) => {
      const raw = req.cookies[REFRESH_COOKIE];
      if (raw && req.server.database) await revokeRefreshToken(db(req), app.tokens, raw);
      clearRefreshCookie(reply);
      return { ok: true as const };
    },
  );

  app.get(
    '/auth/me',
    {
      schema: { tags: ['auth'], summary: 'Joriy foydalanuvchi', response: { 200: authUserSchema } },
      preHandler: requireAuth({ allowPasswordChange: true }),
    },
    async (req) => {
      const user = await loadAuthUser(db(req), req.auth?.userId ?? 0);
      if (!user) throw AppError.unauthorized();
      return user;
    },
  );

  app.patch(
    '/auth/me',
    {
      schema: {
        tags: ['auth'],
        summary: 'O‘z profili: til; ADMIN — ism va telefon ham',
        body: updateMeRequestSchema,
        response: { 200: authUserSchema },
      },
      preHandler: requireAuth({ allowPasswordChange: true }),
    },
    async (req) => {
      const userId = req.auth?.userId ?? 0;
      const { locale, fullName, phone, email, prefs } = req.body;
      const personal = fullName !== undefined || phone !== undefined || email !== undefined;
      // Ism, telefon, pochta — faqat ADMIN o'zi (R16, B61). Xodimlarnikini admin Xodimlar sahifasida.
      if (personal && req.auth?.role !== 'VENDOR') {
        throw AppError.forbidden('Ism va telefonni admin o‘zgartiradi');
      }
      const d = db(req);
      if (phone !== undefined) {
        const [taken] = await d
          .select({ id: s.users.id })
          .from(s.users)
          .where(eq(s.users.phone, phone))
          .limit(1);
        if (taken && taken.id !== userId) {
          throw AppError.conflict('Bu telefon raqami band', { field: 'phone' });
        }
      }
      if (email) {
        const [taken] = await d
          .select({ id: s.users.id })
          .from(s.users)
          .where(eq(s.users.email, email))
          .limit(1);
        if (taken && taken.id !== userId) {
          throw AppError.conflict('Bu elektron pochta band', { field: 'email' });
        }
      }
      let nextPrefs: UserPrefs | undefined;
      if (prefs !== undefined) {
        const [cur] = await d
          .select({ prefs: s.users.prefs })
          .from(s.users)
          .where(eq(s.users.id, userId))
          .limit(1);
        nextPrefs = { ...(cur?.prefs ?? {}), ...prefs };
      }
      await d
        .update(s.users)
        .set({
          ...(nextPrefs !== undefined ? { prefs: nextPrefs } : {}),
          ...(locale !== undefined ? { locale } : {}),
          ...(fullName !== undefined ? { fullName } : {}),
          ...(phone !== undefined ? { phone } : {}),
          ...(email !== undefined ? { email } : {}),
        })
        .where(eq(s.users.id, userId));
      if (personal) {
        await d.insert(s.auditLogs).values({
          userId,
          action: 'user.profile',
          entity: 'user',
          entityId: req.auth?.publicId ?? null,
          before: null,
          after: { fullName: fullName ?? null, phone: phone ?? null, email: email ?? null },
          ip: clientIp(req).slice(0, 45),
        });
      }
      const user = await loadAuthUser(d, userId);
      if (!user) throw AppError.unauthorized();
      return user;
    },
  );

  app.post(
    '/auth/change-password',
    {
      schema: {
        tags: ['auth'],
        summary: 'Parolni almashtirish (boshqa sessiyalar yopiladi)',
        body: changePasswordRequestSchema,
        response: { 200: okSchema },
      },
      preHandler: requireAuth({ allowPasswordChange: true }),
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (req) => {
      const userId = req.auth?.userId ?? 0;
      const key = `pw|${String(userId)}`;
      const check = await throttle.check(key);
      if (!check.allowed) {
        throw new AppError(429, ErrorCode.RATE_LIMITED, "Juda ko'p urinish", {
          retryAfterSec: check.retryAfterSec,
        });
      }
      const d = db(req);
      const [user] = await d
        .select({ passwordHash: s.users.passwordHash })
        .from(s.users)
        .where(eq(s.users.id, userId))
        .limit(1);
      if (!(await verifyPassword(req.body.currentPassword, user?.passwordHash ?? null))) {
        await throttle.fail(key);
        throw AppError.badRequest("Joriy parol noto'g'ri", { field: 'currentPassword' });
      }
      await throttle.reset(key);
      await d
        .update(s.users)
        .set({ passwordHash: await hashPassword(req.body.newPassword), mustChangePassword: false })
        .where(eq(s.users.id, userId));
      const raw = req.cookies[REFRESH_COOKIE];
      await revokeAllUserTokens(d, userId, raw ? app.tokens.hashRefresh(raw) : undefined);
      req.log.info({ userId }, 'parol almashtirildi');
      return { ok: true as const };
    },
  );

  done();
};
