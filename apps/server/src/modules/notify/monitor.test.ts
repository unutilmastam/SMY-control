import { describe, expect, it } from 'vitest';
import { healthUrl, probeError } from './monitor';

describe('monitor', () => {
  it('sog‘liq manzili', () => {
    expect(healthUrl('https://dokon.example.com/')).toBe('https://dokon.example.com/api/v1/health');
  });

  it('"fetch failed" o‘rniga asl sabab ko‘rinadi', () => {
    const cause = Object.assign(new Error('connect ECONNREFUSED 1.2.3.4:443'), {
      code: 'ECONNREFUSED',
    });
    expect(probeError(new TypeError('fetch failed', { cause }))).toBe(
      'ECONNREFUSED: connect ECONNREFUSED 1.2.3.4:443',
    );
    const t = new Error('x');
    t.name = 'TimeoutError';
    expect(probeError(t)).toContain('15 s');
  });
});
