import { describe, expect, it } from 'vitest';
import {
  generateSigningKeys,
  loadSigningKeys,
  signLicenseToken,
  verifyLicenseToken,
} from './signing';

const payload = {
  v: 1 as const,
  pid: 'barff',
  iid: '01JTESTINSTALL0000000000000',
  plan: 'Standart',
  paidUntil: '2027-01-31T18:59:59.999Z',
  graceDays: 3,
  manualLock: false,
  lockReason: null,
  monthlyFee: 500_000,
  iat: 1_800_000_000_000,
};

describe('litsenziya imzosi (Ed25519)', () => {
  const gen = generateSigningKeys();
  const keys = loadSigningKeys(gen.privatePem);

  it('ochiq kalit bir xil chiqadi', () => {
    expect(keys.publicKey).toBe(gen.publicKey);
    expect(keys.publicKey).toMatch(/^[\w-]{43}$/);
  });

  it('imzolangan token tekshiriladi', () => {
    const token = signLicenseToken(keys, payload);
    expect(verifyLicenseToken(token, keys.publicKey)).toEqual(payload);
  });

  it("o'zgartirilgan token rad etiladi", () => {
    const token = signLicenseToken(keys, payload);
    const [p, body = '', sig] = token.split('.');
    const forged = JSON.parse(Buffer.from(body, 'base64url').toString()) as Record<string, unknown>;
    forged.paidUntil = '2099-01-01T00:00:00.000Z';
    const bad = `${p ?? ''}.${Buffer.from(JSON.stringify(forged)).toString('base64url')}.${sig ?? ''}`;
    expect(verifyLicenseToken(bad, keys.publicKey)).toBeNull();
  });

  it('boshqa kalit bilan rad etiladi', () => {
    const other = generateSigningKeys();
    expect(verifyLicenseToken(signLicenseToken(keys, payload), other.publicKey)).toBeNull();
    expect(verifyLicenseToken('smy1.xx.yy', keys.publicKey)).toBeNull();
    expect(verifyLicenseToken('garbage', keys.publicKey)).toBeNull();
  });
});
