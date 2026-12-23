import { describe, expect, it, vi } from 'vitest';
import { locateDevice } from './locate';

type Step = { ok: true; lat: number } | { ok: false; code: number };

function fakeGeo(steps: Step[]) {
  const calls: PositionOptions[] = [];
  const geo = {
    getCurrentPosition: vi.fn(
      (ok: PositionCallback, fail: PositionErrorCallback, opts: PositionOptions) => {
        calls.push(opts);
        const s = steps.shift();
        if (!s) return;
        if (s.ok) {
          ok({ coords: { latitude: s.lat, longitude: 67, accuracy: 12.4 } } as GeolocationPosition);
        } else fail({ code: s.code, message: '' } as GeolocationPositionError);
      },
    ),
  } as unknown as Geolocation;
  return { geo, calls };
}

describe('B103: locateDevice', () => {
  it('aniq GPS darhol topsa — ok', async () => {
    const { geo, calls } = fakeGeo([{ ok: true, lat: 38.2 }]);
    expect(await locateDevice(geo)).toEqual({ status: 'ok', lat: 38.2, lng: 67, accuracy: 12 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.enableHighAccuracy).toBe(true);
  });

  it('GPS vaqti tugasa — oddiy usulda qayta urinadi', async () => {
    const { geo, calls } = fakeGeo([
      { ok: false, code: 3 },
      { ok: true, lat: 38.3 },
    ]);
    expect((await locateDevice(geo)).status).toBe('ok');
    expect(calls[1]?.enableHighAccuracy).toBe(false);
  });

  it('ikkala urinish ham rad etilsa — denied', async () => {
    const { geo, calls } = fakeGeo([
      { ok: false, code: 1 },
      { ok: false, code: 1 },
    ]);
    expect(await locateDevice(geo)).toEqual({ status: 'denied' });
    expect(calls).toHaveLength(2);
  });

  it('B105: aniq GPS rad etilsa (Android "Taxminiy" ruxsat) — oddiy usulda topadi', async () => {
    const { geo, calls } = fakeGeo([
      { ok: false, code: 1 },
      { ok: true, lat: 38.4 },
    ]);
    expect((await locateDevice(geo)).status).toBe('ok');
    expect(calls[1]?.enableHighAccuracy).toBe(false);
  });

  it('ikkala urinish ham topolmasa — unavailable (ruxsat emas)', async () => {
    const { geo } = fakeGeo([
      { ok: false, code: 2 },
      { ok: false, code: 3 },
    ]);
    expect(await locateDevice(geo)).toEqual({ status: 'unavailable' });
  });

  it('geolokatsiya yo‘q — unavailable', async () => {
    expect(await locateDevice(undefined)).toEqual({ status: 'unavailable' });
  });
});
