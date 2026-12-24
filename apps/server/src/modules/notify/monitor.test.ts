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

describe('httpProbe (haqiqiy tarmoq)', () => {
  it('ishlamaydigan manzil — sababi bilan', async () => {
    const { httpProbe } = await import('./monitor');
    const r = await httpProbe('http://127.0.0.1:9/api/v1/health');
    expect(r.ok).toBe(false);
    expect(r.error).toContain('ECONNREFUSED');
  });

  it('yo‘naltirish — qayerga ekani yoziladi', async () => {
    const { createServer } = await import('node:http');
    const srv = createServer((_req, res) => {
      res.writeHead(301, { location: 'https://boshqa.example.com/' }).end();
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
    const addr = srv.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const { httpProbe } = await import('./monitor');
    const r = await httpProbe(`http://127.0.0.1:${String(port)}/api/v1/health`);
    srv.close();
    expect(r).toMatchObject({ ok: false, error: 'HTTP 301 → https://boshqa.example.com/' });
  });
});
