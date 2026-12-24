import {
  authTokenResponseSchema,
  ErrorCode,
  passkeyItemSchema,
  passkeyListSchema,
  passkeyLoginVerifySchema,
  passkeyOptionsResponseSchema,
  passkeyRegisterVerifySchema,
  REFRESH_COOKIE,
  REFRESH_TOKEN_TTL_SEC,
  type PasskeyItem,
} from '@smy/shared';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticatorTransportFuture,
} from '@simplewebauthn/server';
import { and, eq } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import * as s from '../../db/schema';
import { AppError } from '../../lib/errors';
import { recordLogin } from './login-log';
import { clientIp } from '../../lib/runtime';
import { ulid } from '../../lib/ulid';
import { requireRole } from '../../plugins/auth';
import { issueRefreshToken, loadAuthUser, pruneUserTokens, touchLastSeen } from './service';

export interface PasskeyRoutesOptions {
  secureCookie: boolean;
  /** Productionda faqat `https://<host>`; dev/test'da `APP_URL` va http ham. */
  production: boolean;
  appUrl: string;
}

/** Bitta VENDOR uchun ko'pi bilan shuncha qurilma. */
const MAX_PASSKEYS = 10;
const RP_NAME = 'SMY Control';

const okSchema = z.object({ ok: z.literal(true) });
const idParams = z.object({ id: z.string().length(26) });

function db(req: FastifyRequest) {
  const database = req.server.database;
  if (!database) throw AppError.serviceUnavailable();
  return database.db;
}

function authOf(req: FastifyRequest) {
  if (!req.auth) throw AppError.unauthorized();
  return req.auth;
}

/** User-Agent'dan qisqa qurilma nomi (foydalanuvchi o'zi bermasa). */
export function deviceLabel(ua: string | undefined): string {
  const u = ua ?? '';
  if (/iPhone/i.test(u)) return 'iPhone';
  if (/iPad/i.test(u)) return 'iPad';
  if (/Android/i.test(u)) return 'Android';
  if (/Macintosh|Mac OS X/i.test(u)) return 'Mac';
  if (/Windows/i.test(u)) return 'Windows';
  return 'Qurilma';
}

const TRANSPORTS = new Set<string>([
  'ble',
  'cable',
  'hybrid',
  'internal',
  'nfc',
  'smart-card',
  'usb',
]);
function transportsOf(v: string[] | null): AuthenticatorTransportFuture[] | undefined {
  if (!v) return undefined;
  return v.filter((t): t is AuthenticatorTransportFuture => TRANSPORTS.has(t));
}

const invalid = () =>
  new AppError(401, ErrorCode.INVALID_CREDENTIALS, 'Face ID tasdiqlanmadi. Parol bilan kiring.');

/**
 * B98: passkey (WebAuthn) — SMY Control'ga Face ID / Touch ID bilan kirish. Faqat VENDOR.
 * Maxfiy kalit qurilmaning o'zida (Secure Enclave); serverda ochiq kalit. Challenge serverda
 * saqlanmaydi — imzolangan 5 daqiqalik chipta; bir marta ishlatiladi (jarayon xotirasida).
 */
export const passkeyRoutes: FastifyPluginCallbackZod<PasskeyRoutesOptions> = (app, opts, done) => {
  const used = new Map<string, number>();
  /** Challenge bir martalik: qayta yuborilgan javob rad etiladi. */
  const consume = (challenge: string): boolean => {
    const now = Date.now();
    for (const [k, exp] of used) if (exp < now) used.delete(k);
    if (used.has(challenge)) return false;
    used.set(challenge, now + 6 * 60_000);
    return true;
  };

  const rp = (req: FastifyRequest) => {
    const rpID = req.hostname.replace(/:\d+$/, '');
    const origins = [`https://${rpID}`];
    if (!opts.production) {
      origins.push(new URL(opts.appUrl).origin, `http://${req.host}`, `https://${req.host}`);
    }
    return { rpID, origins };
  };

  app.addHook('onSend', async (_req, reply) => {
    void reply.header('cache-control', 'no-store');
  });

  app.post(
    '/auth/passkey/register/options',
    {
      preHandler: requireRole('VENDOR'),
      schema: {
        tags: ['auth'],
        summary: 'B98: Face ID (passkey) qo‘shish — boshlash',
        response: { 200: passkeyOptionsResponseSchema },
      },
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (req) => {
      const auth = authOf(req);
      const d = db(req);
      const [user] = await d
        .select({ fullName: s.users.fullName, phone: s.users.phone, login: s.users.login })
        .from(s.users)
        .where(eq(s.users.id, auth.userId))
        .limit(1);
      if (!user) throw AppError.unauthorized();
      const existing = await d
        .select({ credentialId: s.passkeys.credentialId, transports: s.passkeys.transports })
        .from(s.passkeys)
        .where(eq(s.passkeys.userId, auth.userId));
      if (existing.length >= MAX_PASSKEYS) {
        throw new AppError(409, ErrorCode.CONFLICT, 'Qurilmalar soni chegarasiga yetdi');
      }
      const { rpID } = rp(req);
      const options = await generateRegistrationOptions({
        rpName: RP_NAME,
        rpID,
        userName: user.phone ?? user.login ?? auth.publicId,
        userDisplayName: user.fullName,
        userID: new TextEncoder().encode(auth.publicId),
        attestationType: 'none',
        excludeCredentials: existing.map((e) => ({
          id: e.credentialId,
          transports: transportsOf(e.transports),
        })),
        authenticatorSelection: {
          residentKey: 'required',
          userVerification: 'required',
          authenticatorAttachment: 'platform',
        },
      });
      const ticket = await app.tokens.signPasskeyTicket({
        challenge: options.challenge,
        purpose: 'register',
        uid: auth.userId,
      });
      return { options: { ...options }, ticket };
    },
  );

  app.post(
    '/auth/passkey/register/verify',
    {
      preHandler: requireRole('VENDOR'),
      schema: {
        tags: ['auth'],
        summary: 'B98: Face ID (passkey) qo‘shish — tasdiqlash',
        body: passkeyRegisterVerifySchema,
        response: { 201: passkeyItemSchema },
      },
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      const auth = authOf(req);
      const t = await app.tokens.verifyPasskeyTicket(req.body.ticket, 'register');
      if (t?.uid !== auth.userId || !consume(t.challenge)) {
        throw AppError.badRequest('Vaqt tugadi. Qaytadan urinib ko‘ring.');
      }
      const { rpID, origins } = rp(req);
      let info;
      try {
        const res = await verifyRegistrationResponse({
          response: req.body.response,
          expectedChallenge: t.challenge,
          expectedOrigin: origins,
          expectedRPID: rpID,
          requireUserVerification: true,
        });
        info = res.verified ? res.registrationInfo : undefined;
      } catch (e) {
        req.log.warn({ err: e }, 'passkey: ro‘yxatdan o‘tkazish rad etildi');
      }
      if (!info) throw AppError.badRequest('Face ID qo‘shilmadi. Qaytadan urinib ko‘ring.');
      const d = db(req);
      const cred = info.credential;
      const [dup] = await d
        .select({ id: s.passkeys.id })
        .from(s.passkeys)
        .where(eq(s.passkeys.credentialId, cred.id))
        .limit(1);
      if (dup) throw new AppError(409, ErrorCode.CONFLICT, 'Bu qurilma allaqachon qo‘shilgan');
      const publicId = ulid();
      const label = req.body.label ?? deviceLabel(req.headers['user-agent']);
      const now = new Date();
      await d.insert(s.passkeys).values({
        publicId,
        userId: auth.userId,
        credentialId: cred.id,
        publicKey: Buffer.from(cred.publicKey).toString('base64url'),
        counter: cred.counter,
        transports: cred.transports ?? req.body.response.response.transports ?? null,
        label,
        createdAt: now,
      });
      await d.insert(s.auditLogs).values({
        userId: auth.userId,
        action: 'passkey.create',
        entity: 'passkeys',
        entityId: publicId,
        before: null,
        after: { label },
        ip: clientIp(req).slice(0, 45),
      });
      void reply.status(201);
      const item: PasskeyItem = {
        id: publicId,
        label,
        createdAt: now.toISOString(),
        lastUsedAt: null,
      };
      return item;
    },
  );

  app.post(
    '/auth/passkey/login/options',
    {
      schema: {
        tags: ['auth'],
        summary: 'B98: Face ID bilan kirish — boshlash',
        response: { 200: passkeyOptionsResponseSchema },
      },
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    },
    async (req) => {
      const { rpID } = rp(req);
      const options = await generateAuthenticationOptions({
        rpID,
        userVerification: 'required',
      });
      const ticket = await app.tokens.signPasskeyTicket({
        challenge: options.challenge,
        purpose: 'login',
      });
      return { options: { ...options }, ticket };
    },
  );

  app.post(
    '/auth/passkey/login/verify',
    {
      schema: {
        tags: ['auth'],
        summary: 'B98: Face ID bilan kirish — tasdiqlash (faqat VENDOR)',
        body: passkeyLoginVerifySchema,
        response: { 200: authTokenResponseSchema },
      },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      const t = await app.tokens.verifyPasskeyTicket(req.body.ticket, 'login');
      if (!t || !consume(t.challenge)) throw invalid();
      const d = db(req);
      const [row] = await d
        .select({
          id: s.passkeys.id,
          userId: s.passkeys.userId,
          credentialId: s.passkeys.credentialId,
          publicKey: s.passkeys.publicKey,
          counter: s.passkeys.counter,
          transports: s.passkeys.transports,
          role: s.users.role,
          isActive: s.users.isActive,
        })
        .from(s.passkeys)
        .innerJoin(s.users, eq(s.users.id, s.passkeys.userId))
        .where(eq(s.passkeys.credentialId, req.body.response.id))
        .limit(1);
      if (row?.role !== 'VENDOR') throw invalid();
      if (!row.isActive) {
        throw new AppError(403, ErrorCode.ACCOUNT_DISABLED, 'Hisob bloklangan.');
      }
      const { rpID, origins } = rp(req);
      let newCounter: number | null = null;
      try {
        const res = await verifyAuthenticationResponse({
          response: req.body.response,
          expectedChallenge: t.challenge,
          expectedOrigin: origins,
          expectedRPID: rpID,
          requireUserVerification: true,
          credential: {
            id: row.credentialId,
            publicKey: new Uint8Array(Buffer.from(row.publicKey, 'base64url')),
            counter: row.counter,
            transports: transportsOf(row.transports),
          },
        });
        if (res.verified) newCounter = res.authenticationInfo.newCounter;
      } catch (e) {
        req.log.warn({ err: e }, 'passkey: kirish rad etildi');
      }
      if (newCounter === null) throw invalid();

      await d
        .update(s.passkeys)
        .set({ counter: newCounter, lastUsedAt: new Date() })
        .where(eq(s.passkeys.id, row.id));
      await pruneUserTokens(d, row.userId);
      const refresh = await issueRefreshToken(
        d,
        app.tokens,
        row.userId,
        { userAgent: req.headers['user-agent'], ip: clientIp(req) },
        null,
      );
      await touchLastSeen(d, row.userId);
      const authUser = await loadAuthUser(d, row.userId);
      if (!authUser) throw AppError.unauthorized();
      void reply.setCookie(REFRESH_COOKIE, refresh, {
        httpOnly: true,
        secure: opts.secureCookie,
        sameSite: 'strict',
        path: '/api',
        maxAge: REFRESH_TOKEN_TTL_SEC,
      });
      await recordLogin(req, row.userId, 'Face ID');
      return {
        accessToken: await app.tokens.signAccess({ sub: authUser.id, role: authUser.role }),
        expiresIn: app.tokens.accessTtl,
        user: authUser,
      };
    },
  );

  app.get(
    '/auth/passkeys',
    {
      preHandler: requireRole('VENDOR'),
      schema: {
        tags: ['auth'],
        summary: 'B98: Face ID qo‘shilgan qurilmalar',
        response: { 200: passkeyListSchema },
      },
    },
    async (req) => {
      const auth = authOf(req);
      const rows = await db(req)
        .select({
          id: s.passkeys.publicId,
          label: s.passkeys.label,
          createdAt: s.passkeys.createdAt,
          lastUsedAt: s.passkeys.lastUsedAt,
        })
        .from(s.passkeys)
        .where(eq(s.passkeys.userId, auth.userId))
        .orderBy(s.passkeys.id);
      return {
        items: rows.map((r) => ({
          id: r.id,
          label: r.label,
          createdAt: r.createdAt.toISOString(),
          lastUsedAt: r.lastUsedAt?.toISOString() ?? null,
        })),
      };
    },
  );

  app.delete(
    '/auth/passkeys/:id',
    {
      preHandler: requireRole('VENDOR'),
      schema: {
        tags: ['auth'],
        summary: 'B98: Face ID qurilmasini o‘chirish',
        params: idParams,
        response: { 200: okSchema },
      },
    },
    async (req) => {
      const auth = authOf(req);
      const d = db(req);
      const where = and(eq(s.passkeys.publicId, req.params.id), eq(s.passkeys.userId, auth.userId));
      const [row] = await d
        .select({ id: s.passkeys.id, label: s.passkeys.label })
        .from(s.passkeys)
        .where(where)
        .limit(1);
      if (!row) throw AppError.notFound('Qurilma topilmadi');
      await d.delete(s.passkeys).where(eq(s.passkeys.id, row.id));
      await d.insert(s.auditLogs).values({
        userId: auth.userId,
        action: 'passkey.delete',
        entity: 'passkeys',
        entityId: req.params.id,
        before: { label: row.label },
        after: null,
        ip: clientIp(req).slice(0, 45),
      });
      return { ok: true as const };
    },
  );

  done();
};
