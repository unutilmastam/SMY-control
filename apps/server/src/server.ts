/**
 * SMY Control serveri. `node server.js [start|migrate|owner:password <login> <parol>]`.
 * cPanel (Passenger) `app.cjs` orqali yuklaydi — u holda doim `start`.
 */
import { realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp, loggerOptions } from './app';
import { loadEnv } from './config';
import { ensureOwner, resetOwnerPassword } from './db/bootstrap';
import { createDatabase } from './db/client';
import { runMigrations } from './db/migrate';
import { markSignal, startLifecycle } from './lib/lifecycle';
import { listenTarget, loadEnvFileInto } from './lib/runtime';

const selfPath = fileURLToPath(import.meta.url);

function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return realpathSync(entry) === realpathSync(selfPath);
  } catch {
    return false;
  }
}

const [command = 'start', ...args] = isDirectRun() ? process.argv.slice(2) : [];

// Serverdagi maxfiy sozlamalar: ilova papkasidagi .env (repoga tushmaydi).
const envFile = process.env.SMY_ENV_FILE ?? join(dirname(selfPath), '.env');
const envLoaded = loadEnvFileInto(envFile, process.env);
const env = loadEnv();

function requireDbUrl(): string {
  if (!env.DATABASE_URL) {
    console.error('DATABASE_URL o‘rnatilmagan');
    process.exit(1);
  }
  return env.DATABASE_URL;
}

async function main() {
  switch (command) {
    case 'migrate': {
      const database = createDatabase(requireDbUrl(), { connectionLimit: 1 });
      try {
        await runMigrations(database);
      } finally {
        await database.close();
      }
      return;
    }
    case 'owner:password': {
      const [login, password] = args;
      if (!login || !password || password.length < 8) {
        console.error('Foydalanish: node server.js owner:password <login> <yangi-parol (≥ 8)>');
        process.exit(1);
      }
      const database = createDatabase(requireDbUrl(), { connectionLimit: 1 });
      try {
        const ok = await resetOwnerPassword(database.db, login.toLowerCase(), password);
        console.log(ok ? 'Parol yangilandi (kirishda almashtiriladi).' : 'Bunday login yo‘q.');
        if (!ok) process.exitCode = 1;
      } finally {
        await database.close();
      }
      return;
    }
    case 'start': {
      const database = env.DATABASE_URL ? createDatabase(env.DATABASE_URL) : null;
      const app = await buildApp({ env, database, logger: loggerOptions(env) });
      if (!database) app.log.warn('DATABASE_URL yo‘q — baza ulanmagan');
      if (envLoaded !== null) app.log.info(`.env: ${String(envLoaded)} ta o'zgaruvchi yuklandi`);
      if (database) {
        const owner = await ensureOwner(database.db, env.SMY_OWNER_LOGIN, env.SMY_OWNER_PASSWORD);
        if (owner === 'created') app.log.info(`Egasi yaratildi: ${env.SMY_OWNER_LOGIN ?? ''}`);
        if (owner === 'skipped') {
          app.log.warn('Bazada hisob yo‘q: SMY_OWNER_LOGIN va SMY_OWNER_PASSWORD ni qo‘ying');
        }
      }
      startLifecycle();
      // S3: loyihalar monitoringi — ishga tushgach tez, keyin har daqiqada (ichida ~5 daqiqa oralig'i).
      const tick = () => {
        void app.monitor?.maybeRun().catch((err: unknown) => {
          app.log.warn({ err }, 'monitor xato');
        });
      };
      setTimeout(tick, 3000);
      setInterval(tick, 60_000);
      // Passenger (lsnode) so'rovlar orasida jarayonni "bo'sh" deb chiqarib yubormasin.
      setInterval(() => undefined, 60_000);
      const shutdown = (signal: string) => {
        markSignal(signal);
        app.log.info(`${signal} — to'xtatilmoqda`);
        void app.close().then(() => process.exit(0));
      };
      process.on('unhandledRejection', (err: unknown) => {
        app.log.error({ err }, 'unhandledRejection');
      });
      process.once('SIGTERM', () => {
        shutdown('SIGTERM');
      });
      process.once('SIGINT', () => {
        shutdown('SIGINT');
      });
      await app.listen(listenTarget(env.PORT, env.HOST));
      return;
    }
    default:
      console.error(
        `Noma'lum buyruq: ${command}. Foydalanish: server.js [start|migrate|owner:password <login> <parol>]`,
      );
      process.exit(1);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
