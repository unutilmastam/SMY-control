import { API_PREFIX, SETUP_CONTROLS_DEFAULTS } from '@smy/shared';
import { CONNECT_HEADERS } from '@smy/shared/connect';
import type { FastifyInstance } from 'fastify';
import type { RowDataPacket } from 'mysql2';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app';
import { loadEnv } from '../../config';
import { ensureOwner } from '../../db/bootstrap';
import { createDatabase, type Database } from '../../db/client';
import { runMigrations } from '../../db/migrate';
import { generateSigningKeys, loadSigningKeys } from '../../lib/signing';
import { connectSignature } from '../connect/routes';

const url = process.env.TEST_DATABASE_URL;
const keys = loadSigningKeys(generateSigningKeys().privatePem);
const FAKE_KEY = 'AIzaSyTEST_kalit_0123456789abcdWXYZ';

describe.skipIf(!url)('S13: ovozli yordamchi (MySQL, soxta Gemini)', () => {
  let database: Database;
  let app: FastifyInstance;
  let token = '';
  let connectKey = '';
  const calls: { url: string; headers: Record<string, string>; body: Record<string, unknown> }[] =
    [];
  let geminiStatus = 200;
  let geminiStatusFn: (() => number) | null = null;
  let geminiReply: unknown = {
    candidates: [
      {
        content: {
          parts: [
            { text: 'ESHITDIM: Alisher Karimovning qarzi qancha?\nHozir ko‘rsataman.' },
            { functionCall: { name: 'shop_debt', args: { shop: 'Nur market' } } },
            { functionCall: { name: 'delete_all', args: {} } },
          ],
        },
      },
    ],
  };

  const api = (path: string) => `${API_PREFIX}${path}`;
  const auth = () => ({ authorization: `Bearer ${token}` });
  const ask = (body: unknown, opts: { time?: number; key?: string } = {}) => {
    const raw = JSON.stringify(body);
    const time = String(opts.time ?? Date.now());
    return app.inject({
      method: 'POST',
      url: api('/connect/assistant'),
      headers: {
        'content-type': 'application/json',
        [CONNECT_HEADERS.project]: 'barff',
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
    app = await buildApp({
      env: loadEnv({ NODE_ENV: 'test' }),
      database,
      signingKeys: keys,
      assistantFetch: (u, init) => {
        calls.push({
          url: u,
          headers: init.headers,
          body: JSON.parse(init.body) as Record<string, unknown>,
        });
        return Promise.resolve({
          status: geminiStatusFn ? geminiStatusFn() : geminiStatus,
          json: () => Promise.resolve(geminiReply),
        });
      },
    });
    const login = await app.inject({
      method: 'POST',
      url: api('/auth/login'),
      payload: { login: 'owner', password: 'boshlangich-parol', app: 'smy' },
    });
    token = login.json<{ accessToken: string }>().accessToken;
    await app.inject({
      method: 'POST',
      url: api('/auth/change-password'),
      headers: auth(),
      payload: { currentPassword: 'boshlangich-parol', newPassword: 'Yangi-parol-2027' },
    });
    const p = await app.inject({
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
    connectKey = p.json<{ connectKey: string }>().connectKey;
  });

  afterAll(async () => {
    await app.close();
  });

  it('sozlanmagan: holat va so‘rov — tushunarli xato', async () => {
    const st = await app.inject({ method: 'GET', url: api('/assistant'), headers: auth() });
    expect(st.statusCode).toBe(200);
    expect(st.json()).toMatchObject({ configured: false, keyTail: null });
    const t = await app.inject({
      method: 'POST',
      url: api('/assistant/test'),
      headers: auth(),
      payload: { text: 'salom' },
    });
    expect(t.statusCode).toBe(503);
  });

  it('kalit saqlanadi, lekin hech qachon qaytarilmaydi (faqat oxirgi 4 belgi)', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: api('/assistant'),
      headers: auth(),
      payload: {
        apiKey: ` ${FAKE_KEY.slice(0, 10)}\u200B${FAKE_KEY.slice(10)}\n`,
        model: 'gemini-flash-latest',
        dailyLimit: 10,
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).not.toContain(FAKE_KEY);
    expect(res.json()).toMatchObject({ configured: true, keyTail: '…WXYZ', dailyLimit: 10 });
    const [rows] = await database.pool.query<(RowDataPacket & { value: string })[]>(
      "SELECT value FROM settings WHERE `key` = 'assistant.gemini'",
    );
    expect(JSON.stringify(rows[0]?.value)).not.toContain(FAKE_KEY);
    // kalitsiz qayta saqlash — eskisi qoladi
    const again = await app.inject({
      method: 'PUT',
      url: api('/assistant'),
      headers: auth(),
      payload: { model: 'gemini-flash-latest', dailyLimit: 10 },
    });
    expect(again.json()).toMatchObject({ configured: true, keyTail: '…WXYZ' });
  });

  it('tokensiz sozlama yopiq', async () => {
    const res = await app.inject({ method: 'GET', url: api('/assistant') });
    expect(res.statusCode).toBe(401);
  });

  it("sinov: Gemini'ga funksiyalar va kalit boradi; ro‘yxatda yo‘q funksiya tashlab yuboriladi", async () => {
    const res = await app.inject({
      method: 'POST',
      url: api('/assistant/test'),
      headers: auth(),
      payload: { text: 'alishir karimovni qarzi qancha' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      heard: 'Alisher Karimovning qarzi qancha?',
      reply: 'Hozir ko‘rsataman.',
      calls: [{ name: 'shop_debt', args: { shop: 'Nur market' } }],
    });
    const last = calls.at(-1);
    // eski standart (sekin) model saqlangan bo'lsa ham — tez model ishlatiladi, "o'ylash" o'chiq
    expect(last?.url).toContain('/models/gemini-flash-lite-latest:generateContent');
    expect(JSON.stringify(last?.body)).toContain('"thinkingBudget":0');
    expect(last?.headers['x-goog-api-key']).toBe(FAKE_KEY);
    expect(JSON.stringify(last?.body)).toContain('shop_debt');
    expect(JSON.stringify(last?.body)).toContain('"type":"OBJECT"');
  });

  it('loyiha: ilova yoqilmagan — 403; noto‘g‘ri imzo — 401', async () => {
    const off = await ask({ app: 'diler', text: 'buyurtmalar', tools: [] });
    expect(off.statusCode).toBe(403);
    const bad = await ask({ app: 'diler', text: 'x' }, { key: 'boshqa-kalit' });
    expect(bad.statusCode).toBe(401);
  });

  it('loyiha: yoqilgan ilovada ishlaydi, ovoz (256 KB dan katta) qabul qilinadi, takror — 401', async () => {
    const put = await app.inject({
      method: 'PUT',
      url: api('/vendor/p/barff/setup-controls'),
      headers: auth(),
      payload: { ...SETUP_CONTROLS_DEFAULTS, assistantApps: ['diler'] },
    });
    expect(put.statusCode).toBe(200);
    expect(put.json<{ assistantApps: string[] }>().assistantApps).toEqual(['diler']);

    const body = {
      app: 'diler',
      audio: { mime: 'audio/wav', data: 'A'.repeat(400_000) },
      tools: [
        {
          name: 'shop_debt',
          description: 'Magazin qarzi',
          parameters: { type: 'object', properties: { shop: { type: 'string' } } },
        },
      ],
      context: 'Magazinlar: Nur market',
    };
    const time = Date.now();
    const res = await ask(body, { time });
    expect(res.statusCode).toBe(200);
    expect(res.json<{ calls: unknown[] }>().calls).toHaveLength(1);
    const sent = JSON.stringify(calls.at(-1)?.body);
    expect(sent).toContain('inlineData');
    expect(sent).toContain('Nur market');
    const replay = await ask(body, { time });
    expect(replay.statusCode).toBe(401);

    const other = await ask({ app: 'admin', text: 'salom' });
    expect(other.statusCode).toBe(403);
  });

  it('model band (503) — keyingi bepul modelga o‘tadi', async () => {
    const before = calls.length;
    const saved = geminiReply;
    let n = 0;
    geminiStatusFn = () => (n++ < 2 ? 503 : 200);
    const res = await ask({ app: 'diler', text: 'salom' });
    geminiStatusFn = null;
    geminiReply = saved;
    expect(res.statusCode).toBe(200);
    const urls = calls.slice(before).map((c) => c.url);
    expect(urls[0]).toContain('/models/gemini-flash-lite-latest:');
    expect(urls[1]).toContain('/models/gemini-2.5-flash-lite:');
    expect(urls[2]).toContain('/models/gemini-flash-latest:');
  });

  it('model "o‘ylash" sozlamasini qabul qilmasa (400) — usiz qayta so‘raladi', async () => {
    const before = calls.length;
    let n = 0;
    geminiStatusFn = () => (n++ < 1 ? 400 : 200);
    const res = await ask({ app: 'diler', text: 'salom' });
    geminiStatusFn = null;
    expect(res.statusCode).toBe(200);
    const sent = calls.slice(before);
    expect(sent).toHaveLength(2);
    expect(sent[0]?.url).toBe(sent[1]?.url);
    expect(JSON.stringify(sent[0]?.body)).toContain('thinkingBudget');
    expect(JSON.stringify(sent[1]?.body)).not.toContain('thinkingBudget');
  });

  it('ovozli javob: loyiha (imzo bilan) va sinov — PCM qaytadi', async () => {
    const saved = geminiReply;
    geminiReply = {
      candidates: [
        {
          content: {
            parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: 'AAAA' } }],
          },
        },
      ],
    };
    const raw = JSON.stringify({ app: 'diler', text: 'Nur market qarzi bir million' });
    const time = String(Date.now());
    const res = await app.inject({
      method: 'POST',
      url: api('/connect/assistant/speak'),
      headers: {
        'content-type': 'application/json',
        [CONNECT_HEADERS.project]: 'barff',
        [CONNECT_HEADERS.time]: time,
        [CONNECT_HEADERS.signature]: connectSignature(connectKey, time, raw),
      },
      payload: raw,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ rate: 24000, data: 'AAAA' });
    expect(calls.at(-1)?.url).toContain('-tts:generateContent');
    const off = await app.inject({
      method: 'POST',
      url: api('/connect/assistant/speak'),
      headers: {
        'content-type': 'application/json',
        [CONNECT_HEADERS.project]: 'barff',
        [CONNECT_HEADERS.time]: String(Date.now() + 1),
        [CONNECT_HEADERS.signature]: connectSignature(
          connectKey,
          String(Date.now() + 1),
          JSON.stringify({ app: 'admin', text: 'x' }),
        ),
      },
      payload: JSON.stringify({ app: 'admin', text: 'x' }),
    });
    expect(off.statusCode).toBe(403);
    const t = await app.inject({
      method: 'POST',
      url: api('/assistant/speak'),
      headers: auth(),
      payload: { text: 'Salom' },
    });
    expect(t.statusCode).toBe(200);
    geminiReply = saved;
  });

  it('ko‘p qadam: imzo qaytadi, natija functionResponse bo‘lib yuboriladi', async () => {
    const saved = geminiReply;
    geminiReply = {
      candidates: [
        {
          content: {
            parts: [
              { text: 'ESHITDIM: Nur market qarzi\nTekshiryapman.' },
              { functionCall: { name: 'find', args: { q: 'nur' } }, thoughtSignature: 'SIG1' },
            ],
          },
        },
      ],
    };
    const tools = [{ name: 'find', description: 'Do‘kon qidirish' }];
    const r1 = await ask({ app: 'diler', text: 'nur market qarzi', tools });
    expect(r1.statusCode).toBe(200);
    expect(r1.json<{ calls: unknown[] }>().calls).toEqual([
      { name: 'find', args: { q: 'nur' }, sig: 'SIG1' },
    ]);
    const r2 = await ask({
      app: 'diler',
      text: 'nur market qarzi',
      tools,
      steps: [
        {
          calls: [{ name: 'find', args: { q: 'nur' }, sig: 'SIG1' }],
          results: [{ name: 'find', result: { debt: 1250000 } }],
        },
      ],
    });
    expect(r2.statusCode).toBe(200);
    const sent = calls.at(-1)?.body as { contents: { role: string; parts: unknown[] }[] };
    expect(sent.contents.at(-2)).toEqual({
      role: 'model',
      parts: [{ functionCall: { name: 'find', args: { q: 'nur' } }, thoughtSignature: 'SIG1' }],
    });
    expect(sent.contents.at(-1)).toEqual({
      role: 'user',
      parts: [{ functionResponse: { name: 'find', response: { result: { debt: 1250000 } } } }],
    });
    geminiReply = saved;
  });

  it('Gemini xatolari tushunarli; kunlik chegara — 429', async () => {
    geminiStatus = 400;
    geminiReply = { error: { message: 'API key not valid. Please pass a valid API key.' } };
    const bad = await ask({ app: 'diler', text: 'salom' });
    expect(bad.statusCode).toBe(400);
    expect(bad.json<{ error: { message: string } }>().error.message).toContain('kaliti');
    geminiStatus = 200;
    geminiReply = { candidates: [{ content: { parts: [{ text: 'ESHITDIM: salom\nSalom!' }] } }] };
    let last = 0;
    for (let i = 0; i < 14; i++) last = (await ask({ app: 'diler', text: 'salom' })).statusCode;
    expect(last).toBe(429);
    const st = await app.inject({ method: 'GET', url: api('/assistant'), headers: auth() });
    expect(st.json<{ usage: { slug: string; count: number }[] }>().usage).toContainEqual({
      slug: 'barff',
      count: 10,
    });
  });
});
