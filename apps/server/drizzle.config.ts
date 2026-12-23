import { defineConfig } from 'drizzle-kit';

// Migratsiya yaratish (DB kerak emas): pnpm --filter @barff/api db:generate
export default defineConfig({
  dialect: 'mysql',
  schema: './src/db/schema.ts',
  out: './migrations',
  casing: 'snake_case',
  strict: true,
  verbose: true,
});
