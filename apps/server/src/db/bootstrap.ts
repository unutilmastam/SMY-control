import { eq } from 'drizzle-orm';
import { hashPassword } from '../modules/auth/service';
import { ulid } from '../lib/ulid';
import type { Db } from './client';
import * as s from './schema';

/**
 * Birinchi ishga tushish: bazada hisob yo'q bo'lsa — `.env` dagi login/parol bilan egasi
 * (VENDOR) yaratiladi; birinchi kirishda parolni almashtirish majburiy.
 * Hisob bor bo'lsa — hech narsa qilinmaydi (parol `.env` dan qayta yozilmaydi).
 */
export async function ensureOwner(
  db: Db,
  login: string | undefined,
  password: string | undefined,
): Promise<'created' | 'exists' | 'skipped'> {
  const [any] = await db.select({ id: s.users.id }).from(s.users).limit(1);
  if (any) return 'exists';
  if (!login || !password) return 'skipped';
  const [taken] = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.login, login));
  if (taken) return 'exists';
  await db.insert(s.users).values({
    publicId: ulid(),
    login,
    passwordHash: await hashPassword(password),
    fullName: 'SMY Control',
    role: 'VENDOR',
    mustChangePassword: true,
  });
  return 'created';
}

/** Parolni tiklash (server terminalidan): yangi vaqtinchalik parol, barcha sessiyalar yopiladi. */
export async function resetOwnerPassword(
  db: Db,
  login: string,
  password: string,
): Promise<boolean> {
  const [user] = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.login, login));
  if (!user) return false;
  await db
    .update(s.users)
    .set({ passwordHash: await hashPassword(password), mustChangePassword: true, isActive: true })
    .where(eq(s.users.id, user.id));
  await db.delete(s.refreshTokens).where(eq(s.refreshTokens.userId, user.id));
  return true;
}
