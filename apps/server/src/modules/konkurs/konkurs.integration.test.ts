import { API_PREFIX } from '@smy/shared';
import { CONNECT_HEADERS, KONKURS_CONNECT_PATH } from '@smy/shared/connect';
import type { FastifyInstance } from 'fastify';
import type { RowDataPacket } from 'mysql2';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app';
import { loadEnv } from '../../config';
import { ensureOwner } from '../../db/bootstrap';
import { createDatabase, type Database } from '../../db/client';
import { runMigrations } from '../../db/migrate';
import { generateSigningKeys, loadSigningKeys } from '../../lib/signing';
import { konkursSignature } from './service';
import { connectSignature } from '../connect/routes';

const url = process.env.TEST_DATABASE_URL;
const keys = loadSigningKeys(generateSigningKeys().privatePem);

describe.skipIf(!url)('K2: Konkurs oynasi (MySQL)', () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const KEY = 'q'.repeat(43);
  let database: Database;
  let app: FastifyInstance;
  let token = '';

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
      konkursFetch: (u, init) => {
        calls.push({ url: u, init });
        const h = init.headers as Record<string, string>;
        const path = u.replace('https://konkurs.example.uz', '');
        const ok =
          konkursSignature(
            KEY,
            h['x-smy-time'] ?? '',
            String(init.method),
            path,
            h['x-smy-actor'] ?? '',
            typeof init.body === 'string' ? init.body : '',
          ) === h['x-smy-signature'];
        if (!ok)
          return Promise.resolve(
            new Response('{"error":"unauthorized"}', {
              status: 401,
              headers: { 'content-type': 'application/json' },
            }),
          );
        if (path.startsWith('/smy/v1/export.csv'))
          return Promise.resolve(
            new Response('Raqam;Holat', {
              headers: {
                'content-type': 'text/csv',
                'content-disposition': 'attachment; filename="x.csv"',
              },
            }),
          );
        return Promise.resolve(
          new Response(
            JSON.stringify({ ok: true, path, method: init.method, body: init.body ?? null }),
            { headers: { 'content-type': 'application/json' } },
          ),
        );
      },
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

  it('ulanmagan — 409; kalitsiz saqlab bo‘lmaydi', async () => {
    const st = await app.inject({
      method: 'GET',
      url: api('/konkurs/connection'),
      headers: auth(),
    });
    expect(st.json()).toEqual({ configured: false, url: null });
    const r = await app.inject({ method: 'GET', url: api('/konkurs/api/status'), headers: auth() });
    expect(r.statusCode).toBe(409);
    const bad = await app.inject({
      method: 'PUT',
      url: api('/konkurs/connection'),
      headers: auth(),
      payload: { url: 'https://konkurs.example.uz', key: null },
    });
    expect(bad.statusCode).toBe(400);
  });

  it('tokensiz — 401', async () => {
    const r = await app.inject({ method: 'GET', url: api('/konkurs/connection') });
    expect(r.statusCode).toBe(401);
  });

  it('ulash, imzolangan proksi, kalit qaytarilmaydi', async () => {
    const k = await app.inject({ method: 'POST', url: api('/konkurs/new-key'), headers: auth() });
    expect(k.json<{ key: string }>().key.length).toBeGreaterThanOrEqual(43);
    const save = await app.inject({
      method: 'PUT',
      url: api('/konkurs/connection'),
      headers: auth(),
      payload: { url: 'https://konkurs.example.uz/', key: KEY },
    });
    expect(save.json()).toEqual({ configured: true, url: 'https://konkurs.example.uz' });
    expect(save.body).not.toContain(KEY);
    const g = await app.inject({
      method: 'GET',
      url: api('/konkurs/api/participants?q=Aziz&page=2'),
      headers: auth(),
    });
    expect(g.statusCode).toBe(200);
    expect(g.json()).toMatchObject({
      ok: true,
      path: '/smy/v1/participants?q=Aziz&page=2',
      method: 'GET',
    });
    const p = await app.inject({
      method: 'PUT',
      url: api('/konkurs/api/settings'),
      headers: auth(),
      payload: { paused: true },
    });
    expect(p.json()).toMatchObject({ method: 'PUT', body: '{"paused":true}' });
    const csv = await app.inject({
      method: 'GET',
      url: api('/konkurs/api/export.csv'),
      headers: auth(),
    });
    expect(csv.headers['content-disposition']).toContain('x.csv');
    expect(csv.body).toBe('Raqam;Holat');
    // kalitni yangilamasdan manzilni almashtirish
    const again = await app.inject({
      method: 'PUT',
      url: api('/konkurs/connection'),
      headers: auth(),
      payload: { url: 'https://konkurs.example.uz', key: null },
    });
    expect(again.json()).toMatchObject({ configured: true });
  });

  it('ruxsat etilmagan yo‘llar uzatilmaydi', async () => {
    const n = calls.length;
    await app.inject({ method: 'GET', url: api('/konkurs/api/../admin'), headers: auth() });
    for (const path of ['/konkurs/api/unknown', '/konkurs/api/participants/abc']) {
      const r = await app.inject({ method: 'GET', url: api(path), headers: auth() });
      expect(r.statusCode, path + ' ' + r.body).toBe(404);
    }
    expect(calls.length).toBe(n);
  });

  it('S22: loyiha admin ilovasi — faqat yoqilganda va faqat o‘qish yo‘llari', async () => {
    const created = await app.inject({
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
    expect(created.statusCode).toBe(201);
    const key = created.json<{ connectKey: string }>().connectKey;
    let t = Date.now();
    const call = (body: unknown, k = key) => {
      const raw = JSON.stringify(body);
      const time = String(++t);
      return app.inject({
        method: 'POST',
        url: api(KONKURS_CONNECT_PATH),
        headers: {
          'content-type': 'application/json',
          [CONNECT_HEADERS.project]: 'barff',
          [CONNECT_HEADERS.time]: time,
          [CONNECT_HEADERS.signature]: connectSignature(k, time, raw),
        },
        payload: raw,
      });
    };
    const n = calls.length;
    // o'chiq — 403, konkurs serveriga so'rov ketmaydi
    const off = await call({ path: '/participants?page=1', actor: 'Admin' });
    expect(off.statusCode).toBe(403);
    expect(calls.length).toBe(n);
    const cur = await app.inject({
      method: 'GET',
      url: api('/vendor/p/barff/setup-controls'),
      headers: auth(),
    });
    const controls = cur.json<Record<string, unknown>>();
    delete controls.usbKey;
    const put = await app.inject({
      method: 'PUT',
      url: api('/vendor/p/barff/setup-controls'),
      headers: auth(),
      payload: { ...controls, konkurs: true },
    });
    expect(put.statusCode, put.body).toBe(200);
    const ok = await call({ path: '/participants?q=Ali&page=1', actor: 'Admin Vali' });
    expect(ok.statusCode, ok.body).toBe(200);
    expect(ok.json()).toMatchObject({ method: 'GET', path: '/smy/v1/participants?q=Ali&page=1' });
    const last = calls[calls.length - 1];
    expect(
      decodeURIComponent((last?.init.headers as Record<string, string>)['x-smy-actor'] ?? ''),
    ).toBe('barff: Admin Vali');
    // yozish yo'llari va noto'g'ri imzo — rad
    expect((await call({ path: '/settings', actor: 'A' })).statusCode).toBe(400);
    expect((await call({ path: '/participants/5/status', actor: 'A' })).statusCode).toBe(400);
    expect(
      (await call({ method: 'POST', path: '/settings', actor: 'A', body: {} })).statusCode,
    ).toBe(400);
    expect(
      (await call({ method: 'PUT', path: '/participants/5/status', actor: 'A', body: {} }))
        .statusCode,
    ).toBe(400);
    expect((await call({ method: 'POST', path: '/draws', actor: 'A', body: {} })).statusCode).toBe(
      400,
    );
    // K14: sovg'alar — yozish ruxsat (faqat /prizes)
    const add = await call({
      method: 'POST',
      path: '/prizes',
      actor: 'Admin Vali',
      body: { title: 'Damas', imageBase64: 'QUJD' },
    });
    expect(add.statusCode).toBe(200);
    const sent = calls[calls.length - 1];
    expect(sent?.init.method).toBe('POST');
    expect(JSON.parse(sent?.init.body as string)).toEqual({ title: 'Damas', imageBase64: 'QUJD' });
    expect((await call({ method: 'DELETE', path: '/prizes/3', actor: 'A' })).statusCode).toBe(200);
    expect((await call({ path: '/prizes/3/image', actor: 'A' })).statusCode).toBe(200);
    expect((await call({ path: '/status', actor: 'A' }, 'x'.repeat(43))).statusCode).toBe(401);
  });

  it('konkurs serveri imzoni rad etsa — 502 (SMY sessiyasi tushmaydi)', async () => {
    await app.inject({
      method: 'PUT',
      url: api('/konkurs/connection'),
      headers: auth(),
      payload: { url: 'https://konkurs.example.uz', key: 'z'.repeat(43) },
    });
    const r = await app.inject({ method: 'GET', url: api('/konkurs/api/status'), headers: auth() });
    expect(r.statusCode).toBe(502);
  });
});
