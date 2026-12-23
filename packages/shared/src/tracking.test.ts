import { describe, expect, it } from 'vitest';
import {
  bearing,
  detectStops,
  inServiceArea,
  isPlausibleMove,
  liveTone,
  phoneLocationSchema,
  pickPosition,
  roughEtaSec,
  simplifyTrack,
  stageOf,
  trackStats,
  type Fix,
  type TrackPoint,
} from './index';

const NOW = Date.UTC(2026, 11, 9, 8, 0, 0);
const fix = (ageMs: number, source: Fix['source']): Fix => ({
  lat: 41.3,
  lng: 69.2,
  at: NOW - ageMs,
  source,
});

describe('manba tanlash (docs/11 §1)', () => {
  it('qurilma ≤ 60 s → qurilma; aks holda telefon ≤ 60 s; aks holda oxirgisi (eskirgan)', () => {
    expect(pickPosition(fix(30_000, 'DEVICE'), fix(5_000, 'PHONE'), NOW)?.fix.source).toBe(
      'DEVICE',
    );
    expect(pickPosition(fix(90_000, 'DEVICE'), fix(5_000, 'PHONE'), NOW)?.fix.source).toBe('PHONE');
    const old = pickPosition(fix(400_000, 'DEVICE'), fix(200_000, 'PHONE'), NOW);
    expect(old).toMatchObject({ stale: true, fix: { source: 'PHONE' } });
    expect(pickPosition(null, fix(10_000, 'PHONE'), NOW)?.stale).toBe(false);
    expect(pickPosition(null, null, NOW)).toBeNull();
  });
});

describe('filtrlar', () => {
  it('O‘zbekiston hududi', () => {
    expect(inServiceArea({ lat: 41.31, lng: 69.28 })).toBe(true);
    expect(inServiceArea({ lat: 0, lng: 0 })).toBe(false);
  });

  it('sakrash > 200 km/soat — tashlanadi', () => {
    const a = { lat: 41.3, lng: 69.2, at: NOW };
    // ~1.1 km 10 s da = ~400 km/soat
    expect(isPlausibleMove(a, { lat: 41.31, lng: 69.2, at: NOW + 10_000 })).toBe(false);
    // ~1.1 km 60 s da = ~67 km/soat
    expect(isPlausibleMove(a, { lat: 41.31, lng: 69.2, at: NOW + 60_000 })).toBe(true);
    expect(isPlausibleMove(a, { lat: 41.3, lng: 69.2, at: NOW })).toBe(false);
    expect(isPlausibleMove(null, a)).toBe(true);
  });

  it('yo‘nalish', () => {
    expect(bearing({ lat: 41, lng: 69 }, { lat: 42, lng: 69 })).toBe(0);
    expect(bearing({ lat: 41, lng: 69 }, { lat: 41, lng: 70 })).toBeGreaterThan(85);
    expect(bearing({ lat: 41, lng: 69 }, { lat: 40, lng: 69 })).toBe(180);
  });
});

describe('geofence va ETA', () => {
  it('≤ 150 m yetib keldi, ≤ 1 km yaqinlashmoqda', () => {
    expect(stageOf(120)).toBe('ARRIVED');
    expect(stageOf(150)).toBe('ARRIVED');
    expect(stageOf(800)).toBe('APPROACHING');
    expect(stageOf(1500)).toBe('ON_THE_WAY');
  });
  it('zaxira ETA', () => {
    expect(roughEtaSec(5000)).toBe(972);
    expect(roughEtaSec(0)).toBe(0);
  });
});

describe('iz', () => {
  // To'g'ri chiziq bo'ylab 10 nuqta (har 10 s, ~110 m) + 6 daqiqa to'xtash.
  const line: TrackPoint[] = Array.from({ length: 10 }, (_, i) => ({
    lat: 41.3 + i * 0.001,
    lng: 69.2,
    at: NOW + i * 10_000,
  }));
  const stopAt: TrackPoint = line[9] ?? { lat: 0, lng: 0, at: 0 };
  const stop: TrackPoint[] = Array.from({ length: 7 }, (_, i) => ({
    lat: stopAt.lat + (i % 2) * 0.00003,
    lng: 69.2,
    at: stopAt.at + (i + 1) * 60_000,
  }));
  const track = [...line, ...stop];

  it('Douglas-Peucker: to‘g‘ri chiziq 2 nuqtaga', () => {
    expect(simplifyTrack(line)).toHaveLength(2);
    const bent = [...line, { lat: 41.309, lng: 69.21, at: NOW + 200_000 }];
    expect(simplifyTrack(bent).length).toBe(3);
  });

  it('to‘xtash joylari', () => {
    const stops = detectStops(track);
    expect(stops).toHaveLength(1);
    expect(stops[0]?.durationSec).toBe(420);
  });

  it('km va vaqt: titrash masofaga qo‘shilmaydi, signal uzilishi hisoblanmaydi', () => {
    const s = trackStats(track);
    expect(s.distanceKm).toBeCloseTo(1, 0);
    expect(s.movingSec).toBe(90);
    expect(s.stoppedSec).toBe(420);
    const gap = trackStats([line[0] ?? stopAt, { ...stopAt, at: NOW + 3_600_000 }]);
    expect(gap.distanceKm).toBe(0);
  });
});

describe('marker rangi', () => {
  const base = { at: NOW - 5_000, speedKmh: 40, stoppedSince: null, delivering: true };
  it('ustuvorlik: signal yo‘q → tezlik → to‘xtagan → yo‘lda / bo‘sh', () => {
    expect(liveTone({ ...base, at: NOW - 6 * 60_000 }, NOW)).toBe('lost');
    expect(liveTone({ ...base, speedKmh: 120 }, NOW)).toBe('overspeed');
    expect(liveTone({ ...base, speedKmh: 0, stoppedSince: NOW - 10 * 60_000 }, NOW)).toBe(
      'stopped',
    );
    expect(liveTone(base, NOW)).toBe('delivering');
    expect(liveTone({ ...base, delivering: false }, NOW)).toBe('free');
    expect(liveTone({ ...base, speedKmh: 100 }, NOW, 110)).toBe('delivering');
  });
});

describe('telefon nuqtasi sxemasi', () => {
  it('chegaralar', () => {
    expect(phoneLocationSchema.safeParse({ lat: 41.3, lng: 69.2, speedKmh: 30 }).success).toBe(
      true,
    );
    expect(phoneLocationSchema.safeParse({ lat: 91, lng: 69.2 }).success).toBe(false);
    expect(phoneLocationSchema.safeParse({ lat: 41, lng: 69, course: 400 }).success).toBe(false);
  });
});
