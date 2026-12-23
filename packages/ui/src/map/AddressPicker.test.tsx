import type { GeoReverseResponse } from '@smy/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../theme/ThemeProvider';
import { AddressPicker, REVERSE_DELAY_MS, reverseKey, type AddressGeocoder } from './AddressPicker';
import { loadYmaps, MapUnavailableError } from './loadYmaps';
import { MapView } from './MapView';

const wrap = (ui: ReactNode) => render(<ThemeProvider>{ui}</ThemeProvider>);

const DENOV = { lat: 38.2672, lng: 67.8987 };

function reverseOk(
  precision: GeoReverseResponse['precision'],
  house: string | null,
): GeoReverseResponse {
  const street = "Amir Temur ko'chasi";
  return {
    available: true,
    precision,
    components: [
      { kind: 'locality', name: 'Денау' },
      { kind: 'street', name: 'улица Амира Темура' },
    ],
    address: {
      text: ['Denov', street, house].filter(Boolean).join(', '),
      region: 'Surxondaryo viloyati',
      district: 'Denov tumani',
      locality: 'Denov',
      street,
      house,
    },
    reason: null,
  };
}

function geocoder(
  res: GeoReverseResponse,
): AddressGeocoder & { reverse: ReturnType<typeof vi.fn> } {
  return {
    reverse: vi.fn(() => Promise.resolve(res)),
    suggest: vi.fn(() => Promise.resolve({ available: true, items: [], reason: null })),
  };
}

describe('loadYmaps', () => {
  it('kalitsiz — MapUnavailableError(no-key), skript qo‘shilmaydi', async () => {
    await expect(loadYmaps({ apiKey: undefined })).rejects.toBeInstanceOf(MapUnavailableError);
    expect(document.getElementById('barff-ymaps3')).toBeNull();
  });
});

describe('reverseKey', () => {
  it('~10 m aniqlikda yaxlitlaydi', () => {
    expect(reverseKey(38.267212, 67.898731)).toBe(reverseKey(38.26724, 67.89869));
    expect(reverseKey(38.2672, 67.8987)).not.toBe(reverseKey(38.2682, 67.8987));
  });
});

describe('MapView', () => {
  it('kalit yo‘q — tushunarli holat, onUnavailable chaqiriladi', async () => {
    const onUnavailable = vi.fn();
    wrap(<MapView apiKey={undefined} center={DENOV} onUnavailable={onUnavailable} />);
    expect(await screen.findByText('Xarita yuklanmadi')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Qayta urinish' })).toBeNull();
    expect(onUnavailable).toHaveBeenCalledOnce();
  });
});

describe('AddressPicker', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('xaritani kattalashtirish va X bilan yopish (B37)', () => {
    const g = geocoder(reverseOk('exact', '11-uy'));
    wrap(<AddressPicker apiKey={undefined} geocoder={g} initial={DENOV} onConfirm={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Xaritani kattalashtirish' }));
    expect(screen.getByRole('dialog', { name: 'Xaritani kattalashtirish' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xaritani yopish' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Xaritani kattalashtirish' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('B103: GPS topilmasa — "aniqlanmadi" (ruxsat emas), qayta urinishda topiladi', async () => {
    const steps: ((ok: PositionCallback, fail: PositionErrorCallback) => void)[] = [
      (_ok, fail) => {
        fail({ code: 3, message: '' } as GeolocationPositionError);
      },
      (_ok, fail) => {
        fail({ code: 2, message: '' } as GeolocationPositionError);
      },
      (ok) => {
        ok({ coords: { latitude: 38.3, longitude: 67.9, accuracy: 20 } } as GeolocationPosition);
      },
    ];
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (ok: PositionCallback, fail: PositionErrorCallback) => {
          steps.shift()?.(ok, fail);
        },
      },
    });
    const g = geocoder(reverseOk('exact', '11-uy'));
    wrap(
      <AddressPicker
        apiKey={undefined}
        geocoder={g}
        initial={DENOV}
        onConfirm={vi.fn()}
        autoLocate
      />,
    );
    expect(await screen.findByText(/Joylashuv aniqlanmadi/)).toBeInTheDocument();
    expect(screen.queryByText(/ruxsat/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Qayta urinish' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(screen.queryByText(/Joylashuv aniqlanmadi/)).toBeNull();
    Reflect.deleteProperty(navigator, 'geolocation');
  });

  it('B103: haqiqiy rad etish — sozlamada ruxsat berish yo‘riqnomasi', async () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (_ok: PositionCallback, fail: PositionErrorCallback) => {
          fail({ code: 1, message: '' } as GeolocationPositionError);
        },
      },
    });
    const g = geocoder(reverseOk('exact', '11-uy'));
    wrap(
      <AddressPicker
        apiKey={undefined}
        geocoder={g}
        initial={DENOV}
        onConfirm={vi.fn()}
        autoLocate
      />,
    );
    expect(await screen.findByText(/Joylashuvga ruxsat yo'q/)).toBeInTheDocument();
    Reflect.deleteProperty(navigator, 'geolocation');
  });

  it('xarita yo‘q bo‘lsa ham manzil aniqlanadi (500 ms dan keyin) va tanlanadi', async () => {
    const g = geocoder(reverseOk('exact', '11-uy'));
    const onConfirm = vi.fn();
    wrap(<AddressPicker apiKey={undefined} geocoder={g} initial={DENOV} onConfirm={onConfirm} />);
    await screen.findByText('Xarita yuklanmadi');
    expect(g.reverse).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(REVERSE_DELAY_MS);
    });
    expect(g.reverse).toHaveBeenCalledOnce();
    expect(screen.getByLabelText('Manzil')).toHaveValue("Denov, Amir Temur ko'chasi, 11-uy");
    fireEvent.click(screen.getByRole('button', { name: 'Shu manzilni tanlash' }));
    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        lat: DENOV.lat,
        lng: DENOV.lng,
        addressText: "Denov, Amir Temur ko'chasi, 11-uy",
        // Xarita yo'q — pin aniq qo'yilmagan: qo'lda rejim.
        precision: 'manual',
        district: 'Denov tumani',
      }),
    );
  });

  it('uy raqami topilmasa — qo‘lda kiritiladi, geo_precision = manual', async () => {
    const g = geocoder(reverseOk('street', null));
    const onConfirm = vi.fn();
    wrap(<AddressPicker apiKey={undefined} geocoder={g} initial={DENOV} onConfirm={onConfirm} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(REVERSE_DELAY_MS);
    });
    const house = screen.getByLabelText('Uy raqami');
    fireEvent.change(house, { target: { value: '11а' } });
    fireEvent.click(screen.getByRole('button', { name: 'Shu manzilni tanlash' }));
    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        addressText: "Denov, Amir Temur ko'chasi, 11A-uy",
        precision: 'manual',
      }),
    );
  });

  it('geokoder limiti tugagan — qo‘lda rejim, matn yozib tanlash mumkin', async () => {
    const g = geocoder({
      available: false,
      address: null,
      precision: null,
      components: [],
      reason: 'limit',
    });
    const onConfirm = vi.fn();
    wrap(<AddressPicker apiKey={undefined} geocoder={g} initial={DENOV} onConfirm={onConfirm} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(REVERSE_DELAY_MS);
    });
    const btn = screen.getByRole('button', { name: 'Shu manzilni tanlash' });
    expect(btn).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Manzil'), { target: { value: 'Denov, bozor yonida' } });
    fireEvent.click(btn);
    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        addressText: 'Denov, bozor yonida',
        precision: 'manual',
        components: [],
      }),
    );
  });

  it('tahrirlash: boshlang‘ich manzil bor — geokoder chaqirilmaydi', async () => {
    const g = geocoder(reverseOk('exact', '11-uy'));
    wrap(
      <AddressPicker
        apiKey={undefined}
        geocoder={g}
        initial={{ ...DENOV, addressText: 'Denov, eski manzil' }}
        onConfirm={vi.fn()}
      />,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(REVERSE_DELAY_MS * 2);
    });
    expect(g.reverse).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Manzil')).toHaveValue('Denov, eski manzil');
  });
});
