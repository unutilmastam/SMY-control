import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
  type KeyObject,
} from 'node:crypto';
import {
  LICENSE_TOKEN_PREFIX,
  licensePayloadSchema,
  type LicensePayload,
} from '@smy/shared/connect';

/**
 * Litsenziya imzosi — Ed25519 (Node'ning o'zida, native modulsiz).
 * Maxfiy kalit faqat SMY'da; loyihalar faqat ochiq kalitni biladi — shuning uchun loyiha
 * serveri (yoki bazasi) buzilsa ham soxta litsenziya yasab bo'lmaydi.
 * Token: `smy1.<base64url(JSON)>.<base64url(imzo)>`.
 */
export interface SigningKeys {
  privateKey: KeyObject;
  /** Ochiq kalit, base64url (32 bayt) — loyiha `.env` dagi `SMY_PUBLIC_KEY`. */
  publicKey: string;
}

export function generateSigningKeys(): { privatePem: string; publicKey: string } {
  const pair = generateKeyPairSync('ed25519');
  return {
    privatePem: pair.privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(),
    publicKey: publicKeyOf(pair.publicKey),
  };
}

function publicKeyOf(key: KeyObject): string {
  const jwk = key.export({ format: 'jwk' });
  if (typeof jwk.x !== 'string') throw new Error('Ed25519 ochiq kaliti o‘qilmadi');
  return jwk.x;
}

export function loadSigningKeys(privatePem: string): SigningKeys {
  const privateKey = createPrivateKey(privatePem);
  return { privateKey, publicKey: publicKeyOf(createPublicKey(privateKey)) };
}

export function signLicenseToken(keys: SigningKeys, payload: LicensePayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = sign(null, Buffer.from(`${LICENSE_TOKEN_PREFIX}.${body}`), keys.privateKey);
  return `${LICENSE_TOKEN_PREFIX}.${body}.${sig.toString('base64url')}`;
}

/** Loyiha tomoni shu funksiyani ishlatadi (docs/PROTOKOL.md). Noto'g'ri — null. */
export function verifyLicenseToken(token: string, publicKey: string): LicensePayload | null {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== LICENSE_TOKEN_PREFIX) return null;
  const [, body = '', sig = ''] = parts;
  try {
    const key = createPublicKey({
      key: { kty: 'OKP', crv: 'Ed25519', x: publicKey },
      format: 'jwk',
    });
    const ok = verify(
      null,
      Buffer.from(`${LICENSE_TOKEN_PREFIX}.${body}`),
      key,
      Buffer.from(sig, 'base64url'),
    );
    if (!ok) return null;
    const parsed = licensePayloadSchema.safeParse(
      JSON.parse(Buffer.from(body, 'base64url').toString('utf8')),
    );
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
