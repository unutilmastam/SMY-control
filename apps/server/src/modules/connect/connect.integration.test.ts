import { API_PREFIX, EMPTY_APP_ABOUT, REGION_DEFAULTS } from '@smy/shared';
import { CONNECT_HEADERS, syncResponseSchema } from '@smy/shared/connect';
import type { FastifyInstance } from 'fastify';
import type { RowDataPacket } from 'mysql2';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app';
import { loadEnv } from '../../config';
import { ensureOwner } from '../../db/bootstrap';
import { createDatabase, type Database } from '../../db/client';
import { runMigrations } from '../../db/migrate';
import { generateSigningKeys, loadSigningKeys, verifyLicenseToken } from '../../lib/signing';
import { connectSignature } from './routes';

const url = process.env.TEST_DATABASE_URL;
const keys = loadSigningKeys(generateSigningKeys().privatePem);

describe.skipIf(!url)('SMY: kirish, loyihalar va connect/sync (MySQL)', () => {
  let database: Database;
  let app: FastifyInstance;
  let token = '';
  let connectKey = '';

  const api = (path: string) => `${API_PREFIX}${path}`;
  const auth = () => ({ authorization: `Bearer ${token}` });

  const sync = (body: unknown, opts: { time?: number; key?: string; slug?: string } = {}) => {
    const raw = JSON.stringify(body);
    const time = String(opts.time ?? Date.now());
    return app.inject({
      method: 'POST',
      url: api('/connect/sync'),
      headers: {
        'content-type': 'application/json',
        [CONNECT_HEADERS.project]: opts.slug ?? 'barff',
        [CONNECT_HEADERS.time]: time,
        [CONNECT_HEADERS.signature]: connectSignature(opts.key ?? connectKey, time, raw),
      },
      payload: raw,
    });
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
    app = await buildApp({ env: loadEnv({ NODE_ENV: 'test' }), database, signingKeys: keys });

    const login = await app.inject({
      method: 'POST',
      url: api('/auth/login'),
      payload: { login: 'owner', password: 'boshlangich-parol', app: 'smy' },
    });
    expect(login.statusCode).toBe(200);
    token = login.json<{ accessToken: string }>().accessToken;
    const change = await app.inject({
      method: 'POST',
      url: api('/auth/change-password'),
      headers: auth(),
      payload: { currentPassword: 'boshlangich-parol', newPassword: 'Yangi-parol-2027' },
    });
    expect(change.statusCode).toBe(200);
  });

  afterAll(async () => {
    await app.close();
  });

  it('ikkinchi marta egasi yaratilmaydi', async () => {
    expect(await ensureOwner(database.db, 'boshqa', 'boshqa-parol-1')).toBe('exists');
  });

  it('tokensiz vendor yo‘llari yopiq', async () => {
    const res = await app.inject({ method: 'GET', url: api('/vendor/projects') });
    expect(res.statusCode).toBe(401);
  });

  it('loyiha yaratiladi, ulash kaliti bir marta beriladi', async () => {
    const res = await app.inject({
      method: 'POST',
      url: api('/vendor/projects'),
      headers: auth(),
      payload: {
        slug: 'barff',
        name: 'BARFF Diler',
        url: 'https://diler.barff.uz',
        clientName: 'BARFF',
        plan: 'Standart',
        monthlyFee: 500_000,
        trialDays: 30,
      },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json<{ connectKey: string; publicKey: string }>();
    expect(body.connectKey).toMatch(/^[\w-]{43}$/);
    expect(body.publicKey).toBe(keys.publicKey);
    connectKey = body.connectKey;

    const again = await app.inject({
      method: 'GET',
      url: api('/vendor/p/barff/connect'),
      headers: auth(),
    });
    expect(again.json<{ connectKey: string | null }>().connectKey).toBeNull();

    const dup = await app.inject({
      method: 'POST',
      url: api('/vendor/projects'),
      headers: auth(),
      payload: {
        slug: 'barff',
        name: 'Ikkinchi',
        url: null,
        clientName: 'Ikkinchi',
        plan: 'Standart',
        monthlyFee: 0,
        trialDays: 0,
      },
    });
    expect(dup.statusCode).toBe(409);
  });

  it('ulanmagan loyiha hisoboti — 409 NOT_CONNECTED', async () => {
    const res = await app.inject({
      method: 'GET',
      url: api('/vendor/p/barff/health'),
      headers: auth(),
    });
    expect(res.statusCode).toBe(409);
  });

  it('S6: dizaynlar — standart hammasi yoqilgan; o‘zgarsa sync javobida keladi', async () => {
    const get = await app.inject({
      method: 'GET',
      url: api('/vendor/p/barff/designs'),
      headers: auth(),
    });
    expect(get.statusCode).toBe(200);
    expect(get.json<{ diler: { softClassic: boolean } }>().diler.softClassic).toBe(true);
    expect(get.json<{ admin: { soft: boolean } }>().admin.soft).toBe(true);
    const bad = await app.inject({
      method: 'PUT',
      url: api('/vendor/p/barff/designs'),
      headers: auth(),
      payload: {
        admin: { classic: false, soft: false },
        diler: { classic: true, soft: true },
        ombor: { classic: true, soft: true },
        kuryer: { classic: true, soft: true },
      },
    });
    expect(bad.statusCode).toBe(400);
    const put = await app.inject({
      method: 'PUT',
      url: api('/vendor/p/barff/designs'),
      headers: auth(),
      payload: {
        admin: { classic: true, soft: false },
        diler: { classic: true, soft: true, softClassic: true },
        ombor: { classic: false, soft: true },
        kuryer: { classic: true, soft: true },
      },
    });
    expect(put.statusCode).toBe(200);
    const res = await sync({ appVersion: '0.0.0+abc1234' });
    const body = syncResponseSchema.parse(res.json());
    expect(body.config.designs.admin).toEqual({ classic: true, soft: false, softClassic: false });
    expect(body.config.designs.ombor).toEqual({ classic: false, soft: true, softClassic: false });
    // S7: Agent — uchinchi dizayn standart yoqilgan.
    expect(body.config.designs.diler.softClassic).toBe(true);
  });

  it('sync: imzolangan litsenziya va sozlamalar qaytadi, hisobot saqlanadi', async () => {
    const health = {
      version: '0.0.0+abc1234',
      startedAt: new Date().toISOString(),
      uptimeSec: 120,
      db: 'ok',
      errors24h: 0,
      lastMigration: null,
    };
    const res = await sync({ appVersion: '0.0.0+abc1234', health });
    expect(res.statusCode).toBe(200);
    const body = syncResponseSchema.parse(res.json());
    const lic = verifyLicenseToken(body.license, keys.publicKey);
    expect(lic?.pid).toBe('barff');
    expect(lic?.manualLock).toBe(false);
    expect(body.config.region.domainLock).toBe(true);

    const h = await app.inject({
      method: 'GET',
      url: api('/vendor/p/barff/health'),
      headers: auth(),
    });
    expect(h.statusCode).toBe(200);
    expect(h.json<{ uptimeSec: number }>().uptimeSec).toBe(120);

    const list = await app.inject({ method: 'GET', url: api('/vendor/projects'), headers: auth() });
    const items = list.json<{ items: { online: boolean; appVersion: string }[] }>().items;
    expect(items[0]?.online).toBe(true);
    expect(items[0]?.appVersion).toBe('0.0.0+abc1234');
  });

  it('sync: noto‘g‘ri imzo, eski vaqt, takror va boshqa loyiha rad etiladi', async () => {
    expect((await sync({ appVersion: 'x' }, { key: 'boshqa-kalit' })).statusCode).toBe(401);
    expect((await sync({ appVersion: 'x' }, { slug: 'yoq-loyiha' })).statusCode).toBe(401);
    expect((await sync({ appVersion: 'x' }, { time: Date.now() - 10 * 60_000 })).statusCode).toBe(
      401,
    );
    const t = Date.now() + 1000;
    expect((await sync({ appVersion: 'x' }, { time: t })).statusCode).toBe(200);
    expect((await sync({ appVersion: 'x' }, { time: t })).statusCode).toBe(401);
  });

  it('blok va to‘lov litsenziyaga darhol tushadi', async () => {
    const lock = await app.inject({
      method: 'POST',
      url: api('/vendor/p/barff/subscription/lock'),
      headers: auth(),
      payload: { reason: 'To‘lov kechikdi' },
    });
    expect(lock.statusCode).toBe(200);
    let res = await sync({ appVersion: 'x' }, { time: Date.now() + 2000 });
    let lic = verifyLicenseToken(syncResponseSchema.parse(res.json()).license, keys.publicKey);
    expect(lic?.manualLock).toBe(true);
    expect(lic?.lockReason).toBe('To‘lov kechikdi');

    await app.inject({
      method: 'POST',
      url: api('/vendor/p/barff/subscription/unlock'),
      headers: auth(),
      payload: { reason: 'To‘landi' },
    });
    const before = lic?.paidUntil ?? '';
    const ext = await app.inject({
      method: 'POST',
      url: api('/vendor/p/barff/subscription/extend'),
      headers: auth(),
      payload: { months: 2, amount: 1_000_000, method: 'CASH', paidAt: '2026-12-20' },
    });
    expect(ext.statusCode).toBe(200);
    res = await sync({ appVersion: 'x' }, { time: Date.now() + 3000 });
    lic = verifyLicenseToken(syncResponseSchema.parse(res.json()).license, keys.publicKey);
    expect(lic?.manualLock).toBe(false);
    expect(new Date(lic?.paidUntil ?? 0).getTime()).toBeGreaterThan(new Date(before).getTime());

    const pays = await app.inject({
      method: 'GET',
      url: api('/vendor/p/barff/payments'),
      headers: auth(),
    });
    expect(pays.json<{ items: unknown[] }>().items).toHaveLength(1);
  });

  it('yangi ulash kaliti — eskisi ishlamaydi', async () => {
    const res = await app.inject({
      method: 'POST',
      url: api('/vendor/p/barff/connect/key'),
      headers: auth(),
    });
    const fresh = res.json<{ connectKey: string }>().connectKey;
    expect(fresh).not.toBe(connectKey);
    expect((await sync({ appVersion: 'x' }, { time: Date.now() + 4000 })).statusCode).toBe(401);
    connectKey = fresh;
    expect((await sync({ appVersion: 'x' }, { time: Date.now() + 5000 })).statusCode).toBe(200);
  });

  it('birinchi ulanishda eski ma’lumotlar bir marta ko‘chiriladi', async () => {
    const created = await app.inject({
      method: 'POST',
      url: api('/vendor/projects'),
      headers: auth(),
      payload: {
        slug: 'eski-loyiha',
        name: 'Eski loyiha',
        url: null,
        clientName: 'Yangi',
        plan: 'Standart',
        monthlyFee: 0,
        trialDays: 30,
      },
    });
    const key = created.json<{ connectKey: string }>().connectKey;
    const data = {
      installId: '01JAAAAAAAAAAAAAAAAAAAAAAA',
      clientName: 'BARFF',
      plan: 'Premium',
      monthlyFee: 750_000,
      paidUntil: '2027-03-31T18:59:59.999Z',
      graceDays: 5,
      manualLock: false,
      lockReason: null,
      navHidden: true,
      region: { ...REGION_DEFAULTS, domainLock: false },
      about: { ...EMPTY_APP_ABOUT, telegram: 'smy_tech' },
      setupControls: { mockPurge: false, fullReset: true },
      resetKey: { hash: 'a'.repeat(64), createdAt: '2026-11-01T10:00:00.000Z' },
      payments: [
        {
          id: '01JBBBBBBBBBBBBBBBBBBBBBBB',
          amount: 1_500_000,
          months: 2,
          method: 'CASH' as const,
          paidAt: '2026-11-01T07:00:00.000Z',
          periodFrom: '2026-11-01',
          periodTo: '2027-01-31',
          note: null,
        },
      ],
    };
    const opts = { slug: 'eski-loyiha', key };
    let res = await sync({ appVersion: 'x', import: data }, { ...opts, time: Date.now() + 6000 });
    expect(res.statusCode).toBe(200);
    let body = syncResponseSchema.parse(res.json());
    expect(body.imported).toBe(true);
    const lic = verifyLicenseToken(body.license, keys.publicKey);
    expect(lic?.paidUntil).toBe(data.paidUntil);
    expect(lic?.iid).toBe(data.installId);
    expect(lic?.graceDays).toBe(5);
    expect(body.config.navHidden).toBe(true);
    expect(body.config.resetKeyHash).toBe('a'.repeat(64));
    expect(body.config.resetKeyCreatedAt).toBe(data.resetKey.createdAt);
    expect(body.config.setupControls.mockPurge).toBe(false);
    expect(body.payments.map((p) => p.id)).toEqual([data.payments[0]?.id]);

    // Qayta yuborilsa — e'tiborsiz (SMY'dagi o'zgarishlar ustidan yozilmaydi).
    res = await sync(
      { appVersion: 'x', import: { ...data, paidUntil: '2030-01-01T00:00:00.000Z' } },
      { ...opts, time: Date.now() + 7000 },
    );
    body = syncResponseSchema.parse(res.json());
    expect(verifyLicenseToken(body.license, keys.publicKey)?.paidUntil).toBe(data.paidUntil);

    const pays = await app.inject({
      method: 'GET',
      url: api('/vendor/p/eski-loyiha/payments'),
      headers: auth(),
    });
    const items = pays.json<{ items: { id: string; amount: number }[] }>().items;
    expect(items).toEqual([
      expect.objectContaining({ id: data.payments[0]?.id, amount: 1_500_000 }),
    ]);
  });

  it('SMY o‘zi uchun qobiq yo‘llari ishlaydi', async () => {
    const st = await app.inject({ method: 'GET', url: api('/license/status'), headers: auth() });
    expect(st.json<{ state: string }>().state).toBe('ACTIVE');
    const n = await app.inject({ method: 'GET', url: api('/notifications'), headers: auth() });
    expect(n.statusCode).toBe(200);
  });
});
