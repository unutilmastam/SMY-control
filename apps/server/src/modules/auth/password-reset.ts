import {
  forgotPasswordRequestSchema,
  resetPasswordRequestSchema,
  RESET_TOKEN_TTL_MIN,
} from '@smy/shared';
import { and, eq, gt, isNull } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import * as s from '../../db/schema';
import { AppError } from '../../lib/errors';
import { clientIp } from '../../lib/runtime';
import { sha256Hex } from '../../lib/secret-box';
import { DbThrottle } from '../../lib/db-throttle';
import type { RateGuard } from '../../lib/throttle';
import type { MailService } from '../mail/service';
import { resetMail } from '../mail/texts';
import { hashPassword, revokeAllUserTokens } from './service';

export interface PasswordResetOptions {
  mail: MailService | null;
  /** Havola uchun: `https://smy.itcode.uz`. */
  appUrl: string;
  /** Testlar uchun almashtiriladi. */
  throttle?: RateGuard;
}

const okSchema = z.object({ ok: z.literal(true) });

function db(req: FastifyRequest) {
  const database = req.server.database;
  if (!database) throw AppError.serviceUnavailable();
  return database.db;
}

/**
 * S3: parolni pochta orqali tiklash.
 * - `forgot`: javob doim bir xil (pochta ro'yxatda bormi — oshkor qilinmaydi); xat faqat faol
 *   foydalanuvchiga, pochta sozlangan bo'lsa. Eski havolalar bekor qilinadi.
 * - `reset`: token (SHA-256 bilan qidiriladi) bir marta, 30 daqiqa; parol almashgach barcha
 *   sessiyalar yopiladi.
 */
export const passwordResetRoutes: FastifyPluginCallbackZod<PasswordResetOptions> = (
  app,
  opts,
  done,
) => {
  // Bitta IP yoki pochtaga: 15 daqiqada 5 ta so'rov.
  const throttle =
    opts.throttle ??
    new DbThrottle(
      () => {
        const database = app.database;
        if (!database) throw AppError.serviceUnavailable();
        return database.db;
      },
      'password-reset',
      { maxFails: 5, windowMs: 15 * 60_000, blockMs: 15 * 60_000, maxKeys: 10_000 },
    );

  app.post(
    '/auth/password/forgot',
    {
      schema: {
        tags: ['auth'],
        summary: 'Parolni unutdim — pochtaga tiklash havolasi',
        body: forgotPasswordRequestSchema,
        response: { 200: okSchema },
      },
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (req) => {
      const { email } = req.body;
      const ip = clientIp(req);
      for (const key of [`ip|${ip}`, `mail|${email}`]) {
        if (!(await throttle.check(key)).allowed) return { ok: true as const };
        await throttle.fail(key);
      }
      const d = db(req);
      const [user] = await d
        .select({
          id: s.users.id,
          fullName: s.users.fullName,
          role: s.users.role,
          locale: s.users.locale,
          isActive: s.users.isActive,
        })
        .from(s.users)
        .where(eq(s.users.email, email))
        .limit(1);
      if (!user?.isActive || !opts.mail) return { ok: true as const };

      const token = randomBytes(32).toString('base64url');
      const now = new Date();
      await d
        .update(s.passwordResets)
        .set({ usedAt: now })
        .where(and(eq(s.passwordResets.userId, user.id), isNull(s.passwordResets.usedAt)));
      await d.insert(s.passwordResets).values({
        userId: user.id,
        tokenHash: sha256Hex(token),
        ip: ip.slice(0, 45),
        expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MIN * 60_000),
      });
      const base = opts.appUrl.replace(/\/+$/, '');
      const link = `${base}/reset-password?token=${token}`;
      try {
        const sent = await opts.mail.deliver({
          to: email,
          ...resetMail({ name: user.fullName, link, locale: user.locale }),
        });
        req.log.info({ userId: user.id, sent }, 'parolni tiklash havolasi');
      } catch (err) {
        // Javob bir xil qoladi; sabab — logda (egasi sinov xati bilan tekshiradi).
        req.log.error({ err, userId: user.id }, 'parolni tiklash xati yuborilmadi');
      }
      return { ok: true as const };
    },
  );

  app.post(
    '/auth/password/reset',
    {
      schema: {
        tags: ['auth'],
        summary: 'Havoladagi token bilan yangi parol',
        body: resetPasswordRequestSchema,
        response: { 200: okSchema },
      },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (req) => {
      const d = db(req);
      const now = new Date();
      const [row] = await d
        .select({ id: s.passwordResets.id, userId: s.passwordResets.userId })
        .from(s.passwordResets)
        .innerJoin(s.users, eq(s.users.id, s.passwordResets.userId))
        .where(
          and(
            eq(s.passwordResets.tokenHash, sha256Hex(req.body.token)),
            isNull(s.passwordResets.usedAt),
            gt(s.passwordResets.expiresAt, now),
            eq(s.users.isActive, true),
          ),
        )
        .limit(1);
      if (!row) {
        throw AppError.badRequest(
          'Havola eskirgan yoki allaqachon ishlatilgan. Yangisini so‘rang.',
          {
            field: 'token',
          },
        );
      }
      // Bir marta: avval belgilanadi (parallel so'rov ikkinchi marta ishlata olmaydi).
      const [res] = await d
        .update(s.passwordResets)
        .set({ usedAt: now })
        .where(and(eq(s.passwordResets.id, row.id), isNull(s.passwordResets.usedAt)));
      if (res.affectedRows !== 1) {
        throw AppError.badRequest('Havola allaqachon ishlatilgan.', { field: 'token' });
      }
      await d
        .update(s.users)
        .set({ passwordHash: await hashPassword(req.body.newPassword), mustChangePassword: false })
        .where(eq(s.users.id, row.userId));
      await revokeAllUserTokens(d, row.userId);
      await d.insert(s.auditLogs).values({
        userId: row.userId,
        action: 'user.password_reset',
        entity: 'user',
        entityId: null,
        before: null,
        after: null,
        ip: clientIp(req).slice(0, 45),
      });
      req.log.info({ userId: row.userId }, 'parol pochta orqali tiklandi');
      return { ok: true as const };
    },
  );

  done();
};
