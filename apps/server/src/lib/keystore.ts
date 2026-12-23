import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client';
import * as s from '../db/schema';
import type { SecretBox } from './secret-box';
import { generateSigningKeys, loadSigningKeys, type SigningKeys } from './signing';

const SIGNING_KEY = 'license.signing_key';
const storedSchema = z.object({ privateEnc: z.string(), publicKey: z.string() });

/**
 * Litsenziya imzo kaliti bazada (shifrlangan) — birinchi ishga tushishda bir marta yaratiladi.
 * Kalit almashsa barcha loyihalardagi `SMY_PUBLIC_KEY` ni yangilash kerak bo'ladi — shuning uchun
 * mavjud kalit hech qachon avtomatik almashtirilmaydi (ochilmasa — xato, server to'xtaydi).
 */
export async function loadOrCreateSigningKeys(db: Db, box: SecretBox): Promise<SigningKeys> {
  const [row] = await db
    .select({ value: s.settings.value })
    .from(s.settings)
    .where(eq(s.settings.key, SIGNING_KEY))
    .limit(1);
  if (row) {
    const stored = storedSchema.parse(row.value);
    const pem = box.open(stored.privateEnc);
    if (!pem) {
      throw new Error(
        'Litsenziya kaliti ochilmadi: SETTINGS_ENCRYPTION_KEY o‘zgargan. Eski qiymatni qaytaring.',
      );
    }
    return loadSigningKeys(pem);
  }
  const gen = generateSigningKeys();
  const value = { privateEnc: box.seal(gen.privatePem), publicKey: gen.publicKey };
  await db
    .insert(s.settings)
    .values({ key: SIGNING_KEY, value })
    .onDuplicateKeyUpdate({
      // Parallel ishga tushishda — birinchisi yozgani qoladi.
      set: { key: SIGNING_KEY },
    });
  const [after] = await db
    .select({ value: s.settings.value })
    .from(s.settings)
    .where(eq(s.settings.key, SIGNING_KEY))
    .limit(1);
  const pem = box.open(storedSchema.parse(after?.value).privateEnc);
  if (!pem) throw new Error('Litsenziya kaliti saqlanmadi');
  return loadSigningKeys(pem);
}
