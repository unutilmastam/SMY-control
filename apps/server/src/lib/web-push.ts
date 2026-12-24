import {
  createECDH,
  createPrivateKey,
  createSign,
  hkdfSync,
  randomBytes,
  createCipheriv,
  type KeyObject,
} from 'node:crypto';

/**
 * Web-push (RFC 8291 aes128gcm + RFC 8292 VAPID) — faqat Node `crypto`, native modulsiz
 * (CLAUDE.md §14). Android/Chrome (FCM), iPhone (o'rnatilgan PWA, iOS 16.4+), Firefox.
 */

const b64u = (b: Buffer | Uint8Array) => Buffer.from(b).toString('base64url');
const fromB64u = (s: string) => Buffer.from(s, 'base64url');

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export type PushResult = 'sent' | 'gone' | 'error';

/** Yangi VAPID juftligi (`server.js vapid:generate`). */
export function generateVapidKeys(): { publicKey: string; privateKey: string } {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  return { publicKey: b64u(ecdh.getPublicKey()), privateKey: b64u(ecdh.getPrivateKey()) };
}

function vapidPrivateKey(keys: VapidKeys): KeyObject {
  const pub = fromB64u(keys.publicKey);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error('VAPID_PUBLIC_KEY noto‘g‘ri');
  return createPrivateKey({
    key: {
      kty: 'EC',
      crv: 'P-256',
      d: keys.privateKey,
      x: b64u(pub.subarray(1, 33)),
      y: b64u(pub.subarray(33, 65)),
    },
    format: 'jwk',
  });
}

/** VAPID JWT (ES256): aud — push xizmati manzili, 12 soat. */
export function vapidJwt(keys: VapidKeys, endpoint: string, now = Date.now()): string {
  const header = b64u(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payload = b64u(
    Buffer.from(
      JSON.stringify({
        aud: new URL(endpoint).origin,
        exp: Math.floor(now / 1000) + 12 * 3600,
        sub: keys.subject,
      }),
    ),
  );
  const input = `${header}.${payload}`;
  const sig = createSign('SHA256')
    .update(input)
    .sign({ key: vapidPrivateKey(keys), dsaEncoding: 'ieee-p1363' });
  return `${input}.${b64u(sig)}`;
}

/** RFC 8291: bitta yozuvli aes128gcm tana. */
export function encryptPayload(
  target: Pick<PushTarget, 'p256dh' | 'auth'>,
  plaintext: Buffer,
  salt: Buffer = randomBytes(16),
): Buffer {
  const uaPublic = fromB64u(target.p256dh);
  const authSecret = fromB64u(target.auth);
  // Har xabar uchun yangi vaqtinchalik kalit (RFC 8291 §3.1).
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const shared = ecdh.computeSecret(uaPublic);
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]);
  const ikm = Buffer.from(hkdfSync('sha256', shared, authSecret, keyInfo, 32));
  const cek = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16));
  const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12));
  const cipher = createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([
    cipher.update(Buffer.concat([plaintext, Buffer.from([2])])),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, body]);
}

export type PushFetch = (url: string, init: RequestInit) => Promise<{ status: number }>;

export class WebPushSender {
  constructor(
    private readonly keys: VapidKeys,
    private readonly fetchImpl: PushFetch = (url, init) => fetch(url, init),
  ) {}

  get publicKey(): string {
    return this.keys.publicKey;
  }

  /** 404/410 — obuna eskirgan (o'chiriladi). */
  async send(target: PushTarget, payload: unknown, ttlSec = 24 * 3600): Promise<PushResult> {
    const body = encryptPayload(target, Buffer.from(JSON.stringify(payload), 'utf8'));
    try {
      const res = await this.fetchImpl(target.endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/octet-stream',
          'content-encoding': 'aes128gcm',
          ttl: String(ttlSec),
          urgency: 'high',
          authorization: `vapid t=${vapidJwt(this.keys, target.endpoint)}, k=${this.keys.publicKey}`,
        },
        body: new Uint8Array(body),
        signal: AbortSignal.timeout(8000),
      });
      if (res.status === 404 || res.status === 410) return 'gone';
      return res.status >= 200 && res.status < 300 ? 'sent' : 'error';
    } catch {
      return 'error';
    }
  }
}
