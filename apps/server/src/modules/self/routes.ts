import {
  EMPTY_APP_ABOUT,
  appAboutSchema,
  chatThreadListSchema,
  licenseStatusSchema,
  meTelegramSchema,
  notificationListSchema,
  pushConfigSchema,
} from '@smy/shared';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { requireAuth } from '../../plugins/auth';

/** SMY o'zi obunasiz: umumiy ilova qobig'i (packages/core) kutadigan holat — doim faol. */
const FOREVER = '2099-12-31T18:59:59.999Z';

/**
 * Umumiy ilova qobig'i (packages/core) so'raydigan, lekin SMY'da kerak bo'lmagan yo'llar:
 * bo'sh javob — konsolda xato chiqmasin, ekranlar to'g'ri ishlasin.
 */
export const selfRoutes: FastifyPluginCallbackZod = (app, _opts, done) => {
  const auth = requireAuth({ allowPasswordChange: true });

  app.get(
    '/license/status',
    { preHandler: auth, schema: { response: { 200: licenseStatusSchema } } },
    () =>
      Promise.resolve({
        state: 'ACTIVE' as const,
        reason: 'PAID' as const,
        paidUntil: FOREVER,
        daysLeft: 9999,
        graceEndsAt: FOREVER,
        graceDaysLeft: null,
        fee: null,
        recentPayments: null,
        subscriptionNavHidden: true,
      }),
  );

  app.get('/about', { schema: { response: { 200: appAboutSchema } } }, () =>
    Promise.resolve(EMPTY_APP_ABOUT),
  );

  app.get(
    '/notifications',
    { preHandler: auth, schema: { response: { 200: notificationListSchema } } },
    () => Promise.resolve({ items: [], unread: 0 }),
  );
  app.get(
    '/chat/threads',
    { preHandler: auth, schema: { response: { 200: chatThreadListSchema } } },
    () => Promise.resolve({ items: [], unread: 0 }),
  );
  app.get(
    '/push/config',
    { preHandler: auth, schema: { response: { 200: pushConfigSchema } } },
    () => Promise.resolve({ publicKey: null }),
  );
  app.get(
    '/me/telegram',
    { preHandler: auth, schema: { response: { 200: meTelegramSchema } } },
    () =>
      Promise.resolve({ available: false, botUsername: null, connected: false, username: null }),
  );
  done();
};
