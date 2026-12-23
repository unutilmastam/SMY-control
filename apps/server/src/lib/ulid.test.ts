import { describe, expect, it } from 'vitest';
import { ULID_RE, ulid } from './ulid';

describe('ulid', () => {
  it('26 belgi, Crockford alifbosi', () => {
    for (let i = 0; i < 100; i++) expect(ulid()).toMatch(ULID_RE);
  });

  it('vaqt bo‘yicha tartiblanadi va takrorlanmaydi', () => {
    const a = ulid(1_700_000_000_000);
    const b = ulid(1_700_000_000_001);
    expect(a < b).toBe(true);
    expect(new Set(Array.from({ length: 1000 }, () => ulid())).size).toBe(1000);
  });

  it('vaqt qismi deterministik', () => {
    expect(ulid(0).slice(0, 10)).toBe('0000000000');
  });
});
