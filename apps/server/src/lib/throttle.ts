/**
 * Login brute-force himoyasi (docs/07 §1): bitta kalit (IP + telefon) uchun
 * 1 daqiqada 5 ta xato urinish → 15 daqiqa blok.
 *
 * Xotirada saqlanadi — bitta Node jarayoni uchun. Passenger bir nechta jarayon ochsa,
 * chegara jarayonlar soniga ko'payadi (SAVOLLAR #19). Global rate-limit qo'shimcha himoya.
 */
export interface ThrottleOptions {
  maxFails: number;
  windowMs: number;
  blockMs: number;
  /** Xotira chegarasi: shundan oshsa eskilari tozalanadi. */
  maxKeys: number;
}

interface Entry {
  fails: number;
  windowStart: number;
  blockedUntil: number;
}

export type ThrottleCheck = { allowed: true } | { allowed: false; retryAfterSec: number };

export const LOGIN_THROTTLE: ThrottleOptions = {
  maxFails: 5,
  windowMs: 60_000,
  blockMs: 15 * 60_000,
  maxKeys: 10_000,
};

/**
 * B66: hisob bo'yicha (IP'dan qat'i nazar) — taqsimlangan (ko'p IP'dan) parol tanlashga qarshi.
 * 15 daqiqada 10 xato → shu hisobga 15 daqiqa kirish yopiladi. Haqiqiy egasi 15 daqiqa kutadi
 * yoki admin parolni tiklaydi.
 */
export const ACCOUNT_LOGIN_THROTTLE: ThrottleOptions = {
  maxFails: 10,
  windowMs: 15 * 60_000,
  blockMs: 15 * 60_000,
  maxKeys: 10_000,
};

export class Throttle {
  private readonly entries = new Map<string, Entry>();

  constructor(
    private readonly opts: ThrottleOptions = LOGIN_THROTTLE,
    private readonly now: () => number = Date.now,
  ) {}

  check(key: string): ThrottleCheck {
    const e = this.entries.get(key);
    const t = this.now();
    if (e && e.blockedUntil > t) {
      return { allowed: false, retryAfterSec: Math.ceil((e.blockedUntil - t) / 1000) };
    }
    return { allowed: true };
  }

  /** Xato urinish. Chegaraga yetsa — blok boshlanadi va false qaytadi. */
  fail(key: string): ThrottleCheck {
    const t = this.now();
    let e = this.entries.get(key);
    if (!e || t - e.windowStart > this.opts.windowMs || (e.blockedUntil && e.blockedUntil <= t)) {
      e = { fails: 0, windowStart: t, blockedUntil: 0 };
    }
    e.fails += 1;
    if (e.fails >= this.opts.maxFails) e.blockedUntil = t + this.opts.blockMs;
    this.entries.set(key, e);
    this.prune(t);
    return this.check(key);
  }

  reset(key: string): void {
    this.entries.delete(key);
  }

  get size(): number {
    return this.entries.size;
  }

  private prune(t: number): void {
    if (this.entries.size <= this.opts.maxKeys) return;
    for (const [k, e] of this.entries) {
      if (e.blockedUntil <= t && t - e.windowStart > this.opts.windowMs) this.entries.delete(k);
    }
    // Hali ham ko'p bo'lsa — eng eskilari (Map qo'shilish tartibida).
    for (const k of this.entries.keys()) {
      if (this.entries.size <= this.opts.maxKeys) break;
      this.entries.delete(k);
    }
  }
}

/**
 * B66: chegaralovchi umumiy shakli — xotirada (`Throttle`, testlar) yoki bazada (`DbThrottle`,
 * production: Passenger jarayonni tez-tez qayta ishga tushiradi va bir nechta jarayon ochadi —
 * xotiradagi hisob yo'qoladi).
 */
export interface RateGuard {
  check(key: string): ThrottleCheck | Promise<ThrottleCheck>;
  fail(key: string): ThrottleCheck | Promise<ThrottleCheck>;
  reset(key: string): void | Promise<void>;
}
