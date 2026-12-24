import { mailSettingsSchema, mailSettingsUpdateSchema, mailTestSchema } from '@smy/shared';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { AppError } from '../../lib/errors';
import { requireRole } from '../../plugins/auth';
import type { MailService } from './service';
import { testMail } from './texts';

export interface MailRoutesOptions {
  mail: MailService | null;
}

/** S3: SMY Control → Sozlamalar → Elektron pochta. Faqat egasi (VENDOR). */
export const mailRoutes: FastifyPluginCallbackZod<MailRoutesOptions> = (app, opts, done) => {
  const admin = requireRole('VENDOR');
  const svc = () => {
    if (!opts.mail) throw AppError.serviceUnavailable('Baza ulanmagan');
    return opts.mail;
  };

  app.get(
    '/mail',
    {
      preHandler: admin,
      schema: {
        tags: ['mail'],
        summary: 'Pochta (SMTP) holati — parolsiz',
        response: { 200: mailSettingsSchema },
      },
    },
    () => svc().status(),
  );

  app.put(
    '/mail',
    {
      preHandler: admin,
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        tags: ['mail'],
        summary: 'Pochta (SMTP) sozlamasini saqlash; parol shifrlanadi',
        body: mailSettingsUpdateSchema,
        response: { 200: mailSettingsSchema },
      },
    },
    (req) => svc().save(req.body),
  );

  app.delete(
    '/mail',
    {
      preHandler: admin,
      schema: {
        tags: ['mail'],
        summary: 'Pochta sozlamasini o‘chirish',
        response: { 200: mailSettingsSchema },
      },
    },
    () => svc().clear(),
  );

  app.post(
    '/mail/test',
    {
      preHandler: admin,
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        tags: ['mail'],
        summary: 'Sinov xati',
        body: mailTestSchema,
        response: { 200: z.object({ ok: z.literal(true) }) },
      },
    },
    async (req) => {
      let sent: boolean;
      try {
        sent = await svc().deliver({ to: req.body.to, ...testMail() });
      } catch (err) {
        req.log.warn({ err }, 'pochta: sinov xati yuborilmadi');
        // SMTP xabari foydalanuvchiga — sozlamani tuzatishga yordam beradi (parol ko'rinmaydi).
        const reason = err instanceof Error ? err.message.slice(0, 200) : '';
        throw AppError.badRequest(`Xat yuborilmadi: ${reason}`, { field: 'smtp' });
      }
      if (!sent) throw AppError.badRequest('Pochta hali sozlanmagan');
      return { ok: true as const };
    },
  );

  done();
};
