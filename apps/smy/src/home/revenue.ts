import type { SubscriptionPayment } from '@smy/shared';

/** B108: "Daromad dinamikasi" davrlari. */
export const REVENUE_PERIODS = ['d7', 'd30', 'd90', 'year'] as const;
export type RevenuePeriod = (typeof REVENUE_PERIODS)[number];

const DAY = 86_400_000;
const TZ = 5 * 3_600_000; // Asia/Tashkent (UTC+5, yozgi vaqt yo'q)

/** Toshkent kuni boshi (ms, UTC). */
const dayStart = (ms: number) => Math.floor((ms + TZ) / DAY) * DAY - TZ;

export interface Bucket {
  from: number;
  to: number;
  sum: number;
}

/**
 * To'lovlarni davr bo'yicha bo'laklarga yig'adi (haqiqiy `paidAt` + `amount`):
 * 7/30 kun — kunlik, 90 kun — haftalik, yil — oylik. `sum` — davr boshidan shu bo'lak
 * oxirigacha jami (o'sib boruvchi).
 */
export function revenueBuckets(
  items: readonly SubscriptionPayment[],
  period: RevenuePeriod,
  now = Date.now(),
): Bucket[] {
  const today = dayStart(now);
  const buckets: Bucket[] = [];
  if (period === 'year') {
    const d = new Date(now + TZ);
    for (let i = 11; i >= 0; i -= 1) {
      const from = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1) - TZ;
      const to = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i + 1, 1) - TZ;
      buckets.push({ from, to, sum: 0 });
    }
  } else {
    const days = period === 'd7' ? 7 : period === 'd30' ? 30 : 91;
    const step = period === 'd90' ? 7 : 1;
    for (let start = today - (days - 1) * DAY; start <= today; start += step * DAY) {
      buckets.push({ from: start, to: Math.min(start + step * DAY, today + DAY), sum: 0 });
    }
  }
  for (const p of items) {
    const at = Date.parse(p.paidAt);
    const b = buckets.find((x) => at >= x.from && at < x.to);
    if (b) b.sum += p.amount;
  }
  // Chiziq — davr boshidan o'sib boruvchi jami (siyrak to'lovlar "nayza" bo'lib ko'rinmaydi).
  let run = 0;
  for (const b of buckets) {
    run += b.sum;
    b.sum = run;
  }
  return buckets;
}

const dateFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
});
const monthFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  month: '2-digit',
  year: '2-digit',
});

export function bucketLabel(b: Bucket, period: RevenuePeriod): string {
  if (period === 'year') return monthFmt.format(b.from);
  if (period === 'd90') return `${dateFmt.format(b.from)}–${dateFmt.format(b.to - 1)}`;
  return dateFmt.format(b.from);
}
