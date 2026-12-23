import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { TokenService } from './tokens';

const secrets = { access: 'a'.repeat(40), refresh: 'r'.repeat(40) };

describe('TokenService', () => {
  it('access: imzolash va tekshirish', async () => {
    const t = new TokenService(secrets);
    const jwt = await t.signAccess({ sub: '01HX', role: 'ADMIN' });
    expect(await t.verifyAccess(jwt)).toEqual({ sub: '01HX', role: 'ADMIN' });
  });

  it('boshqa kalit, buzilgan token, muddati o‘tgan — null', async () => {
    const t = new TokenService(secrets);
    const other = new TokenService({ ...secrets, access: 'b'.repeat(40) });
    const jwt = await other.signAccess({ sub: '01HX', role: 'ADMIN' });
    expect(await t.verifyAccess(jwt)).toBeNull();
    expect(await t.verifyAccess(`${jwt}x`)).toBeNull();
    expect(await t.verifyAccess('yaroqsiz')).toBeNull();

    const expired = await new SignJWT({ role: 'ADMIN' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('01HX')
      .setIssuer('smy-control')
      .setAudience('smy-control-api')
      .setIssuedAt(Math.floor(Date.now() / 1000) - 3600)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(new TextEncoder().encode(secrets.access));
    expect(await t.verifyAccess(expired)).toBeNull();
  });

  it("noma'lum rol yoki alg=none — rad etiladi", async () => {
    const t = new TokenService(secrets);
    const bad = await new SignJWT({ role: 'ROOT' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('01HX')
      .setIssuer('smy-control')
      .setAudience('smy-control-api')
      .setExpirationTime('1m')
      .sign(new TextEncoder().encode(secrets.access));
    expect(await t.verifyAccess(bad)).toBeNull();
    const none = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from('{"sub":"x","role":"ADMIN"}').toString('base64url')}.`;
    expect(await t.verifyAccess(none)).toBeNull();
  });

  it('refresh: tasodifiy, xesh deterministik, kalitga bog‘liq', () => {
    const t = new TokenService(secrets);
    const a = t.newRefresh();
    const b = t.newRefresh();
    expect(a.token).not.toBe(b.token);
    expect(a.token.length).toBeGreaterThanOrEqual(43);
    expect(t.hashRefresh(a.token)).toBe(a.hash);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(new TokenService({ ...secrets, refresh: 'z'.repeat(40) }).hashRefresh(a.token)).not.toBe(
      a.hash,
    );
  });
});
