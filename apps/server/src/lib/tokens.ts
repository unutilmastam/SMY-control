import { ACCESS_TOKEN_TTL_SEC, ROLE_VALUES, type Role } from '@smy/shared';
import { jwtVerify, SignJWT } from 'jose';
import { createHmac, randomBytes } from 'node:crypto';

const ISSUER = 'smy-control';
const AUDIENCE = 'smy-control-api';

export interface AccessClaims {
  /** users.public_id */
  sub: string;
  role: Role;
}

/**
 * Access — qisqa muddatli JWT (HS256, 15 daq), faqat xotirada saqlanadi.
 * Refresh — tasodifiy 256-bit qiymat; bazada faqat HMAC-SHA256 xeshi (docs/03 refresh_tokens).
 */
export class TokenService {
  private readonly accessKey: Uint8Array;

  constructor(
    secrets: { access: string; refresh: string },
    private readonly accessTtlSec = ACCESS_TOKEN_TTL_SEC,
  ) {
    this.accessKey = new TextEncoder().encode(secrets.access);
    this.refreshSecret = secrets.refresh;
  }

  private readonly refreshSecret: string;

  get accessTtl(): number {
    return this.accessTtlSec;
  }

  signAccess(claims: AccessClaims): Promise<string> {
    return new SignJWT({ role: claims.role })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(claims.sub)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${String(this.accessTtlSec)}s`)
      .sign(this.accessKey);
  }

  async verifyAccess(token: string): Promise<AccessClaims | null> {
    try {
      const { payload } = await jwtVerify(token, this.accessKey, {
        issuer: ISSUER,
        audience: AUDIENCE,
        algorithms: ['HS256'],
      });
      const role = payload.role;
      if (typeof payload.sub !== 'string' || !ROLE_VALUES.some((r) => r === role)) return null;
      return { sub: payload.sub, role: role as Role };
    } catch {
      return null;
    }
  }

  newRefresh(): { token: string; hash: string } {
    const token = randomBytes(32).toString('base64url');
    return { token, hash: this.hashRefresh(token) };
  }

  hashRefresh(token: string): string {
    return createHmac('sha256', this.refreshSecret).update(token).digest('hex');
  }

  /**
   * B25: hodim maxfiy kodi xeshi. Kod oynasi login'dan oldin — kod bo'yicha hodim topilishi
   * kerak, shuning uchun tuzli bcrypt emas, server kaliti bilan HMAC (deterministik, unique
   * indeks). Kalitsiz baza nusxasidan kodni tiklab bo'lmaydi.
   */
  hashAccessCode(code: string): string {
    return createHmac('sha256', this.refreshSecret).update(`access-code:v1:${code}`).digest('hex');
  }

  /** B25: qurilma tokeni (32 bayt) va uning xeshi. */
  newDeviceToken(): { token: string; hash: string } {
    const token = randomBytes(32).toString('base64url');
    return { token, hash: this.hashDeviceToken(token) };
  }

  hashDeviceToken(token: string): string {
    return createHmac('sha256', this.refreshSecret).update(`device:v1:${token}`).digest('hex');
  }

  /**
   * B98: passkey (WebAuthn) "chiptasi" — challenge serverda saqlanmaydi, imzolangan holda
   * mijozga beriladi (5 daq). Auditoriya boshqa — access token o'rnida ishlamaydi.
   */
  signPasskeyTicket(data: { challenge: string; purpose: 'register' | 'login'; uid?: number }) {
    return new SignJWT({ c: data.challenge, ...(data.uid === undefined ? {} : { u: data.uid }) })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuer(ISSUER)
      .setAudience(`smy-passkey-${data.purpose}`)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(this.accessKey);
  }

  async verifyPasskeyTicket(
    ticket: string,
    purpose: 'register' | 'login',
  ): Promise<{ challenge: string; uid: number | null } | null> {
    try {
      const { payload } = await jwtVerify(ticket, this.accessKey, {
        issuer: ISSUER,
        audience: `smy-passkey-${purpose}`,
        algorithms: ['HS256'],
      });
      if (typeof payload.c !== 'string') return null;
      return { challenge: payload.c, uid: typeof payload.u === 'number' ? payload.u : null };
    } catch {
      return null;
    }
  }
}
