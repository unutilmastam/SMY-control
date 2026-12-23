import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import mysql, { type Pool } from 'mysql2/promise';
import * as schema from './schema';

export type Db = MySql2Database<typeof schema>;
/** Db yoki tranzaksiya ichidagi `tx` — servis funksiyalari ikkalasini ham qabul qiladi. */
export type DbExecutor = Db | Parameters<Parameters<Db['transaction']>[0]>[0];

export interface Database {
  db: Db;
  pool: Pool;
  close: () => Promise<void>;
  ping: (timeoutMs?: number) => Promise<boolean>;
}

/** MySQL ulanish havzasi. Vaqt — UTC (CLAUDE.md §7), pul BIGINT → number (xavfsiz chegarada). */
export function createDatabase(url: string, opts: { connectionLimit?: number } = {}): Database {
  const pool = mysql.createPool({
    uri: url,
    connectionLimit: opts.connectionLimit ?? 5, // shared hosting — kam ulanish
    waitForConnections: true,
    timezone: 'Z',
    dateStrings: ['DATE'],
    supportBigNumbers: true,
    charset: 'utf8mb4_unicode_ci',
    enableKeepAlive: true,
  });
  // Har bir yangi ulanishda sessiya vaqt zonasi — UTC (CURRENT_TIMESTAMP ham UTC bo'lsin).
  pool.pool.on('connection', (conn) => {
    conn.query("SET time_zone = '+00:00'");
  });

  const db = drizzle({ client: pool, schema, mode: 'default', casing: 'snake_case' });

  return {
    db,
    pool,
    close: () => pool.end(),
    ping: async (timeoutMs = 2000) => {
      let timer: NodeJS.Timeout | undefined;
      try {
        await Promise.race([
          pool.query('SELECT 1'),
          new Promise((_, reject) => {
            timer = setTimeout(() => {
              reject(new Error('timeout'));
            }, timeoutMs);
          }),
        ]);
        return true;
      } catch {
        return false;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
