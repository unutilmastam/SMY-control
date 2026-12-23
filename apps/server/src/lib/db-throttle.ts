import { createHash } from 'node:crypto';
import { eq, lt } from 'drizzle-orm';
import type { Db } from '../db/client';
import * as s from '../db/schema';
import {
  LOGIN_THROTTLE,
  type RateGuard,
  type ThrottleCheck,
  type ThrottleOptions,
} from './throttle';

const DAY_MS = 24 * 60 * 60_000;

/**
 * B66: bazadagi chegaralovchi — `Throttle` bilan bir xil qoida (oynada `maxFails` xato →
 * `blockMs` blok), lekin hisob barcha jarayonlar va qayta ishga tushirishlar uchun umumiy.
 */
export class DbThrottle implements RateGuard {
  constructor(
    private readonly db: () => Db,
    private readonly scope: string,
    private readonly opts: ThrottleOptions = LOGIN_THROTTLE,
    private readonly now: () => number = Date.now,
  ) {}

  private hash(key: string): string {
    return createHash('sha256').update(`${this.scope}|${key}`).digest('hex');
  }

  async check(key: string): Promise<ThrottleCheck> {
    const [row] = await this.db()
      .select({ blockedUntil: s.authThrottle.blockedUntil })
      .from(s.authThrottle)
      .where(eq(s.authThrottle.keyHash, this.hash(key)))
      .limit(1);
    const t = this.now();
    const until = row?.blockedUntil?.getTime() ?? 0;
    return until > t
      ? { allowed: false, retryAfterSec: Math.ceil((until - t) / 1000) }
      : { allowed: true };
  }

  async fail(key: string): Promise<ThrottleCheck> {
    const keyHash = this.hash(key);
    const t = this.now();
    const result = await this.db().transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(s.authThrottle)
        .where(eq(s.authThrottle.keyHash, keyHash))
        .for('update');
      const until = row?.blockedUntil?.getTime() ?? 0;
      const fresh =
        !row || t - row.windowStart.getTime() > this.opts.windowMs || (until > 0 && until <= t);
      const prev = fresh ? null : row;
      const fails = (prev?.fails ?? 0) + 1;
      const windowStart = prev?.windowStart ?? new Date(t);
      const blockedUntil =
        fails >= this.opts.maxFails
          ? new Date(t + this.opts.blockMs)
          : until > t
            ? new Date(until)
            : null;
      const values = { fails, windowStart, blockedUntil, updatedAt: new Date(t) };
      await tx
        .insert(s.authThrottle)
        .values({ keyHash, ...values })
        .onDuplicateKeyUpdate({ set: values });
      return blockedUntil && blockedUntil.getTime() > t
        ? { allowed: false as const, retryAfterSec: Math.ceil((blockedUntil.getTime() - t) / 1000) }
        : { allowed: true as const };
    });
    // Eski yozuvlar — vaqti-vaqti bilan tozalanadi.
    if (Math.random() < 0.02) {
      await this.db()
        .delete(s.authThrottle)
        .where(lt(s.authThrottle.updatedAt, new Date(t - DAY_MS)));
    }
    return result;
  }

  async reset(key: string): Promise<void> {
    await this.db()
      .delete(s.authThrottle)
      .where(eq(s.authThrottle.keyHash, this.hash(key)));
  }
}
