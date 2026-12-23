import { z } from 'zod';
import { moneySchema } from './catalog';
import { ORDER_STATUS_VALUES } from './enums';
import { distanceMeters, latSchema, lngSchema } from './shops';

/**
 * Jonli kuzatuv (B15, docs/11). Mijoz qarori (SAVOLLAR #96): joylashuv faqat kuryer telefonidan
 * (ilova ochiq va "Ishdaman"). Mashina GPS qurilmasi keyinroq qo'shilishi mumkin — `source`
 * maydoni shu uchun saqlangan.
 */

export const POSITION_SOURCES = ['PHONE', 'DEVICE'] as const;
export type PositionSource = (typeof POSITION_SOURCES)[number];

/** Nuqta "yangi" hisoblanadi (docs/11 §1). */
export const FRESH_MS = 60_000;
/** Signal yo'q (kulrang/qizil marker, ogohlantirish). */
export const SIGNAL_LOST_MS = 5 * 60_000;
/** To'xtagan: shu radiusda shu vaqtdan ko'p. */
export const STOP_RADIUS_M = 50;
export const STOP_MIN_MS = 3 * 60_000;
/** "Uzoq to'xtash" ogohlantirishi (docs/11 §4). */
export const LONG_STOP_MS = 15 * 60_000;
/** Geofence (docs/11 §8). */
export const APPROACH_M = 1000;
export const ARRIVE_M = 150;
/** Aql bovar qilmaydigan sakrash — nuqta tashlanadi. */
export const MAX_JUMP_KMH = 200;
/** Standart tezlik chegarasi (admin sozlamasi `tracking_overspeed_kmh`). */
export const OVERSPEED_KMH_DEFAULT = 90;
/** Telefon yuborish oralig'i va siljish (docs/11 §3). */
export const PHONE_SEND_MS = 10_000;
export const PHONE_SEND_M = 30;
/** `positions` saqlanish muddati (kun, cron). */
export const POSITIONS_KEEP_DAYS = 90;

export interface Fix {
  lat: number;
  lng: number;
  /** epoch ms */
  at: number;
  source: PositionSource;
}

/**
 * Manba tanlash (docs/11 §1): qurilma ≤ 60 s → telefon ≤ 60 s → oxirgi ma'lum (eskirgan belgisi bilan).
 */
export function pickPosition<T extends Fix>(
  device: T | null,
  phone: T | null,
  now: number,
): { fix: T; stale: boolean } | null {
  if (device && now - device.at <= FRESH_MS) return { fix: device, stale: false };
  if (phone && now - phone.at <= FRESH_MS) return { fix: phone, stale: false };
  const last = [device, phone].filter((f): f is T => f !== null).sort((a, b) => b.at - a.at)[0];
  return last ? { fix: last, stale: true } : null;
}

/** O'zbekiston (zaxira bilan) — bundan tashqaridagi nuqta xato hisoblanadi. */
export const SERVICE_AREA = { minLat: 36.5, maxLat: 46.5, minLng: 55, maxLng: 74 } as const;

export function inServiceArea(p: { lat: number; lng: number }): boolean {
  return (
    p.lat >= SERVICE_AREA.minLat &&
    p.lat <= SERVICE_AREA.maxLat &&
    p.lng >= SERVICE_AREA.minLng &&
    p.lng <= SERVICE_AREA.maxLng
  );
}

/** Oldingi nuqtadan keyingisiga o'tish mumkinmi (> 200 km/soat — sakrash, tashlanadi). */
export function isPlausibleMove(
  prev: { lat: number; lng: number; at: number } | null,
  next: { lat: number; lng: number; at: number },
): boolean {
  if (!prev) return true;
  const dt = (next.at - prev.at) / 1000;
  if (dt <= 0) return false;
  const kmh = (distanceMeters(prev, next) / dt) * 3.6;
  return kmh <= MAX_JUMP_KMH;
}

/** Ikki nuqta orasidagi yo'nalish (0–359°, shimoldan soat yo'nalishida). */
export function bearing(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x =
    Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
    Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
}

/* ------------------------------------------------------------------ geofence va ETA */

export const TRACKING_STAGES = ['ON_THE_WAY', 'APPROACHING', 'ARRIVED'] as const;
export type TrackingStage = (typeof TRACKING_STAGES)[number];

export function stageOf(distanceM: number): TrackingStage {
  if (distanceM <= ARRIVE_M) return 'ARRIVED';
  if (distanceM <= APPROACH_M) return 'APPROACHING';
  return 'ON_THE_WAY';
}

/** Zaxira ETA (server): to'g'ri chiziq × 1.35 shahar koeffitsienti, ~25 km/soat. */
export function roughEtaSec(distanceM: number, avgKmh = 25): number {
  return Math.round(((distanceM * 1.35) / 1000 / avgKmh) * 3600);
}

/* ------------------------------------------------------------------ iz (trail) */

export interface TrackPoint {
  lat: number;
  lng: number;
  /** epoch ms */
  at: number;
  speedKmh?: number | null;
}

/** Massiv elementi (chegarada — xato emas, dastur xatosi). */
function pt<T>(arr: readonly T[], i: number): T {
  const v = arr[i];
  if (v === undefined) throw new RangeError(`index ${String(i)}`);
  return v;
}

/** Nuqtadan kesmagacha masofa (metr, kichik masofalar uchun tekis yaqinlashish). */
function segmentDistance(p: TrackPoint, a: TrackPoint, b: TrackPoint): number {
  const kx = 111_320 * Math.cos((a.lat * Math.PI) / 180);
  const ky = 110_540;
  const px = (p.lng - a.lng) * kx;
  const py = (p.lat - a.lat) * ky;
  const bx = (b.lng - a.lng) * kx;
  const by = (b.lat - a.lat) * ky;
  const len = bx * bx + by * by;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / len));
  return Math.hypot(px - t * bx, py - t * by);
}

/** Douglas-Peucker: izni soddalashtirish (xaritaga yengil javob). */
export function simplifyTrack<T extends TrackPoint>(points: readonly T[], toleranceM = 10): T[] {
  if (points.length <= 2) return [...points];
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [s, e] = stack.pop() ?? [0, 0];
    let maxD = 0;
    let idx = -1;
    for (let i = s + 1; i < e; i++) {
      const d = segmentDistance(pt(points, i), pt(points, s), pt(points, e));
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (idx !== -1 && maxD > toleranceM) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  return points.filter((_, i) => keep[i] === 1);
}

export interface Stop {
  lat: number;
  lng: number;
  from: number;
  to: number;
  durationSec: number;
}

/** To'xtash joylari: `STOP_RADIUS_M` ichida `STOP_MIN_MS` dan ko'p turgan joylar. */
export function detectStops(
  points: readonly TrackPoint[],
  opts: { radiusM?: number; minMs?: number } = {},
): Stop[] {
  const radius = opts.radiusM ?? STOP_RADIUS_M;
  const minMs = opts.minMs ?? STOP_MIN_MS;
  const stops: Stop[] = [];
  let i = 0;
  while (i < points.length) {
    const anchor = pt(points, i);
    let j = i + 1;
    while (j < points.length && distanceMeters(anchor, pt(points, j)) <= radius) j++;
    const last = pt(points, j - 1);
    if (last.at - anchor.at >= minMs) {
      stops.push({
        lat: anchor.lat,
        lng: anchor.lng,
        from: anchor.at,
        to: last.at,
        durationSec: Math.round((last.at - anchor.at) / 1000),
      });
      i = j;
    } else {
      i++;
    }
  }
  return stops;
}

/** Kunlik hisobot: masofa (km), harakat va to'xtash vaqti. Signal uzilishi (> 5 daq) hisoblanmaydi. */
export function trackStats(points: readonly TrackPoint[]): {
  distanceKm: number;
  movingSec: number;
  stoppedSec: number;
} {
  let dist = 0;
  let moving = 0;
  let stopped = 0;
  for (let i = 1; i < points.length; i++) {
    const a = pt(points, i - 1);
    const b = pt(points, i);
    const dt = (b.at - a.at) / 1000;
    if (dt <= 0 || dt * 1000 > SIGNAL_LOST_MS) continue;
    const d = distanceMeters(a, b);
    // GPS "titrashi" (turib qolganda 5–10 m) masofaga qo'shilmaydi.
    if (d / dt < 0.7) {
      stopped += dt;
      continue;
    }
    dist += d;
    moving += dt;
  }
  return {
    distanceKm: Math.round(dist / 100) / 10,
    movingSec: Math.round(moving),
    stoppedSec: Math.round(stopped),
  };
}

/* ------------------------------------------------------------------ marker holati */

export const LIVE_TONES = ['delivering', 'free', 'stopped', 'lost', 'overspeed'] as const;
export type LiveTone = (typeof LIVE_TONES)[number];

/**
 * Marker rangi (docs/11 §4): signal yo'q > 5 daq — qizil; tezlik oshdi — sariq; to'xtagan > 5 daq —
 * kulrang; yo'lda (buyurtma bilan) — yashil; aks holda ko'k.
 */
export function liveTone(
  c: {
    at: number;
    speedKmh: number | null;
    stoppedSince: number | null;
    delivering: boolean;
  },
  now: number,
  overspeedKmh = OVERSPEED_KMH_DEFAULT,
): LiveTone {
  if (now - c.at > SIGNAL_LOST_MS) return 'lost';
  if (c.speedKmh !== null && c.speedKmh > overspeedKmh) return 'overspeed';
  if (c.stoppedSince !== null && now - c.stoppedSince > SIGNAL_LOST_MS) return 'stopped';
  return c.delivering ? 'delivering' : 'free';
}

/* ------------------------------------------------------------------ sxemalar */

/** Telefon nuqtasi (`POST /courier/location`). */
export const phoneLocationSchema = z.object({
  lat: latSchema,
  lng: lngSchema,
  accuracyM: z.number().min(0).max(100_000).optional(),
  /** brauzer `coords.speed` (m/s) → km/soat. */
  speedKmh: z.number().min(0).max(400).optional(),
  course: z.number().min(0).max(360).optional(),
  /** Nuqta vaqti (epoch ms); bo'lmasa — server vaqti. */
  t: z.number().int().positive().optional(),
});
export type PhoneLocation = z.output<typeof phoneLocationSchema>;

export const courierConsentSchema = z.object({ consentedAt: z.string() });

const liveOrderSchema = z.object({
  id: z.string(),
  number: z.string(),
  status: z.enum(ORDER_STATUS_VALUES),
  shopName: z.string(),
  lat: z.number(),
  lng: z.number(),
  distanceM: z.number().int().nullable(),
});

export const liveCourierSchema = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  vehicle: z.string().nullable(),
  status: z.enum(['FREE', 'BUSY', 'OFF']),
  position: z
    .object({
      lat: z.number(),
      lng: z.number(),
      speedKmh: z.number().nullable(),
      course: z.number().nullable(),
      accuracyM: z.number().nullable(),
      source: z.enum(POSITION_SOURCES),
      recordedAt: z.string(),
      stale: z.boolean(),
      stoppedSince: z.string().nullable(),
    })
    .nullable(),
  tone: z.enum(LIVE_TONES).nullable(),
  /** Faol (ACCEPTED/ON_THE_WAY/ASSIGNED) buyurtmalar — yo'ldagilari oldin. */
  orders: z.array(liveOrderSchema),
  cashToCollect: moneySchema,
  deliveredToday: z.number().int(),
});
export type LiveCourier = z.infer<typeof liveCourierSchema>;

export const trackingLiveSchema = z.object({
  items: z.array(liveCourierSchema),
  alerts: z.array(
    z.object({
      id: z.number().int(),
      courierId: z.string(),
      courierName: z.string(),
      type: z.enum(['SIGNAL_LOST', 'LONG_STOP', 'OVERSPEED', 'GEOFENCE_ARRIVED']),
      orderNumber: z.string().nullable(),
      createdAt: z.string(),
    }),
  ),
  overspeedKmh: z.number().int(),
  serverTime: z.string(),
});
export type TrackingLive = z.infer<typeof trackingLiveSchema>;

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const trailQuerySchema = z.object({ date: dateSchema });

export const trailSchema = z.object({
  courierId: z.string(),
  date: z.string(),
  /** [lat, lng, epoch ms, km/soat] — ixcham. */
  points: z.array(z.tuple([z.number(), z.number(), z.number(), z.number().nullable()])),
  stops: z.array(
    z.object({
      lat: z.number(),
      lng: z.number(),
      from: z.string(),
      to: z.string(),
      durationSec: z.number().int(),
    }),
  ),
  deliveries: z.array(
    z.object({
      number: z.string(),
      shopName: z.string(),
      status: z.enum(ORDER_STATUS_VALUES),
      lat: z.number().nullable(),
      lng: z.number().nullable(),
      at: z.string(),
    }),
  ),
  distanceKm: z.number(),
  movingSec: z.number().int(),
  stoppedSec: z.number().int(),
});
export type Trail = z.infer<typeof trailSchema>;

export const trackingReportQuerySchema = z
  .object({ from: dateSchema, to: dateSchema })
  .refine((q) => q.from <= q.to, { error: 'from ≤ to' });

export const trackingReportSchema = z.object({
  from: z.string(),
  to: z.string(),
  items: z.array(
    z.object({
      courierId: z.string(),
      name: z.string(),
      days: z.number().int(),
      distanceKm: z.number(),
      movingSec: z.number().int(),
      stoppedSec: z.number().int(),
      delivered: z.number().int(),
      failed: z.number().int(),
    }),
  ),
});
export type TrackingReport = z.infer<typeof trackingReportSchema>;

/** Buyurtma kuzatuvi (agent va chek havolasi): faqat `ON_THE_WAY` da, aks holda 404. */
export const orderTrackingSchema = z.object({
  stage: z.enum(TRACKING_STAGES),
  courier: z
    .object({
      lat: z.number(),
      lng: z.number(),
      course: z.number().nullable(),
      updatedAt: z.string(),
      stale: z.boolean(),
    })
    .nullable(),
  destination: z.object({ lat: z.number(), lng: z.number() }),
  distanceM: z.number().int().nullable(),
  /** Zaxira (to'g'ri chiziq); brauzer Yandex marshrut bilan aniqlaydi. */
  etaSec: z.number().int().nullable(),
  /** Shu kuryerda bu buyurtmadan oldin yo'ldagi yetkazishlar. */
  before: z.number().int(),
  courierName: z.string(),
  courierPhone: z.string().nullable(),
  vehicle: z.string().nullable(),
  arrivedAt: z.string().nullable(),
});
export type OrderTracking = z.infer<typeof orderTrackingSchema>;
