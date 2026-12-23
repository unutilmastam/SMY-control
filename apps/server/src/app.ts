import cookie from '@fastify/cookie';
import { API_PREFIX } from '@smy/shared';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { randomUUID } from 'node:crypto';
import { authSecrets, loadEnv, settingsKey, type Env } from './config';
import type { Database } from './db/client';
import { loadOrCreateSigningKeys } from './lib/keystore';
import { normalizeApiUrl } from './lib/runtime';
import { SecretBox } from './lib/secret-box';
import type { SigningKeys } from './lib/signing';
import type { RateGuard } from './lib/throttle';
import { TokenService } from './lib/tokens';
import { passkeyRoutes } from './modules/auth/passkey';
import { authRoutes } from './modules/auth/routes';
import { connectRoutes } from './modules/connect/routes';
import { healthRoutes } from './modules/health/routes';
import { projectRoutes } from './modules/projects/routes';
import { ProjectService } from './modules/projects/service';
import { selfRoutes } from './modules/self/routes';
import { authPlugin } from './plugins/auth';
import { errorHandlerPlugin } from './plugins/error-handler';
import { securityPlugin } from './plugins/security';

export interface BuildAppOptions {
  env?: Env;
  database?: Database | null;
  logger?: FastifyServerOptions['logger'];
  /** Testlar uchun: login throttle'ni almashtirish. */
  loginThrottle?: RateGuard;
  /** Testlar: imzo kaliti (bazadan o'qimasdan) va soxta vaqt. */
  signingKeys?: SigningKeys;
  now?: () => Date;
}

/** pino: maxfiy sarlavhalar logga tushmaydi. */
export function loggerOptions(env: Env): FastifyServerOptions['logger'] {
  const level = env.LOG_LEVEL ?? (env.NODE_ENV === 'test' ? 'silent' : 'info');
  return {
    level,
    redact: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-smy-signature"]',
      'res.headers["set-cookie"]',
    ],
    ...(env.NODE_ENV === 'development'
      ? { transport: { target: 'pino-pretty', options: { translateTime: 'SYS:HH:MM:ss' } } }
      : {}),
  };
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const env = options.env ?? loadEnv({ ...process.env, NODE_ENV: process.env.NODE_ENV ?? 'test' });

  const app = Fastify({
    logger: options.logger ?? loggerOptions(env),
    trustProxy: env.TRUST_PROXY ? (_addr: string, hop: number) => hop === 0 : false,
    genReqId: (req) => {
      const h = req.headers['x-request-id'];
      return typeof h === 'string' && /^[\w-]{8,64}$/.test(h) ? h : randomUUID();
    },
    bodyLimit: 1024 * 1024,
    rewriteUrl: (req) => normalizeApiUrl(req.url ?? '/'),
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  const database = options.database ?? null;
  app.decorate('database', database);
  app.addHook('onClose', async () => {
    await app.database?.close();
  });
  app.addHook('onSend', async (req, reply) => {
    void reply.header('x-request-id', req.id);
  });

  await app.register(errorHandlerPlugin, { exposeInternal: env.NODE_ENV !== 'production' });
  await app.register(securityPlugin, { rateLimitMax: env.RATE_LIMIT_MAX });
  await app.register(cookie);
  await app.register(authPlugin, { tokens: new TokenService(authSecrets(env)) });

  const box = new SecretBox(settingsKey(env));
  const keys =
    options.signingKeys ?? (database ? await loadOrCreateSigningKeys(database.db, box) : null);
  const projects =
    database && keys
      ? new ProjectService(database.db, box, keys, options.now ? { now: options.now } : {})
      : null;
  const secureCookie = env.NODE_ENV === 'production';

  await app.register(
    async (api) => {
      await api.register(healthRoutes);
      await api.register(authRoutes, {
        secureCookie,
        ...(options.loginThrottle ? { loginThrottle: options.loginThrottle } : {}),
      });
      await api.register(passkeyRoutes, {
        secureCookie,
        production: env.NODE_ENV === 'production',
        appUrl: env.APP_URL,
      });
      await api.register(selfRoutes);
      await api.register(projectRoutes, { projects, appUrl: env.APP_URL });
      await api.register(connectRoutes, {
        projects,
        ...(options.now ? { now: () => (options.now ?? (() => new Date()))().getTime() } : {}),
      });
    },
    { prefix: API_PREFIX },
  );

  return app;
}
