import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../../db/client';
import * as s from '../../db/schema';
import type { SecretBox } from '../../lib/secret-box';
import { generateVapidKeys } from '../../lib/web-push';

/** `settings` jadvalidagi kalit: `{ publicKey, privateKey }` (shifrlangan). */
export const VAPID_SETTINGS_KEY = 'push_vapid';

const storedSchema = z.object({ publicKey: z.string().min(80), sealed: z.string() });

/**
 * Web-push kalitlari `.env` da berilmagan bo'lsa — bazadan olinadi, yo'q bo'lsa bir marta
 * yaratilib saqlanadi (yopiq kalit SecretBox bilan shifrlanadi). Shunda push serverda
 * qo'shimcha sozlamasiz ishlaydi; `.env` dagi VAPID_* har doim ustun.
 */
export async function loadOrCreateVapid(
  db: Db,
  box: SecretBox,
): Promise<{ publicKey: string; privateKey: string }> {
  const [row] = await db
    .select({ value: s.settings.value })
    .from(s.settings)
    .where(eq(s.settings.key, VAPID_SETTINGS_KEY));
  const parsed = storedSchema.safeParse(row?.value);
  if (parsed.success) {
    const privateKey = box.open(parsed.data.sealed);
    if (privateKey) return { publicKey: parsed.data.publicKey, privateKey };
  }
  const keys = generateVapidKeys();
  const value = { publicKey: keys.publicKey, sealed: box.seal(keys.privateKey) };
  await db
    .insert(s.settings)
    .values({ key: VAPID_SETTINGS_KEY, value })
    .onDuplicateKeyUpdate({ set: { value } });
  return keys;
}
