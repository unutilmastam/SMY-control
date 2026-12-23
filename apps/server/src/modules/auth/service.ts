import { randomBytes } from 'node:crypto';
import type { AuthUser } from '@smy/shared';
import { REFRESH_TOKEN_TTL_SEC } from '@smy/shared';
import bcrypt from 'bcryptjs';
import { and, eq, isNull, lt, ne, or, sql } from 'drizzle-orm';
import type { Db, DbExecutor } from '../../db/client';
import * as s from '../../db/schema';
import type { TokenService } from '../../lib/tokens';

export const BCRYPT_COST = 11; // docs/07 §1

/**
 * Mavjud bo'lmagan foydalanuvchi uchun ham bcrypt bajariladi — vaqt bo'yicha farq qilmasin.
 * B104: tayyor xesh (narxi 11) — avval server har yonishda `hashSync` qilardi: hostingda 1–2 s
 * sovuq start. Taqqoslash vaqti bir xil (narx xesh ichida).
 */
const DUMMY_HASH = '$2b$11$lmjQ0sTq9NRMJk37PG0ijezcG5Nce/QrhCWzQXToGToXQI1u.xULa';

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  const ok = await bcrypt.compare(password, hash ?? DUMMY_HASH);
  return hash !== null && ok;
}

/** Foydalanuvchi ma'lumoti (frontend uchun, ichki id'larsiz). */
export async function loadAuthUser(db: Db, userId: number): Promise<AuthUser | null> {
  const [row] = await db
    .select({
      publicId: s.users.publicId,
      phone: s.users.phone,
      login: s.users.login,
      fullName: s.users.fullName,
      role: s.users.role,
      locale: s.users.locale,
      mustChangePassword: s.users.mustChangePassword,
      avatarUrl: s.users.avatarUrl,
      email: s.users.email,
      prefs: s.users.prefs,
    })
    .from(s.users)
    .where(eq(s.users.id, userId))
    .limit(1);
  if (!row) return null;
  return {
    id: row.publicId,
    phone: row.phone,
    login: row.login,
    fullName: row.fullName,
    role: row.role,
    locale: row.locale,
    mustChangePassword: row.mustChangePassword,
    avatarUrl: row.avatarUrl,
    email: row.email,
    prefs: row.prefs ?? {},
  };
}

export interface ClientInfo {
  userAgent: string | undefined;
  ip: string;
}

/** Yangi refresh token yozadi va xom qiymatini qaytaradi (cookie uchun). */
export async function issueRefreshToken(
  db: DbExecutor,
  tokens: TokenService,
  userId: number,
  client: ClientInfo,
  deviceId: number | null = null,
  /** B62: almashtirishda — eski zanjir va ota token. Login'da — yangi zanjir. */
  chain: { familyId: string; parentId: number } | null = null,
): Promise<string> {
  const { token, hash } = tokens.newRefresh();
  await db.insert(s.refreshTokens).values({
    userId,
    deviceId,
    tokenHash: hash,
    userAgent: client.userAgent?.slice(0, 255) ?? null,
    ip: client.ip.slice(0, 45),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SEC * 1000),
    familyId: chain?.familyId ?? randomBytes(16).toString('hex'),
    parentId: chain?.parentId ?? null,
  });
  return token;
}

export type RotateResult =
  | { ok: true; userId: number; token: string }
  | { ok: false; reason: 'unknown' | 'expired' | 'reused' | 'inactive' };

/**
 * Refresh token almashtirish (rotation).
 *
 * B62: almashtirilgan (eski) token qayta kelsa:
 * - uning o'rnini olgan token hali BIRORTA ham ishlatilmagan bo'lsa — bu o'g'irlik emas, javob
 *   qurilmaga yetib bormagan (internet uzildi, ilova fonga o'tdi, ikki so'rov bir vaqtda):
 *   ishlatilmagan token bekor qilinadi va zanjir davom etadi;
 * - aks holda — o'g'irlik gumoni: faqat SHU zanjir (shu qurilmadagi sessiya) yopiladi.
 *   Avval foydalanuvchining barcha qurilmalari chiqarib yuborilardi (kompyuterda kirsa telefon chiqib
 *   ketardi).
 */
export async function rotateRefreshToken(
  db: Db,
  tokens: TokenService,
  rawToken: string,
  client: ClientInfo,
): Promise<RotateResult> {
  const hash = tokens.hashRefresh(rawToken);
  const [row] = await db
    .select({
      id: s.refreshTokens.id,
      userId: s.refreshTokens.userId,
      expiresAt: s.refreshTokens.expiresAt,
      revokedAt: s.refreshTokens.revokedAt,
      deviceId: s.refreshTokens.deviceId,
      familyId: s.refreshTokens.familyId,
      isActive: s.users.isActive,
    })
    .from(s.refreshTokens)
    .innerJoin(s.users, eq(s.users.id, s.refreshTokens.userId))
    .where(eq(s.refreshTokens.tokenHash, hash))
    .limit(1);

  if (!row) return { ok: false, reason: 'unknown' };
  if (row.expiresAt.getTime() <= Date.now()) return { ok: false, reason: 'expired' };
  if (!row.isActive) {
    await revokeAllUserTokens(db, row.userId);
    return { ok: false, reason: 'inactive' };
  }
  // Eski yozuvlar (B62 dan oldin) — zanjirsiz: o'z id'si zanjir bo'ladi.
  const familyId = row.familyId ?? `legacy-${String(row.id)}`;

  return db.transaction(async (tx) => {
    if (row.revokedAt) {
      // Bu tokendan keyin berilgan, hali ishlatilmagan token — javob yetib bormagan.
      const [child] = await tx
        .select({ id: s.refreshTokens.id })
        .from(s.refreshTokens)
        .where(and(eq(s.refreshTokens.parentId, row.id), isNull(s.refreshTokens.revokedAt)))
        .limit(1);
      if (child) {
        const [upd] = await tx
          .update(s.refreshTokens)
          .set({ revokedAt: new Date() })
          .where(and(eq(s.refreshTokens.id, child.id), isNull(s.refreshTokens.revokedAt)));
        if (upd.affectedRows === 1) {
          const token = await issueRefreshToken(tx, tokens, row.userId, client, row.deviceId, {
            familyId,
            parentId: child.id,
          });
          return { ok: true as const, userId: row.userId, token };
        }
      }
      await revokeFamily(tx, row.userId, row.familyId, row.id);
      return { ok: false as const, reason: 'reused' as const };
    }
    const [upd] = await tx
      .update(s.refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(s.refreshTokens.id, row.id), isNull(s.refreshTokens.revokedAt)));
    // Parallel so'rov allaqachon almashtirgan — keyingi urinishda yuqoridagi yo'l bilan davom etadi.
    if (upd.affectedRows !== 1) return { ok: false as const, reason: 'unknown' as const };
    const token = await issueRefreshToken(tx, tokens, row.userId, client, row.deviceId, {
      familyId,
      parentId: row.id,
    });
    return { ok: true as const, userId: row.userId, token };
  });
}

/** B62: bitta zanjirni (bitta qurilmadagi sessiyani) yopish. */
async function revokeFamily(
  db: DbExecutor,
  userId: number,
  familyId: string | null,
  tokenId: number,
) {
  await db
    .delete(s.refreshTokens)
    .where(
      and(
        eq(s.refreshTokens.userId, userId),
        familyId ? eq(s.refreshTokens.familyId, familyId) : eq(s.refreshTokens.id, tokenId),
      ),
    );
}

/**
 * Aniq bekor qilish (logout, parol almashtirish, bloklash) — yozuv O'CHIRILADI.
 * `revoked_at` faqat rotation uchun: shunda bekor qilingan token qayta kelsa — bu aniq o'g'irlik.
 */
export async function revokeRefreshToken(db: Db, tokens: TokenService, rawToken: string) {
  await db
    .delete(s.refreshTokens)
    .where(eq(s.refreshTokens.tokenHash, tokens.hashRefresh(rawToken)));
}

/** Barcha sessiyalar (ixtiyoriy: joriy token bundan mustasno). */
export async function revokeAllUserTokens(db: Db, userId: number, exceptHash?: string) {
  await db
    .delete(s.refreshTokens)
    .where(
      and(
        eq(s.refreshTokens.userId, userId),
        exceptHash ? ne(s.refreshTokens.tokenHash, exceptHash) : undefined,
      ),
    );
}

/**
 * Eskirgan yozuvlarni tozalash (login paytida, faqat shu foydalanuvchi uchun — yengil).
 * Almashtirilganlar 7 kun saqlanadi — o'g'irlikni aniqlash uchun.
 */
export async function pruneUserTokens(db: Db, userId: number) {
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  await db
    .delete(s.refreshTokens)
    .where(
      and(
        eq(s.refreshTokens.userId, userId),
        or(lt(s.refreshTokens.expiresAt, new Date()), lt(s.refreshTokens.revokedAt, weekAgo)),
      ),
    );
}

export async function touchLastSeen(db: Db, userId: number) {
  await db
    .update(s.users)
    .set({ lastSeenAt: sql`CURRENT_TIMESTAMP(3)` })
    .where(eq(s.users.id, userId));
}
