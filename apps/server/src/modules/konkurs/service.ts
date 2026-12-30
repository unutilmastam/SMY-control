import { createHash, createHmac, randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../../db/client';
import * as s from '../../db/schema';
import { AppError } from '../../lib/errors';
import type { SecretBox } from '../../lib/secret-box';

/**
 * K2: BARFF konkurs boti — SMY Control'dagi alohida "Konkurs" oynasi. Konkurs serveri o'z
 * `/smy/v1/*` API'sini beradi; SMY har so'rovni umumiy kalit bilan imzolab, uning nomidan yuboradi
 * (kalit brauzerga chiqmaydi, `settings` jadvalida shifrlangan).
 */
export const KONKURS_SETTINGS_KEY = 'konkurs.connection';
export const KONKURS_PREFIX = '/smy/v1';
const storedSchema = z.object({ url: z.string(), keyEnc: z.string() });
type Stored = z.infer<typeof storedSchema>;

export type KonkursFetch = (url: string, init: RequestInit) => Promise<Response>;

export function konkursSignature(
  key: string,
  time: string,
  method: string,
  url: string,
  actor: string,
  body: string,
): string {
  const bodyHash = createHash('sha256').update(body).digest('hex');
  return createHmac('sha256', key)
    .update(`${time}.${method.toUpperCase()}.${url}.${actor}.${bodyHash}`)
    .digest('hex');
}

export class KonkursService {
  constructor(
    private readonly db: Db,
    private readonly box: SecretBox | null,
    private readonly doFetch: KonkursFetch = (u, i) => fetch(u, i),
  ) {}

  private async load(): Promise<Stored | null> {
    const [row] = await this.db
      .select({ value: s.settings.value })
      .from(s.settings)
      .where(eq(s.settings.key, KONKURS_SETTINGS_KEY))
      .limit(1);
    const p = storedSchema.safeParse(row?.value);
    return p.success ? p.data : null;
  }

  async status(): Promise<{ configured: boolean; url: string | null }> {
    const st = await this.load();
    return { configured: Boolean(st && this.box?.open(st.keyEnc)), url: st?.url ?? null };
  }

  /** Kalit berilmasa — oldingisi qoladi. */
  async save(
    url: string,
    key: string | null,
  ): Promise<{ configured: boolean; url: string | null }> {
    if (!this.box)
      throw AppError.serviceUnavailable('Serverda shifrlash kaliti yo‘q (SETTINGS_ENCRYPTION_KEY)');
    const prev = await this.load();
    const keyEnc = key ? this.box.seal(key) : prev?.keyEnc;
    if (!keyEnc) throw AppError.badRequest('Ulash kalitini kiriting', { field: 'key' });
    const value: Stored = { url: url.replace(/\/+$/, ''), keyEnc };
    await this.db
      .insert(s.settings)
      .values({ key: KONKURS_SETTINGS_KEY, value })
      .onDuplicateKeyUpdate({ set: { value } });
    return this.status();
  }

  async clear(): Promise<void> {
    await this.db.delete(s.settings).where(eq(s.settings.key, KONKURS_SETTINGS_KEY));
  }

  static newKey(): string {
    return randomBytes(32).toString('base64url');
  }

  /** Konkurs serveriga imzolangan so'rov. `path` — `/status`, `/participants?q=..` kabi. */
  async forward(method: string, path: string, body: string, actor: string): Promise<Response> {
    const st = await this.load();
    const key = st ? this.box?.open(st.keyEnc) : null;
    if (!st || !key)
      throw AppError.conflict('Konkurs serveri ulanmagan', { reason: 'NOT_CONFIGURED' });
    const url = `${KONKURS_PREFIX}${path}`;
    const time = String(Date.now());
    const a = encodeURIComponent(actor.slice(0, 60));
    const headers: Record<string, string> = {
      'x-smy-time': time,
      'x-smy-actor': a,
      'x-smy-signature': konkursSignature(key, time, method, url, a, body),
      accept: 'application/json',
    };
    if (body) headers['content-type'] = 'application/json';
    try {
      return await this.doFetch(`${st.url}${url}`, {
        method,
        headers,
        ...(body ? { body } : {}),
        redirect: 'error',
        signal: AbortSignal.timeout(method === 'GET' ? 30_000 : 60_000),
      });
    } catch {
      throw AppError.serviceUnavailable('Konkurs serveriga ulanib bo‘lmadi');
    }
  }
}
