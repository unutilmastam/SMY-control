import { ErrorCode, type Role } from '@smy/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest, preHandlerAsyncHookHandler } from 'fastify';
import fp from 'fastify-plugin';
import * as s from '../db/schema';
import { AppError } from '../lib/errors';
import type { TokenService } from '../lib/tokens';

/** Tekshirilgan foydalanuvchi — har bir himoyalangan so'rovda `req.auth`. */
export interface AuthContext {
  userId: number;
  publicId: string;
  role: Role;
  mustChangePassword: boolean;
}

declare module 'fastify' {
  interface FastifyInstance {
    tokens: TokenService;
  }
  interface FastifyRequest {
    auth: AuthContext | null;
  }
}

export function bearerToken(req: FastifyRequest): string | null {
  const h = req.headers.authorization;
  if (!h) return null;
  const m = /^Bearer\s+([\w.-]+)$/i.exec(h);
  return m?.[1] ?? null;
}

/** Access tokenni tekshiradi va foydalanuvchini bazadan oladi (bloklangan/rol o'zgargan — 401). */
export async function authenticate(req: FastifyRequest): Promise<AuthContext> {
  if (req.auth) return req.auth;
  const token = bearerToken(req);
  if (!token) throw AppError.unauthorized();
  const claims = await req.server.tokens.verifyAccess(token);
  if (!claims) throw AppError.unauthorized('Sessiya muddati tugagan');
  const database = req.server.database;
  if (!database) throw AppError.serviceUnavailable();

  const [row] = await database.db
    .select({
      id: s.users.id,
      publicId: s.users.publicId,
      role: s.users.role,
      isActive: s.users.isActive,
      mustChangePassword: s.users.mustChangePassword,
    })
    .from(s.users)
    .where(eq(s.users.publicId, claims.sub))
    .limit(1);

  if (!row || !row.isActive || row.role !== claims.role) {
    throw AppError.unauthorized('Sessiya yaroqsiz');
  }
  const auth: AuthContext = {
    userId: row.id,
    publicId: row.publicId,
    role: row.role,
    mustChangePassword: row.mustChangePassword,
  };
  req.auth = auth;
  return auth;
}

export interface RequireAuthOptions {
  /** Parol almashtirish majburiy bo'lsa ham ruxsat (me, change-password, logout). */
  allowPasswordChange?: boolean;
}

/**
 * Kirish/rol tekshiruvi belgisi: shunday hook'lar `preHandler` dan `preValidation` ga ko'chiriladi
 * (B20 xavfsizlik) — tokensiz so'rov body/query tekshiruvidan oldin 401 oladi (sxema oshkor bo'lmaydi).
 */
const AUTH_HOOK = Symbol('smy.authHook');
type Tagged = preHandlerAsyncHookHandler & { [AUTH_HOOK]?: true };

function tag(fn: preHandlerAsyncHookHandler): preHandlerAsyncHookHandler {
  (fn as Tagged)[AUTH_HOOK] = true;
  return fn;
}

const isAuthHook = (fn: unknown): boolean =>
  typeof fn === 'function' && (fn as Tagged)[AUTH_HOOK] === true;

/** Har qanday kirgan foydalanuvchi. */
export function requireAuth(opts: RequireAuthOptions = {}): preHandlerAsyncHookHandler {
  return tag(async (req) => {
    const auth = await authenticate(req);
    if (auth.mustChangePassword && !opts.allowPasswordChange) {
      throw new AppError(403, ErrorCode.PASSWORD_CHANGE_REQUIRED, 'Avval parolni almashtiring');
    }
  });
}

/** RBAC (docs/02 §5) — faqat serverda. Ro'yxatdagi rollardan biri bo'lishi shart. */
export function requireRole(...roles: readonly Role[]): preHandlerAsyncHookHandler {
  if (roles.length === 0) throw new Error('requireRole: kamida bitta rol');
  const check = requireAuth();
  return tag(async function (this: FastifyInstance, req, reply) {
    await check.call(this, req, reply);
    const auth = req.auth;
    if (!auth || !roles.includes(auth.role)) throw AppError.forbidden();
  });
}

export const authPlugin = fp(
  (app: FastifyInstance, opts: { tokens: TokenService }, done) => {
    app.decorate('tokens', opts.tokens);
    app.decorateRequest('auth', null);
    // Kirish tekshiruvi — validatsiyadan oldin (preValidation), boshqa preHandler'lar joyida qoladi.
    app.addHook('onRoute', (route) => {
      const pre = route.preHandler;
      if (!pre) return;
      const list = Array.isArray(pre) ? pre : [pre];
      const auth = list.filter(isAuthHook);
      if (auth.length === 0) return;
      const rest = list.filter((h) => !isAuthHook(h));
      const prev = route.preValidation;
      const prevList = prev ? (Array.isArray(prev) ? prev : [prev]) : [];
      route.preValidation = [...auth, ...prevList];
      route.preHandler = rest.length > 0 ? rest : undefined;
    });
    done();
  },
  { name: 'auth' },
);
