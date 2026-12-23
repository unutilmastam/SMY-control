import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { clientIp, listenTarget, loadEnvFileInto, normalizeApiUrl, parseEnvFile } from './runtime';

describe('parseEnvFile', () => {
  it('KEY=VALUE, izohlar, qo‘shtirnoqlar, export', () => {
    const env = parseEnvFile(
      [
        '# izoh',
        '',
        'NODE_ENV=production',
        'DATABASE_URL="mysql://u:p%40ss@localhost:3306/db"',
        "JWT_ACCESS_SECRET='abc#def'",
        'export LOG_LEVEL=info  # qator oxiridagi izoh',
        'EMPTY=',
        'noto‘g‘ri qator',
        'MULTI="a\\nb"',
      ].join('\r\n'),
    );
    expect(env).toEqual({
      NODE_ENV: 'production',
      DATABASE_URL: 'mysql://u:p%40ss@localhost:3306/db',
      JWT_ACCESS_SECRET: 'abc#def',
      LOG_LEVEL: 'info',
      EMPTY: '',
      MULTI: 'a\nb',
    });
  });
});

describe('loadEnvFileInto', () => {
  it('mavjud qiymatlar ustidan yozmaydi; fayl yo‘q bo‘lsa null', () => {
    const dir = mkdtempSync(join(tmpdir(), 'barff-env-'));
    const file = join(dir, '.env');
    writeFileSync(file, 'A=1\nB=2\n');
    const target: NodeJS.ProcessEnv = { A: 'oldin' };
    expect(loadEnvFileInto(file, target)).toBe(1);
    expect(target).toEqual({ A: 'oldin', B: '2' });
    expect(loadEnvFileInto(join(dir, 'yoq.env'), target)).toBeNull();
  });
});

describe('listenTarget', () => {
  it('raqam → port, aks holda socket yo‘li', () => {
    expect(listenTarget('3000', '0.0.0.0')).toEqual({ port: 3000, host: '0.0.0.0' });
    expect(listenTarget('/tmp/passenger.sock', '0.0.0.0')).toEqual({
      path: '/tmp/passenger.sock',
    });
  });
});

describe('normalizeApiUrl', () => {
  it('Passenger olib tashlagan /api prefiksini qaytaradi', () => {
    expect(normalizeApiUrl('/v1/health')).toBe('/api/v1/health');
    expect(normalizeApiUrl('/v1')).toBe('/api/v1');
    expect(normalizeApiUrl('/docs?x=1')).toBe('/api/docs?x=1');
    expect(normalizeApiUrl('/api/v1/health')).toBe('/api/v1/health');
    expect(normalizeApiUrl('/v10/x')).toBe('/v10/x');
    expect(normalizeApiUrl('/__test/boom')).toBe('/__test/boom');
  });
});

describe('clientIp', () => {
  const base = { headers: {}, socket: undefined };
  it('proksi orqali: X-Forwarded-For OXIRGI qiymati (boshidagisi soxta bo‘lishi mumkin)', () => {
    expect(
      clientIp({ ...base, ip: '5.6.7.8', headers: { 'x-forwarded-for': '5.6.7.8, 10.0.0.1' } }),
    ).toBe('10.0.0.1');
    expect(
      clientIp({
        ip: undefined,
        headers: { 'x-forwarded-for': ['203.0.113.7', '198.51.100.9'] },
        socket: { remoteAddress: '127.0.0.1' },
      }),
    ).toBe('198.51.100.9');
    expect(clientIp({ ...base, ip: undefined, headers: { 'x-real-ip': '9.9.9.9' } })).toBe(
      '9.9.9.9',
    );
    expect(clientIp({ ...base, ip: undefined, socket: { remoteAddress: '127.0.0.1' } })).toBe(
      '127.0.0.1',
    );
    expect(clientIp({ ...base, ip: '1.2.3.4' })).toBe('1.2.3.4');
    expect(clientIp({ ...base, ip: undefined })).toBe('unknown');
  });

  it('to‘g‘ridan-to‘g‘ri ulanish: sarlavhalarga ishonilmaydi', () => {
    expect(
      clientIp({
        ip: '203.0.113.7',
        headers: { 'x-forwarded-for': '203.0.113.7', 'x-real-ip': '203.0.113.8' },
        socket: { remoteAddress: '93.184.216.34' },
      }),
    ).toBe('93.184.216.34');
  });
});
