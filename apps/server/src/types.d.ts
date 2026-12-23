import type { Database } from './db/client';

declare module 'fastify' {
  interface FastifyInstance {
    /** Baza ulanishi; DATABASE_URL berilmagan bo'lsa (test/dev) — null. */
    database: Database | null;
  }
}
