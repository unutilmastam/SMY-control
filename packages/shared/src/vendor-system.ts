import { z } from 'zod';

// B99: alohida kirish nuqtasi (`@smy/shared/vendor-system`) — boshqa ilovalar bundle'iga tushmaydi.
const isoDate = z.iso.datetime({ offset: true });
const bytes = z.number().int().nonnegative();

/**
 * B99: GET /vendor/system — hosting resurslari (disk, xotira, protsessor). `source` — qiymat
 * qayerdan olingani: `quota` (hosting hisob kvotasi), `config` (.env dagi chegara), `filesystem`
 * (butun disk), `cgroup` (hisobning RAM chegarasi), `system` (server umumiy RAM).
 */
export const vendorSystemSchema = z.object({
  checkedAt: isoDate,
  disk: z.object({
    usedBytes: bytes,
    totalBytes: bytes.nullable(),
    source: z.enum(['quota', 'config', 'filesystem', 'unknown']),
    files: z.object({ used: bytes, limit: bytes.nullable() }).nullable(),
  }),
  memory: z.object({
    usedBytes: bytes,
    totalBytes: bytes.nullable(),
    appBytes: bytes,
    source: z.enum(['cgroup', 'system']),
  }),
  cpu: z.object({ load1: z.number().nonnegative(), cores: z.number().int().positive() }),
  storage: z.object({
    databaseBytes: bytes.nullable(),
    uploadsBytes: bytes.nullable(),
    backupsBytes: bytes.nullable(),
  }),
  node: z.string(),
});
export type VendorSystem = z.infer<typeof vendorSystemSchema>;
