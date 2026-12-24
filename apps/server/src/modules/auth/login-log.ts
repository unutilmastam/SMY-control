import { describeDevice } from '@smy/shared/control';
import type { FastifyRequest } from 'fastify';
import * as s from '../../db/schema';
import { clientIp } from '../../lib/runtime';

/** S3: muvaffaqiyatli kirish — faoliyat jurnaliga va bildirishnomaga (xato kirishni to'xtatmaydi). */
export async function recordLogin(req: FastifyRequest, userId: number, method: string) {
  const database = req.server.database;
  if (!database) return;
  const device = describeDevice(req.headers['user-agent']);
  const ip = clientIp(req).slice(0, 45);
  try {
    await database.db.insert(s.auditLogs).values({
      userId,
      action: 'auth.login',
      entity: 'user',
      entityId: null,
      before: null,
      after: { device, method },
      ip,
    });
    await req.server.notifier?.toUser(userId, {
      type: 'LOGIN',
      title: 'Hisobingizga kirildi',
      body: `${device} · ${method} · IP ${ip}`,
      link: '/activity',
    });
  } catch (err) {
    req.log.warn({ err }, 'kirish jurnalga yozilmadi');
  }
}
