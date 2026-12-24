import { and, desc, eq, isNull, lt, sql } from 'drizzle-orm';
import type { Db } from '../../db/client';
import * as s from '../../db/schema';
import type { WebPushSender } from '../../lib/web-push';
import type { MailService } from '../mail/service';
import { alertMail } from '../mail/texts';

/** Bildirishnoma turlari (ilova ichida ikonka/rang shu bo'yicha). */
export type NotifyType =
  | 'PROJECT_OFFLINE'
  | 'PROJECT_ONLINE'
  | 'LICENSE_EXPIRING'
  | 'LICENSE_EXPIRED'
  | 'PAYMENT'
  | 'LOGIN'
  | 'SECURITY'
  | 'TEST';

export interface NotifyInput {
  type: NotifyType;
  title: string;
  body?: string | null;
  /** Ichki yo'l: `/?p=barff` (loyiha tanlanadi). */
  link?: string | null;
  /** Pochtaga ham nusxa (foydalanuvchi o'chirmagan bo'lsa). */
  email?: boolean;
}

export interface NotifierOptions {
  db: Db;
  push: WebPushSender | null;
  mail: MailService | null;
  appUrl: string;
}

/**
 * S3: SMY Control bildirishnomalari — ilova ichidagi ro'yxat + web-push + (muhimlari) pochta.
 * Yuborishdagi xato asosiy amalni to'xtatmaydi (log bilan cheklanadi).
 */
export class Notifier {
  constructor(private readonly opts: NotifierOptions) {}

  get pushKey(): string | null {
    return this.opts.push?.publicKey ?? null;
  }

  /** Barcha faol egalarga. */
  async toOwners(input: NotifyInput): Promise<number> {
    const owners = await this.opts.db
      .select({ id: s.users.id })
      .from(s.users)
      .where(and(eq(s.users.role, 'VENDOR'), eq(s.users.isActive, true)));
    for (const o of owners) await this.toUser(o.id, input);
    return owners.length;
  }

  async toUser(userId: number, input: NotifyInput): Promise<void> {
    const { db } = this.opts;
    await db.insert(s.notifications).values({
      userId,
      type: input.type,
      title: input.title.slice(0, 160),
      body: input.body?.slice(0, 500) ?? null,
      link: input.link ?? null,
    });
    // Eskilarini tozalash: har foydalanuvchida oxirgi 500 tasi qoladi.
    const [old] = await db
      .select({ id: s.notifications.id })
      .from(s.notifications)
      .where(eq(s.notifications.userId, userId))
      .orderBy(desc(s.notifications.id))
      .limit(1)
      .offset(500);
    if (old) {
      await db
        .delete(s.notifications)
        .where(and(eq(s.notifications.userId, userId), lt(s.notifications.id, old.id)));
    }
    await this.sendPush(userId, input).catch(() => undefined);
    if (input.email) await this.sendMail(userId, input).catch(() => undefined);
  }

  /** Push: natija — yuborilgan qurilmalar soni. Eskirgan obunalar o'chiriladi. */
  async sendPush(userId: number, input: Pick<NotifyInput, 'title' | 'body' | 'link' | 'type'>) {
    const push = this.opts.push;
    if (!push) return 0;
    const subs = await this.opts.db
      .select()
      .from(s.pushSubscriptions)
      .where(eq(s.pushSubscriptions.userId, userId));
    let sent = 0;
    for (const sub of subs) {
      const res = await push.send(sub, {
        title: input.title,
        body: input.body ?? '',
        url: input.link ?? '/',
        tag: input.type,
        loud: input.type === 'PROJECT_OFFLINE',
      });
      if (res === 'gone') {
        await this.opts.db.delete(s.pushSubscriptions).where(eq(s.pushSubscriptions.id, sub.id));
      } else if (res === 'sent') {
        sent++;
        await this.opts.db
          .update(s.pushSubscriptions)
          .set({ lastUsedAt: new Date() })
          .where(eq(s.pushSubscriptions.id, sub.id));
      }
    }
    return sent;
  }

  private async sendMail(userId: number, input: NotifyInput) {
    const mail = this.opts.mail;
    if (!mail) return;
    const [u] = await this.opts.db
      .select({ email: s.users.email, prefs: s.users.prefs })
      .from(s.users)
      .where(eq(s.users.id, userId))
      .limit(1);
    if (!u?.email || u.prefs?.emailAlerts === false) return;
    const base = this.opts.appUrl.replace(/\/+$/, '');
    await mail.deliver({
      to: u.email,
      ...alertMail({
        title: input.title,
        body: input.body ?? null,
        link: base + (input.link ?? '/'),
      }),
    });
  }

  async unreadCount(userId: number): Promise<number> {
    const [row] = await this.opts.db
      .select({ n: sql<string | number>`count(*)` })
      .from(s.notifications)
      .where(and(eq(s.notifications.userId, userId), isNull(s.notifications.readAt)));
    return Number(row?.n ?? 0);
  }
}
