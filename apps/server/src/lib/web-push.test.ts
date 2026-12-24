import {
  createDecipheriv,
  createECDH,
  createPublicKey,
  createVerify,
  hkdfSync,
  randomBytes,
} from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { SecretBox } from './secret-box';
import { encryptPayload, generateVapidKeys, vapidJwt, WebPushSender } from './web-push';

/** Brauzer tomoni (RFC 8291) — shifrni ochib tekshirish uchun. */
function decrypt(body: Buffer, uaPrivate: ReturnType<typeof createECDH>, auth: Buffer): string {
  const salt = body.subarray(0, 16);
  const idlen = body[20] ?? 0;
  const asPublic = body.subarray(21, 21 + idlen);
  const ct = body.subarray(21 + idlen);
  const shared = uaPrivate.computeSecret(asPublic);
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), uaPrivate.getPublicKey(), asPublic]);
  const ikm = Buffer.from(hkdfSync('sha256', shared, auth, info, 32));
  const cek = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16));
  const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12));
  const d = createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(ct.subarray(ct.length - 16));
  const plain = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  expect(plain[plain.length - 1]).toBe(2);
  return plain.subarray(0, -1).toString('utf8');
}

function browserSub() {
  const ua = createECDH('prime256v1');
  ua.generateKeys();
  const auth = randomBytes(16);
  return {
    ua,
    auth,
    p256dh: ua.getPublicKey().toString('base64url'),
    authB64: auth.toString('base64url'),
  };
}

describe('web-push (RFC 8291/8292)', () => {
  it('aes128gcm: brauzer kaliti bilan ochiladi', () => {
    const b = browserSub();
    const body = encryptPayload(
      { p256dh: b.p256dh, auth: b.authB64 },
      Buffer.from('{"title":"Salom"}'),
    );
    expect(body.readUInt32BE(16)).toBe(4096);
    expect(decrypt(body, b.ua, b.auth)).toBe('{"title":"Salom"}');
  });

  it('VAPID JWT: ES256 imzo, aud — xizmat manzili', () => {
    const k = generateVapidKeys();
    const jwt = vapidJwt(
      { ...k, subject: 'mailto:t@example.com' },
      'https://fcm.googleapis.com/fcm/send/abc',
    );
    const [h, p, sig] = jwt.split('.');
    const payload = JSON.parse(Buffer.from(p ?? '', 'base64url').toString()) as {
      aud: string;
      sub: string;
    };
    expect(payload.aud).toBe('https://fcm.googleapis.com');
    expect(payload.sub).toBe('mailto:t@example.com');
    const pub = Buffer.from(k.publicKey, 'base64url');
    const key = createPublicKey({
      key: {
        kty: 'EC',
        crv: 'P-256',
        x: pub.subarray(1, 33).toString('base64url'),
        y: pub.subarray(33).toString('base64url'),
      },
      format: 'jwk',
    });
    const ok = createVerify('SHA256')
      .update(`${h ?? ''}.${p ?? ''}`)
      .verify({ key, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig ?? '', 'base64url'));
    expect(ok).toBe(true);
  });

  it('410 — obuna eskirgan; 201 — yuborildi', async () => {
    const k = { ...generateVapidKeys(), subject: 'mailto:t@example.com' };
    const b = browserSub();
    const calls: RequestInit[] = [];
    let status = 201;
    const sender = new WebPushSender(k, (_url, init) => {
      calls.push(init);
      return Promise.resolve({ status });
    });
    const target = { endpoint: 'https://push.example/x', p256dh: b.p256dh, auth: b.authB64 };
    expect(await sender.send(target, { title: 'a' })).toBe('sent');
    status = 410;
    expect(await sender.send(target, { title: 'a' })).toBe('gone');
    const headers = calls[0]?.headers as Record<string, string>;
    expect(headers['content-encoding']).toBe('aes128gcm');
    expect(headers.authorization).toMatch(/^vapid t=.+, k=/);
  });
});

describe('SecretBox (AES-256-GCM)', () => {
  it('shifrlaydi va ochadi; ochiq matn ko‘rinmaydi', () => {
    const box = new SecretBox('k'.repeat(32));
    const token = '123456789:AAH-abcdefghijklmnopqrstuvwxyz012345';
    const sealed = box.seal(token);
    expect(sealed).not.toContain('AAH');
    expect(sealed).not.toContain('123456789');
    expect(box.open(sealed)).toBe(token);
    expect(box.seal(token)).not.toBe(sealed);
  });
  it('boshqa kalit yoki buzilgan ma’lumot — null', () => {
    const sealed = new SecretBox('a'.repeat(32)).seal('x');
    expect(new SecretBox('b'.repeat(32)).open(sealed)).toBeNull();
    expect(new SecretBox('a'.repeat(32)).open(`${sealed.slice(0, -4)}AAAA`)).toBeNull();
    expect(new SecretBox('a'.repeat(32)).open('plain')).toBeNull();
  });
});
