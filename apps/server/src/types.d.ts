import type { Database } from './db/client';
import type { ProjectMonitor } from './modules/notify/monitor';
import type { Notifier } from './modules/notify/service';

declare module 'fastify' {
  interface FastifyInstance {
    /** Baza ulanishi; DATABASE_URL berilmagan bo'lsa (test/dev) — null. */
    database: Database | null;
    /** S3: bildirishnomalar (baza yo'q bo'lsa — null). */
    notifier: Notifier | null;
    monitor: ProjectMonitor | null;
  }
}
