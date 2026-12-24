import { API_PREFIX } from '@smy/shared';
import type { FastifyInstance } from 'fastify';
import type { RowDataPacket } from 'mysql2';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app';
import { loadEnv } from '../../config';
import { ensureOwner } from '../../db/bootstrap';
import { createDatabase, type Database } from '../../db/client';
import { runMigrations } from '../../db/migrate';
import { generateSigningKeys, loadSigningKeys } from '../../lib/signing';
import type { MailMessage } from '../mail/service';

const url = process.env.TEST_DATABASE_URL;
const keys = loadSigningKeys(generateSigningKeys().privatePem);

describe.skipIf(!url)('S3: profil, pochta, push, bildirishnoma, monitoring (MySQL)', () => {
  let database: Database;
  let app: FastifyInstance;
  let token = '';
  const sent: MailMessage[] = [];
  const pushed: string[] = [];
  let probeOk = true;
  let now = new Date('2027-01-10T08:00:00.000Z');

  const api = (path: string) => `${API_PREFIX}${path}`;
  const auth = () => ({ authorization: `Bearer ${token}` });
  const login = async (password: string) => {
    const res = await app.inject({
      method: 'POST',
      url: api('/auth/login'),
      headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Safari/604.1' },
      payload: { login: 'owner', password },
    });
    return res;
  };

  beforeAll(async () => {
    database = createDatabase(url ?? '', { connectionLimit: 2 });
    await database.pool.query('SET FOREIGN_KEY_CHECKS = 0');
    const [rows] = await database.pool.query<(RowDataPacket & { t: string })[]>(
      'SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE()',
    );
    for (const r of rows) await database.pool.query(`DROP TABLE \`${r.t}\``);
    await database.pool.query('SET FOREIGN_KEY_CHECKS = 1');
    await runMigrations(database, () => undefined);
    await ensureOwner(database.db, 'owner', 'boshlangich-parol');
    app = await buildApp({
      env: loadEnv({ NODE_ENV: 'test' }),
      database,
      signingKeys: keys,
      now: () => now,
      mailSend: (_smtp, msg) => {
        sent.push(msg);
        return Promise.resolve();
      },
      pushFetch: (endpoint) => {
        pushed.push(endpoint);
        return Promise.resolve({ status: 201 });
      },
      probe: () =>
        Promise.resolve(
          probeOk
            ? { ok: true, ms: 120, error: null }
            : { ok: false, ms: 15000, error: 'HTTP 502' },
        ),
    });
    const res = await login('boshlangich-parol');
    expect(res.statusCode).toBe(200);
    token = res.json<{ accessToken: string }>().accessToken;
    const change = await app.inject({
      method: 'POST',
      url: api('/auth/change-password'),
      headers: auth(),
      payload: { currentPassword: 'boshlangich-parol', newPassword: 'Yangi-parol-2027' },
    });
    expect(change.statusCode).toBe(200);
    token = (await login('Yangi-parol-2027')).json<{ accessToken: string }>().accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('kirish — bildirishnoma va faoliyat jurnaliga yoziladi (qurilma nomi bilan)', async () => {
    const list = await app.inject({ method: 'GET', url: api('/notifications'), headers: auth() });
    expect(list.statusCode).toBe(200);
    const body = list.json<{
      unread: number;
      items: { type: string; body: string; link: string }[];
    }>();
    expect(body.unread).toBeGreaterThan(0);
    expect(body.items[0]?.type).toBe('LOGIN');
    expect(body.items[0]?.body).toContain('iPhone · Safari');
    const act = await app.inject({ method: 'GET', url: api('/activity'), headers: auth() });
    expect(act.json<{ items: { action: string }[] }>().items[0]?.action).toBe('auth.login');
    const read = await app.inject({
      method: 'POST',
      url: api('/notifications/read'),
      headers: auth(),
      payload: { all: true },
    });
    expect(read.statusCode).toBe(200);
    const after = await app.inject({ method: 'GET', url: api('/notifications'), headers: auth() });
    expect(after.json<{ unread: number }>().unread).toBe(0);
  });

  it('profil: ism, telefon, pochta; rasm yuklanadi va ochiladi', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: api('/auth/me'),
      headers: auth(),
      payload: { fullName: 'Admin Sinov', phone: '+998901234567', email: 'admin@example.com' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json<{ fullName: string; email: string }>()).toMatchObject({
      fullName: 'Admin Sinov',
      email: 'admin@example.com',
    });
    const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
    const up = await app.inject({
      method: 'POST',
      url: api('/auth/me/avatar'),
      headers: { ...auth(), 'content-type': 'image/png' },
      payload: png,
    });
    expect(up.statusCode).toBe(200);
    const avatarUrl = up.json<{ avatarUrl: string }>().avatarUrl;
    expect(avatarUrl).toMatch(/^\/api\/v1\/avatar\/[0-9A-Z]{26}\?v=/);
    const img = await app.inject({ method: 'GET', url: avatarUrl });
    expect(img.statusCode).toBe(200);
    expect(img.headers['content-type']).toBe('image/png');
    const bad = await app.inject({
      method: 'POST',
      url: api('/auth/me/avatar'),
      headers: { ...auth(), 'content-type': 'image/png' },
      payload: Buffer.from('<svg></svg>'),
    });
    expect(bad.statusCode).toBe(400);
  });

  it('pochta sozlanmaguncha tiklash xati ketmaydi; sozlangach — havola keladi va parol tiklanadi', async () => {
    await app.inject({
      method: 'POST',
      url: api('/auth/password/forgot'),
      payload: { email: 'admin@example.com' },
    });
    expect(sent).toHaveLength(0);
    const save = await app.inject({
      method: 'PUT',
      url: api('/mail'),
      headers: auth(),
      payload: {
        host: 'smtp.example.com',
        port: 465,
        secure: true,
        user: 'noreply@example.com',
        password: 'pochta-parol',
        fromName: 'SMY Control',
      },
    });
    expect(save.statusCode).toBe(200);
    expect(save.json<{ configured: boolean }>().configured).toBe(true);
    const test = await app.inject({
      method: 'POST',
      url: api('/mail/test'),
      headers: auth(),
      payload: { to: 'admin@example.com' },
    });
    expect(test.statusCode).toBe(200);
    expect(sent.pop()?.subject).toContain('sinov');

    const forgot = await app.inject({
      method: 'POST',
      url: api('/auth/password/forgot'),
      payload: { email: 'admin@example.com' },
    });
    expect(forgot.statusCode).toBe(200);
    const mail = sent.pop();
    expect(mail?.subject).toContain('parolni tiklash');
    const token32 = /reset-password\?token=([\w-]{43})/.exec(mail?.text ?? '')?.[1] ?? '';
    expect(token32).toHaveLength(43);
    const reset = await app.inject({
      method: 'POST',
      url: api('/auth/password/reset'),
      payload: { token: token32, newPassword: 'Tiklangan-2027' },
    });
    expect(reset.statusCode).toBe(200);
    const again = await app.inject({
      method: 'POST',
      url: api('/auth/password/reset'),
      payload: { token: token32, newPassword: 'Boshqa-parol-2027' },
    });
    expect(again.statusCode).toBe(400);
    const res = await login('Tiklangan-2027');
    expect(res.statusCode).toBe(200);
    token = res.json<{ accessToken: string }>().accessToken;
  });

  it('push: kalit avtomatik, obuna saqlanadi, sinov xabari yetadi', async () => {
    const cfg = await app.inject({ method: 'GET', url: api('/push/config'), headers: auth() });
    expect(cfg.json<{ publicKey: string | null }>().publicKey).toMatch(/^[\w-]{80,}$/);
    // Haqiqiy brauzer kaliti o'rniga — yaroqli P-256 ochiq kalit.
    const { createECDH, randomBytes } = await import('node:crypto');
    const ecdh = createECDH('prime256v1');
    ecdh.generateKeys();
    const sub = await app.inject({
      method: 'POST',
      url: api('/push/subscribe'),
      headers: auth(),
      payload: {
        endpoint: 'https://push.example.com/abc',
        keys: {
          p256dh: ecdh.getPublicKey().toString('base64url'),
          auth: randomBytes(16).toString('base64url'),
        },
      },
    });
    expect(sub.statusCode).toBe(200);
    const test = await app.inject({ method: 'POST', url: api('/push/test'), headers: auth() });
    expect(test.json<{ devices: number }>().devices).toBe(1);
    expect(pushed).toContain('https://push.example.com/abc');
  });

  it('monitoring: 3 marta javob bo‘lmasa — oflayn xabari (push + pochta), qaytsa — onlayn', async () => {
    const created = await app.inject({
      method: 'POST',
      url: api('/vendor/projects'),
      headers: auth(),
      payload: {
        slug: 'dokon',
        name: 'Do‘kon',
        url: 'https://dokon.example.com',
        clientName: 'Mijoz (MOCK)',
        plan: 'standard',
        monthlyFee: 100000,
        trialDays: 30,
      },
    });
    expect(created.statusCode).toBe(201);
    const run = () => app.inject({ method: 'POST', url: api('/monitor/run'), headers: auth() });
    expect((await run()).statusCode).toBe(200);
    let mon = (await app.inject({ method: 'GET', url: api('/monitor'), headers: auth() })).json<{
      items: { slug: string; up: boolean | null; ms: number | null; uptime: number | null }[];
    }>();
    expect(mon.items.find((i) => i.slug === 'dokon')).toMatchObject({
      up: true,
      ms: 120,
      uptime: 100,
    });

    probeOk = false;
    sent.length = 0;
    pushed.length = 0;
    for (let i = 0; i < 3; i++) {
      now = new Date(now.getTime() + 5 * 60_000);
      await run();
    }
    mon = (await app.inject({ method: 'GET', url: api('/monitor'), headers: auth() })).json();
    expect(mon.items.find((i) => i.slug === 'dokon')?.up).toBe(false);
    const list = await app.inject({ method: 'GET', url: api('/notifications'), headers: auth() });
    const top = list.json<{ items: { type: string; link: string }[] }>().items[0];
    expect(top).toMatchObject({ type: 'PROJECT_OFFLINE', link: '/?p=dokon' });
    expect(pushed.length).toBeGreaterThan(0);
    expect(sent.some((m) => m.subject.includes('ishlamayapti'))).toBe(true);

    probeOk = true;
    now = new Date(now.getTime() + 5 * 60_000);
    await run();
    const list2 = await app.inject({ method: 'GET', url: api('/notifications'), headers: auth() });
    expect(list2.json<{ items: { type: string }[] }>().items[0]?.type).toBe('PROJECT_ONLINE');
  });

  it('obuna muddati yaqinlashsa — bir marta eslatma', async () => {
    // Sinov muddati 30 kun: 27 kun o'tsa — "3 kun qoldi".
    now = new Date(now.getTime() + 27 * 86_400_000);
    await app.inject({ method: 'POST', url: api('/monitor/run'), headers: auth() });
    now = new Date(now.getTime() + 5 * 60_000);
    await app.inject({ method: 'POST', url: api('/monitor/run'), headers: auth() });
    const list = await app.inject({
      method: 'GET',
      url: api('/notifications?limit=100'),
      headers: auth(),
    });
    const expiring = list
      .json<{ items: { type: string }[] }>()
      .items.filter((i) => i.type === 'LICENSE_EXPIRING');
    expect(expiring).toHaveLength(1);
  });

  it('faol qurilmalar ro‘yxati va hammasidan chiqish', async () => {
    const list = await app.inject({ method: 'GET', url: api('/auth/sessions'), headers: auth() });
    expect(list.json<{ items: unknown[] }>().items.length).toBeGreaterThan(0);
    const revoke = await app.inject({
      method: 'POST',
      url: api('/auth/sessions/revoke-all'),
      headers: auth(),
    });
    expect(revoke.statusCode).toBe(200);
    const after = await app.inject({ method: 'GET', url: api('/auth/sessions'), headers: auth() });
    expect(after.json<{ items: unknown[] }>().items).toHaveLength(0);
  });
});
