import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { clientIp } from '../lib/runtime';

/**
 * Xavfsizlik sarlavhalari va so'rovlar chegarasi (docs/07 §1).
 * CSP qat'iy — API faqat JSON qaytaradi; Swagger UI o'z CSP'sini qo'yadi.
 */
export const securityPlugin = fp(
  async (app: FastifyInstance, opts: { rateLimitMax: number }) => {
    await app.register(helmet, {
      global: true,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      hsts: { maxAge: 31_536_000, includeSubDomains: true },
      frameguard: { action: 'deny' },
      crossOriginResourcePolicy: { policy: 'same-origin' },
    });

    // B58: API javoblari qidiruv/AI indeksiga tushmaydi.
    app.addHook('onSend', async (_req, reply) => {
      if (!reply.hasHeader('X-Robots-Tag')) {
        void reply.header('X-Robots-Tag', 'noindex, nofollow, noarchive');
      }
    });

    // Umumiy: 120/daq (docs/04). Login uchun 5/daq — B04 da route darajasida.
    await app.register(rateLimit, {
      global: true,
      max: opts.rateLimitMax,
      timeWindow: '1 minute',
      // health va mahsulot rasmlari (katalog sahifasi bir yo'la o'nlab rasm so'raydi) — chegarasiz.
      allowList: (req) => req.url.endsWith('/health'),
      keyGenerator: (req) => clientIp(req),
    });
  },
  { name: 'security' },
);
