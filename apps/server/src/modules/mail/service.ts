import type { MailSettings, MailSettingsUpdate } from '@smy/shared';
import { mailSettingsUpdateSchema } from '@smy/shared';
import { eq } from 'drizzle-orm';
import { createTransport } from 'nodemailer';
import { z } from 'zod';
import type { Db } from '../../db/client';
import * as s from '../../db/schema';
import { AppError } from '../../lib/errors';
import type { SecretBox } from '../../lib/secret-box';

/**
 * S3: elektron pochta (SMTP). Sozlama SMY Control → Sozlamalar dan kiritiladi va `settings` jadvalida
 * saqlanadi; parol SecretBox bilan shifrlangan — `.env` ga
 * yozish shart emas. nodemailer — sof JS (CLAUDE.md §14).
 */
export const MAIL_SETTINGS_KEY = 'mail.smtp';

const storedSchema = z.object({
  host: z.string(),
  port: z.number().int(),
  secure: z.boolean(),
  user: z.string(),
  passEnc: z.string(),
  fromName: z.string(),
});
type Stored = z.infer<typeof storedSchema>;

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Xat yuboruvchi. Testlarda — soxta (yuborilgan xatlar ro'yxatga yoziladi). */
export type MailSend = (
  smtp: { host: string; port: number; secure: boolean; user: string; pass: string; from: string },
  msg: MailMessage,
) => Promise<void>;

export const smtpSend: MailSend = async (smtp, msg) => {
  const transport = createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: { user: smtp.user, pass: smtp.pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  try {
    await transport.sendMail({ from: smtp.from, ...msg });
  } finally {
    transport.close();
  }
};

/** `"SMY Control" <noreply@example.com>` — nom ichidagi qo'shtirnoq olib tashlanadi. */
const fromHeader = (name: string, email: string) =>
  `"${name.replace(/["\\\r\n]/g, '')}" <${email}>`;

export class MailService {
  constructor(
    private readonly db: Db,
    private readonly box: SecretBox | null,
    private readonly send: MailSend = smtpSend,
  ) {}

  private async load(): Promise<Stored | null> {
    const [row] = await this.db
      .select({ value: s.settings.value })
      .from(s.settings)
      .where(eq(s.settings.key, MAIL_SETTINGS_KEY))
      .limit(1);
    const parsed = storedSchema.safeParse(row?.value);
    return parsed.success ? parsed.data : null;
  }

  async status(): Promise<MailSettings> {
    const st = await this.load();
    const pass = st && this.box ? this.box.open(st.passEnc) : null;
    return {
      configured: Boolean(st && pass),
      canStore: this.box !== null,
      host: st?.host ?? null,
      port: st?.port ?? null,
      secure: st?.secure ?? true,
      user: st?.user ?? null,
      fromName: st?.fromName ?? null,
      hasPassword: Boolean(pass),
    };
  }

  async save(input: MailSettingsUpdate): Promise<MailSettings> {
    const box = this.box;
    if (!box) {
      throw AppError.serviceUnavailable('Serverda shifrlash kaliti yo‘q (SETTINGS_ENCRYPTION_KEY)');
    }
    const body = mailSettingsUpdateSchema.parse(input);
    const prev = await this.load();
    const passEnc = body.password ? box.seal(body.password) : prev?.passEnc;
    if (!passEnc) throw AppError.badRequest('Parolni kiriting', { field: 'password' });
    const value: Stored = {
      host: body.host,
      port: body.port,
      secure: body.secure,
      user: body.user,
      passEnc,
      fromName: body.fromName,
    };
    await this.db
      .insert(s.settings)
      .values({ key: MAIL_SETTINGS_KEY, value })
      .onDuplicateKeyUpdate({ set: { value } });
    return this.status();
  }

  async clear(): Promise<MailSettings> {
    await this.db.delete(s.settings).where(eq(s.settings.key, MAIL_SETTINGS_KEY));
    return this.status();
  }

  /** Sozlanmagan bo'lsa — false (xato emas). SMTP xatosi — tashqariga uzatiladi. */
  async deliver(msg: MailMessage): Promise<boolean> {
    const st = await this.load();
    const pass = st && this.box ? this.box.open(st.passEnc) : null;
    if (!st || !pass) return false;
    await this.send(
      {
        host: st.host,
        port: st.port,
        secure: st.secure,
        user: st.user,
        pass,
        from: fromHeader(st.fromName, st.user),
      },
      msg,
    );
    return true;
  }
}
