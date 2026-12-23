import { sql } from 'drizzle-orm';
import { bigint, char, datetime } from 'drizzle-orm/mysql-core';

/** Ichki kalit: BIGINT UNSIGNED AUTO_INCREMENT (docs/03). */
export const id = () =>
  bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey();

/** Tashqi kalit ustuni (BIGINT UNSIGNED). */
export const fk = (name: string) => bigint(name, { mode: 'number', unsigned: true });

/** Tashqariga ko'rinadigan identifikator — ULID. */
export const publicId = () => char('public_id', { length: 26 }).notNull().unique();

/** Pul — butun so'm, BIGINT (CLAUDE.md §6). */
export const money = (name: string) => bigint(name, { mode: 'number' });

/** UTC vaqt, millisekund aniqligida. */
export const utc = (name: string) => datetime(name, { mode: 'date', fsp: 3 });

export const timestamps = {
  createdAt: utc('created_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP(3)`),
  updatedAt: utc('updated_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP(3)`)
    .$onUpdateFn(() => new Date()),
};

/** Yumshoq o'chirish (buyurtma, mahsulot, diler). */
export const softDelete = { deletedAt: utc('deleted_at') };
