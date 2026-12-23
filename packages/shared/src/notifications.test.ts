import { describe, expect, it } from 'vitest';
import {
  CHAT_PURPOSES,
  DEFAULT_EVENT_ROUTES,
  EVENT_RULES,
  GROUP_CODE_RE,
  NOTIFICATION_EVENTS,
  TELEGRAM_TOKEN_RE,
  encodeOrderCallback,
  parseCommand,
  parseOrderCallback,
  pushSubscribeSchema,
} from './notifications';
import { latinToCyrillic } from './translit';

const ID = '01JH0000000000000000000000';

describe('bildirishnoma matritsasi (docs/01 §8)', () => {
  it('har bir hodisa uchun qoida va guruh yo‘nalishi bor', () => {
    for (const e of NOTIFICATION_EVENTS) {
      expect(EVENT_RULES[e]).toBeDefined();
      for (const p of DEFAULT_EVENT_ROUTES[e]) expect(CHAT_PURPOSES).toContain(p);
    }
  });
  it('yangi buyurtma — admin push + TG; agentga emas', () => {
    expect(EVENT_RULES.ORDER_NEW.to).toEqual(['ADMINS']);
    expect(EVENT_RULES.ORDER_NEW.adminTelegram).toBe(true);
    expect(DEFAULT_EVENT_ROUTES.ORDER_NEW).toContain('ADMINS');
  });
  it('kuryerga biriktirildi — agent va kuryer', () => {
    expect(EVENT_RULES.COURIER_ASSIGNED.to).toEqual(['AGENT', 'COURIER']);
  });
  it('yetkazilmadi — admin TG', () => {
    expect(EVENT_RULES.FAILED.adminTelegram).toBe(true);
  });
});

describe('callback_data', () => {
  it('kodlash va o‘qish (≤ 64 bayt)', () => {
    const s = encodeOrderCallback({ orderId: ID, action: 'c', nonce: 'abcDEF12_-xyz789' });
    expect(s.length).toBeLessThanOrEqual(64);
    expect(parseOrderCallback(s)).toEqual({ orderId: ID, action: 'c', nonce: 'abcDEF12_-xyz789' });
  });
  it('rad sababi r0..r9', () => {
    expect(parseOrderCallback(`o:${ID}:r2:abcdefgh`)?.action).toBe('r2');
  });
  it('noto‘g‘ri ma’lumot — null', () => {
    for (const bad of [
      '',
      'o:1:c:abcdefgh',
      `o:${ID}:z:abcdefgh`,
      `o:${ID}:c:ab`,
      `x:${ID}:c:abcdefgh`,
    ])
      expect(parseOrderCallback(bad)).toBeNull();
  });
  it('64 baytdan uzun — xato', () => {
    expect(() =>
      encodeOrderCallback({ orderId: ID, action: 'c', nonce: 'x'.repeat(40) }),
    ).toThrow();
  });
});

describe('buyruqlar', () => {
  it('/ulash KOD va /ulash@bot KOD', () => {
    expect(parseCommand('/ulash BRF-7K2Q')).toEqual({ cmd: 'ulash', arg: 'BRF-7K2Q' });
    expect(parseCommand('/ulash@barff_bot  BRF-7K2Q ')).toEqual({ cmd: 'ulash', arg: 'BRF-7K2Q' });
    expect(parseCommand('/start')).toEqual({ cmd: 'start', arg: '' });
    expect(parseCommand('salom')).toBeNull();
  });
  it('guruh kodi formati', () => {
    expect(GROUP_CODE_RE.test('BRF-7K2Q')).toBe(true);
    expect(GROUP_CODE_RE.test('BRF-7K2O')).toBe(false);
    expect(GROUP_CODE_RE.test('brf-7k2q')).toBe(false);
  });
  it('token formati', () => {
    expect(TELEGRAM_TOKEN_RE.test('123456789:AAH-abcdefghijklmnopqrstuvwxyz012345')).toBe(true);
    expect(TELEGRAM_TOKEN_RE.test('123:abc')).toBe(false);
  });
});

describe('push obuna', () => {
  it('faqat https endpoint', () => {
    const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };
    expect(
      pushSubscribeSchema.safeParse({ endpoint: 'https://fcm.googleapis.com/x', keys }).success,
    ).toBe(true);
    expect(pushSubscribeSchema.safeParse({ endpoint: 'http://evil.test/x', keys }).success).toBe(
      false,
    );
  });
});

describe('lotin → kirill', () => {
  it.each([
    ['Buyurtma tasdiqlandi', 'Буюртма тасдиқланди'],
    ["Yo'lda", 'Йўлда'],
    ["Yig'ilmoqda", 'Йиғилмоқда'],
    ['Shahar choyxona', 'Шаҳар чойхона'],
    ['ertaga', 'эртага'],
    ['Yetkazildi', 'Етказилди'],
    ["ma'lumot", 'маълумот'],
    ['<b>Yangi</b> buyurtma', '<b>Янги</b> буюртма'],
    ['1 250 000 so‘m', '1 250 000 сўм'],
  ])('%s → %s', (a, b) => {
    expect(latinToCyrillic(a)).toBe(b);
  });
});
