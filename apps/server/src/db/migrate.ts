import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import type { Database } from './client';

/**
 * Migratsiyalar papkasi: production'da dist/server.js yonida (`migrations/`),
 * dev/test'da apps/api/migrations. MIGRATIONS_DIR bilan almashtirsa bo'ladi.
 */
export function resolveMigrationsDir(): string {
  if (process.env.MIGRATIONS_DIR) return resolve(process.env.MIGRATIONS_DIR);
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    join(here, 'migrations'),
    join(here, '../../migrations'),
    join(here, '../migrations'),
  ];
  const found = candidates.find((d) => existsSync(join(d, 'meta', '_journal.json')));
  if (!found) throw new Error(`Migratsiyalar topilmadi: ${candidates.join(', ')}`);
  return found;
}

/** Faqat oldinga (docs/07): qo'llanmagan migratsiyalarni ketma-ket bajaradi. */
export async function runMigrations(database: Database, log: (msg: string) => void = console.log) {
  const folder = resolveMigrationsDir();
  // docs/03: utf8mb4_unicode_ci — yangi jadvallar shu kodlashni oladi.
  try {
    await database.pool.query('ALTER DATABASE CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
  } catch (e) {
    log(`Ogohlantirish: baza kodlashini o'zgartirib bo'lmadi (${(e as Error).message})`);
  }
  log(`Migratsiyalar: ${folder}`);
  await migrate(database.db, { migrationsFolder: folder });
  log('Migratsiyalar bajarildi');
}
