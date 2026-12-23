import { z } from 'zod';

declare const __APP_VERSION__: string | undefined;

/** Build paytida esbuild `define` orqali (package versiyasi + git sha). */
export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';

const secret = z.string().min(32, 'kamida 32 belgi');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().default('0.0.0.0'),
    /** Port raqami yoki Passenger bergan unix socket yo'li (lib/runtime.ts listenTarget). */
    PORT: z
      .string()
      .trim()
      .regex(/^(\d{1,5}|[/\\].+)$/, 'port raqami yoki socket yo‘li')
      .default('3000'),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
    /** SMY Control manzili (masalan https://smy.itcode.uz) — Face ID (passkey) shu domenga bog'lanadi. */
    APP_URL: z.url().default('http://localhost:5177'),
    DATABASE_URL: z
      .string()
      .regex(/^mysql:\/\//, 'DATABASE_URL mysql:// bilan boshlanishi kerak')
      .optional(),
    /** Proxy (Passenger/Apache) ortida — faqat eng yaqin proksiga ishoniladi. */
    TRUST_PROXY: z
      .enum(['true', 'false'])
      .default('true')
      .transform((v) => v === 'true'),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
    /** Access JWT imzosi (HS256). */
    JWT_ACCESS_SECRET: secret.optional(),
    /** Refresh token xeshi uchun HMAC kaliti. */
    JWT_REFRESH_SECRET: secret.optional(),
    /**
     * Bazadagi sirlar (loyiha ulash kalitlari, litsenziya imzo kaliti) shifri — AES-256-GCM.
     * O'zgartirilsa barcha loyihalarni qayta ulash kerak bo'ladi.
     */
    SETTINGS_ENCRYPTION_KEY: secret.optional(),
    /**
     * Birinchi ishga tushish: bazada hech kim yo'q bo'lsa shu login/parol bilan egasi yaratiladi
     * (birinchi kirishda parol almashtiriladi). cPanel → Setup Node.js App → Environment variables.
     */
    SMY_OWNER_LOGIN: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z][a-z0-9_.-]{2,31}$/, 'login: 3–32 lotin harf/raqam')
      .optional(),
    SMY_OWNER_PASSWORD: z.string().min(8, 'kamida 8 belgi').max(128).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    if (!env.DATABASE_URL) {
      ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'productionda majburiy' });
    }
    for (const key of [
      'JWT_ACCESS_SECRET',
      'JWT_REFRESH_SECRET',
      'SETTINGS_ENCRYPTION_KEY',
    ] as const) {
      if (!env[key])
        ctx.addIssue({ code: 'custom', path: [key], message: 'productionda majburiy' });
    }
    const values = [env.JWT_ACCESS_SECRET, env.JWT_REFRESH_SECRET, env.SETTINGS_ENCRYPTION_KEY];
    if (new Set(values).size !== values.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'kalitlar har xil bo‘lsin',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Muhit o'zgaruvchilari noto'g'ri:\n${lines.join('\n')}`);
  }
  return parsed.data;
}

/** Faqat dev/test uchun kalitlar — productionda loadEnv ularsiz ishga tushmaydi. */
const DEV_ACCESS_SECRET = 'dev-only-access-secret-not-for-production-use';
const DEV_REFRESH_SECRET = 'dev-only-refresh-secret-not-for-production-use';
const DEV_SETTINGS_KEY = 'dev-only-settings-key-not-for-production-use';

export function authSecrets(env: Env): { access: string; refresh: string } {
  return {
    access: env.JWT_ACCESS_SECRET ?? DEV_ACCESS_SECRET,
    refresh: env.JWT_REFRESH_SECRET ?? DEV_REFRESH_SECRET,
  };
}

export function settingsKey(env: Env): string {
  return env.SETTINGS_ENCRYPTION_KEY ?? DEV_SETTINGS_KEY;
}
