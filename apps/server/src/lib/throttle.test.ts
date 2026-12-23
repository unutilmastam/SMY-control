import { describe, expect, it } from 'vitest';
import { Throttle } from './throttle';

describe('Throttle (login brute-force)', () => {
  const make = () => {
    let t = 1_000_000;
    const th = new Throttle(
      { maxFails: 5, windowMs: 60_000, blockMs: 15 * 60_000, maxKeys: 3 },
      () => t,
    );
    return { th, advance: (ms: number) => (t += ms) };
  };

  it('5 ta xatodan keyin 15 daqiqa blok', () => {
    const { th, advance } = make();
    for (let i = 0; i < 4; i++) expect(th.fail('k').allowed).toBe(true);
    const fifth = th.fail('k');
    expect(fifth).toEqual({ allowed: false, retryAfterSec: 900 });
    advance(14 * 60_000);
    expect(th.check('k').allowed).toBe(false);
    advance(60_000 + 1);
    expect(th.check('k').allowed).toBe(true);
    // blokdan keyin hisob qaytadan boshlanadi
    expect(th.fail('k').allowed).toBe(true);
  });

  it('1 daqiqalik oyna o‘tsa — hisob nolga tushadi', () => {
    const { th, advance } = make();
    for (let i = 0; i < 4; i++) th.fail('k');
    advance(61_000);
    expect(th.fail('k').allowed).toBe(true);
  });

  it('reset — muvaffaqiyatli kirishda tozalanadi; kalitlar alohida', () => {
    const { th } = make();
    for (let i = 0; i < 4; i++) th.fail('a');
    th.reset('a');
    expect(th.fail('a').allowed).toBe(true);
    for (let i = 0; i < 5; i++) th.fail('b');
    expect(th.check('b').allowed).toBe(false);
    expect(th.check('a').allowed).toBe(true);
  });

  it('xotira chegarasi', () => {
    const { th } = make();
    for (let i = 0; i < 10; i++) th.fail(`k${String(i)}`);
    expect(th.size).toBeLessThanOrEqual(3);
  });
});
