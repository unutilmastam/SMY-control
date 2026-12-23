import { randomBytes } from 'node:crypto';

/** Crockford base32 (ULID spetsifikatsiyasi). */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * ULID — 26 belgi: 10 ta vaqt (ms) + 16 ta tasodifiy. Leksikografik tartib = vaqt tartibi.
 * Tashqariga ko'rinadigan `public_id` uchun (docs/03).
 */
export function ulid(now: number = Date.now()): string {
  let time = '';
  let t = now;
  for (let i = 0; i < 10; i++) {
    time = (ALPHABET[t % 32] ?? '0') + time;
    t = Math.floor(t / 32);
  }
  const bytes = randomBytes(16);
  let rand = '';
  for (const b of bytes) rand += ALPHABET[b % 32] ?? '0';
  return time + rand;
}

export const ULID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/;
