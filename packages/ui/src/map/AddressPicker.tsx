import {
  formatHouse,
  GPS_ACCURACY_WARN_M,
  type GeoPrecision,
  type GeoReverseResponse,
  type GeoSuggestItem,
  type GeoSuggestResponse,
} from '@smy/shared';
import { AlertTriangle, MapPin, MapPinned, Maximize2, Search, X } from 'lucide-react';
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Spinner } from '../components/Spinner';
import { cn } from '../lib/cn';
import { locateDevice } from './locate';
import { MapView, type MapViewHandle, type MapViewLabels } from './MapView';

export interface AddressGeocoder {
  reverse: (lat: number, lng: number, signal: AbortSignal) => Promise<GeoReverseResponse>;
  suggest: (
    q: string,
    near: { lat: number; lng: number },
    signal: AbortSignal,
  ) => Promise<GeoSuggestResponse>;
}

export interface AddressPickerResult {
  lat: number;
  lng: number;
  addressText: string;
  components: GeoReverseResponse['components'];
  precision: GeoPrecision;
  region: string | null;
  district: string | null;
}

export interface AddressPickerLabels {
  search: string;
  searchHint: string;
  locate: string;
  gpsLow: (meters: number) => string;
  gpsDenied: string;
  /** B103: ruxsat bor, lekin joy topilmadi (signal kuchsiz). */
  gpsUnavailable?: string;
  gpsRetry?: string;
  locating: string;
  resolving: string;
  exact: string;
  approximate: string;
  houseMissing: string;
  houseLabel: string;
  addressLabel: string;
  manualMode: string;
  confirm: string;
  pickHere: string;
  noResults: string;
  /** B37: xaritani butun ekranga ochish / yopish. */
  expand?: string;
  close?: string;
  map?: Partial<MapViewLabels>;
}

const DEFAULT_LABELS: AddressPickerLabels = {
  search: 'Manzil qidirish',
  searchHint: 'Masalan: Amir Temur 11',
  locate: 'Mening joyim',
  gpsLow: (m) => `GPS aniqligi past (±${String(m)} m), pinni to'g'rilang`,
  gpsDenied:
    "Joylashuvga ruxsat yo'q. Telefon sozlamalarida brauzerga joylashuv ruxsatini bering yoki pinni qo'lda qo'ying.",
  gpsUnavailable:
    "Joylashuv aniqlanmadi (signal kuchsiz). Qayta urining yoki pinni xaritada qo'lda qo'ying.",
  gpsRetry: 'Qayta urinish',
  locating: 'Joylashuv aniqlanmoqda…',
  resolving: 'Manzil aniqlanmoqda…',
  exact: 'Aniq',
  approximate: 'Taxminiy',
  houseMissing: 'Uy raqami topilmadi — qo‘lda kiriting',
  houseLabel: 'Uy raqami',
  addressLabel: 'Manzil',
  manualMode: "Manzilni avtomatik aniqlab bo'lmadi — matnni qo'lda yozing.",
  confirm: 'Shu manzilni tanlash',
  pickHere: 'Pin turgan joy manzilini olish',
  noResults: 'Hech narsa topilmadi',
  expand: 'Xaritani kattalashtirish',
  close: 'Xaritani yopish',
};

/** ~10 m aniqlikdagi kesh kaliti (docs/13 §7 p.2). */
export function reverseKey(lat: number, lng: number): string {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

const EXACT: ReadonlySet<GeoPrecision> = new Set(['exact', 'number']);
const NO_HOUSE: ReadonlySet<GeoPrecision> = new Set(['street', 'other']);
export const REVERSE_DELAY_MS = 500;
const SUGGEST_DELAY_MS = 400;

export interface AddressPickerProps {
  apiKey: string | undefined;
  geocoder: AddressGeocoder;
  /** Boshlang'ich nuqta (tahrirlash) yoki standart markaz. */
  initial: { lat: number; lng: number; addressText?: string };
  /** Boshida GPS so'rash (yangi magazin). */
  autoLocate?: boolean;
  onConfirm: (result: AddressPickerResult) => void;
  /**
   * B106: joriy holat (pin + yozilgan manzil) har o'zgarishda; saqlab bo'lmasa — null.
   * Forma "Tanlash" bosilmagan bo'lsa ham shu bilan saqlaydi (GPS aniqlanmasa — pin joyi).
   */
  onDraft?: (result: AddressPickerResult | null) => void;
  labels?: Partial<AddressPickerLabels>;
  className?: string;
  /** B95: xarita faqat shu hudud ichida (masalan, O'zbekiston). */
  restrictArea?: [[number, number], [number, number]];
}

type Resolve =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ok'; data: GeoReverseResponse }
  | { status: 'manual' };

/**
 * Manzil tanlash: markazda qotgan pin (xarita ostida suriladi), to'xtagach 500 ms dan keyin
 * teskari geokodlash (AbortController + kesh), qidiruv, "Mening joyim", qo'lda rejim (docs/13 §7).
 */
export function AddressPicker({
  apiKey,
  geocoder,
  initial,
  autoLocate = false,
  onConfirm,
  onDraft,
  labels: labelsOverride,
  className,
  restrictArea,
}: AddressPickerProps) {
  const labels = { ...DEFAULT_LABELS, ...labelsOverride };
  const mapRef = useRef<MapViewHandle>(null);
  const [point, setPoint] = useState({ lat: initial.lat, lng: initial.lng });
  const [moving, setMoving] = useState(false);
  const [resolve, setResolve] = useState<Resolve>(
    initial.addressText ? { status: 'idle' } : { status: 'loading' },
  );
  const [addressText, setAddressText] = useState(initial.addressText ?? '');
  const [house, setHouse] = useState('');
  const [mapDown, setMapDown] = useState(false);
  const [full, setFull] = useState(false);
  const [gps, setGps] = useState<
    | { status: 'idle' | 'locating' | 'denied' | 'unavailable' }
    | { status: 'ok'; lat: number; lng: number; accuracy: number }
  >({
    status: 'idle',
  });
  const cache = useRef(new Map<string, GeoReverseResponse>());
  /** "Manzilni olish" tugmasi — joriy nuqta uchun qayta so'rov (kesh va qo'lda rejimni chetlab). */
  const [retry, setRetry] = useState(0);
  const skipFirst = useRef(Boolean(initial.addressText));
  const reverseGeo = useEffectEvent((lat: number, lng: number, signal: AbortSignal) =>
    geocoder.reverse(lat, lng, signal),
  );
  const suggestGeo = useEffectEvent((q: string, signal: AbortSignal) =>
    geocoder.suggest(q, point, signal),
  );

  // ----- teskari geokodlash: to'xtagandan 500 ms keyin
  useEffect(() => {
    if (moving) return;
    const key = reverseKey(point.lat, point.lng);
    if (retry > 0) {
      skipFirst.current = false;
      const prev = cache.current.get(key);
      if (prev && !prev.address) cache.current.delete(key);
    }
    if (skipFirst.current) {
      skipFirst.current = false;
      return;
    }
    const apply = (data: GeoReverseResponse) => {
      if (!data.available || !data.address) {
        setResolve({ status: 'manual' });
        return;
      }
      setResolve({ status: 'ok', data });
      setAddressText(data.address.text);
      setHouse('');
    };
    const cached = cache.current.get(key);
    if (cached) {
      apply(cached);
      return;
    }
    setResolve({ status: 'loading' });
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      reverseGeo(point.lat, point.lng, ctrl.signal).then(
        (data) => {
          if (ctrl.signal.aborted) return;
          if (data.available) cache.current.set(key, data);
          apply(data);
        },
        () => {
          if (!ctrl.signal.aborted) setResolve({ status: 'manual' });
        },
      );
    }, REVERSE_DELAY_MS);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [point.lat, point.lng, moving, retry]);

  // ----- GPS
  const locate = useCallback(() => {
    setGps({ status: 'locating' });
    void locateDevice().then((r) => {
      setGps(r);
      if (r.status !== 'ok') return;
      setPoint({ lat: r.lat, lng: r.lng });
      mapRef.current?.flyTo(r.lat, r.lng, 17);
    });
  }, []);
  const autoLocated = useRef(false);
  useEffect(() => {
    if (autoLocate && !autoLocated.current) {
      autoLocated.current = true;
      locate();
    }
  }, [autoLocate, locate]);

  // ----- qidiruv
  const [query, setQuery] = useState('');
  const [suggest, setSuggest] = useState<
    { status: 'idle' } | { status: 'loading' } | { status: 'done'; items: GeoSuggestItem[] }
  >({ status: 'idle' });
  const searching = query.trim().length >= 3;
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setSuggest({ status: 'loading' });
      suggestGeo(q, ctrl.signal).then(
        (res) => {
          if (!ctrl.signal.aborted) setSuggest({ status: 'done', items: res.items });
        },
        () => {
          if (!ctrl.signal.aborted) setSuggest({ status: 'done', items: [] });
        },
      );
    }, SUGGEST_DELAY_MS);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query]);

  const pickSuggestion = (item: GeoSuggestItem) => {
    setQuery('');
    setSuggest({ status: 'idle' });
    setPoint({ lat: item.lat, lng: item.lng });
    mapRef.current?.flyTo(item.lat, item.lng, 17);
  };

  // ----- natija
  const data = resolve.status === 'ok' ? resolve.data : null;
  const precision = data?.precision ?? null;
  const needsHouse = precision !== null && NO_HOUSE.has(precision);
  const manual = resolve.status === 'manual' || mapDown;
  const finalText = useMemo(() => {
    if (needsHouse && house.trim() && data?.address) {
      const a = data.address;
      return [a.locality ?? a.district, a.street, formatHouse(house)].filter(Boolean).join(', ');
    }
    return addressText.trim();
  }, [needsHouse, house, data, addressText]);

  const editedText = data?.address ? addressText.trim() !== data.address.text : true;
  const finalPrecision: GeoPrecision =
    manual || !precision || (needsHouse && house.trim() !== '') || editedText
      ? 'manual'
      : precision;
  const busy = moving || resolve.status === 'loading';
  const canConfirm = !busy && finalText.length >= 3;

  const draft = useMemo<AddressPickerResult | null>(
    () =>
      canConfirm
        ? {
            lat: Number(point.lat.toFixed(6)),
            lng: Number(point.lng.toFixed(6)),
            addressText: finalText,
            components: data?.components ?? [],
            precision: finalPrecision,
            region: data?.address?.region ?? null,
            district: data?.address?.district ?? null,
          }
        : null,
    [canConfirm, point.lat, point.lng, finalText, data, finalPrecision],
  );
  const emitDraft = useEffectEvent((d: AddressPickerResult | null) => {
    onDraft?.(d);
  });
  useEffect(() => {
    emitDraft(draft);
  }, [draft]);

  const confirm = () => {
    if (draft) onConfirm(draft);
  };

  // B37: Esc — butun ekrandan chiqish.
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Sheet (Radix) ham Esc da yopilmasin — faqat xarita kichrayadi.
      e.stopPropagation();
      setFull(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
    };
  }, [full]);

  const me = gps.status === 'ok' ? { lat: gps.lat, lng: gps.lng, accuracy: gps.accuracy } : null;

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {/* Qidiruv */}
      {manual && resolve.status === 'manual' && !mapDown ? null : (
        <div className="relative">
          <Input
            type="search"
            aria-label={labels.search}
            placeholder={labels.searchHint}
            iconLeft={<Search aria-hidden />}
            value={query}
            enterKeyHint="search"
            autoComplete="off"
            onChange={(e) => {
              setQuery(e.target.value);
            }}
          />
          {!searching || suggest.status === 'idle' ? null : (
            <div
              role="listbox"
              aria-label={labels.search}
              className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-md border border-border bg-bg-elevated shadow-lg"
            >
              {suggest.status === 'loading' ? (
                <div className="flex items-center justify-center p-4">
                  <Spinner size={20} />
                </div>
              ) : suggest.items.length === 0 ? (
                <p className="p-4 text-sm text-2">{labels.noResults}</p>
              ) : (
                suggest.items.map((it) => (
                  <button
                    key={`${String(it.lat)},${String(it.lng)},${it.title}`}
                    type="button"
                    role="option"
                    aria-selected={false}
                    className="flex min-h-11 w-full flex-col items-start gap-0.5 px-4 py-2 text-left hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none"
                    onClick={() => {
                      pickSuggestion(it);
                    }}
                  >
                    <span className="font-medium">{it.title}</span>
                    <span className="text-xs text-2">{it.subtitle}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Xarita + markaz pini. B37: kattalashtirilsa — butun ekran (shu element, xarita qayta yaratilmaydi). */}
      <div
        className={cn('relative', full && 'fixed inset-0 z-50 bg-bg')}
        {...(full ? { role: 'dialog', 'aria-modal': true, 'aria-label': labels.expand } : {})}
      >
        <MapView
          apiKey={apiKey}
          center={point}
          zoom={initial.addressText ? 17 : 16}
          mapRef={mapRef}
          {...(restrictArea ? { restrictArea } : {})}
          me={me}
          onLocate={locate}
          labels={{ locate: labels.locate, ...labels.map }}
          className={full ? 'h-dvh rounded-none border-0' : 'h-72 sm:h-80'}
          onUnavailable={() => {
            setMapDown(true);
          }}
          onMove={({ lat, lng, moving: m }) => {
            setMoving(m);
            if (!m) setPoint({ lat, lng });
          }}
        >
          {mapDown ? null : (
            <div
              className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
              aria-hidden
            >
              <div className="relative -translate-y-1/2">
                <MapPin
                  className={cn(
                    'size-11 fill-primary text-on-primary drop-shadow-lg transition-transform duration-(--dur) ease-(--ease-out)',
                    moving && '-translate-y-3 scale-110',
                  )}
                />
                <span
                  className={cn(
                    'absolute left-1/2 top-full h-1.5 w-4 -translate-x-1/2 rounded-full bg-fg/30 transition-all duration-(--dur)',
                    moving && 'w-6 opacity-50',
                  )}
                />
              </div>
            </div>
          )}
        </MapView>
        {mapDown ? null : full ? (
          <>
            {/* B37: chap yuqorida kichik dumaloq rangli X — orqaga (bosish maydoni ≥ 44px). */}
            <button
              type="button"
              aria-label={labels.close}
              className="absolute top-[calc(var(--safe-top)+12px)] left-3 z-30 grid size-9 cursor-pointer place-items-center rounded-full bg-grad-primary text-on-primary shadow-lg ring-2 ring-surface after:absolute after:-inset-1.5 after:content-[''] focus-visible:shadow-ring focus-visible:outline-none active:scale-95 [&_svg]:size-4.5"
              onClick={() => {
                setFull(false);
              }}
            >
              <X aria-hidden strokeWidth={2.5} />
            </button>
            <div className="absolute inset-x-4 bottom-[calc(var(--safe-bottom)+16px)] z-30">
              <Button
                fullWidth
                size="lg"
                className="shadow-lg"
                iconLeft={<MapPinned aria-hidden />}
                disabled={moving || resolve.status === 'loading'}
                onClick={() => {
                  setRetry((n) => n + 1);
                  setFull(false);
                }}
              >
                {labels.pickHere}
              </Button>
            </div>
          </>
        ) : (
          <button
            type="button"
            aria-label={labels.expand}
            title={labels.expand}
            className="absolute top-3 left-3 z-20 grid size-11 cursor-pointer place-items-center rounded-full bg-surface text-1 shadow-md focus-visible:shadow-ring focus-visible:outline-none active:scale-95 [&_svg]:size-5"
            onClick={() => {
              setFull(true);
            }}
          >
            <Maximize2 aria-hidden />
          </button>
        )}
      </div>

      {mapDown ? null : (
        <Button
          variant="secondary"
          fullWidth
          iconLeft={<MapPinned aria-hidden />}
          disabled={moving || resolve.status === 'loading'}
          onClick={() => {
            setRetry((n) => n + 1);
          }}
        >
          {labels.pickHere}
        </Button>
      )}

      {/* GPS holati */}
      {gps.status === 'locating' ? (
        <p role="status" className="flex items-center gap-2 text-sm text-2">
          <Spinner size={16} /> {labels.locating}
        </p>
      ) : null}
      {gps.status === 'denied' || gps.status === 'unavailable' ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg bg-warning-soft p-3 text-sm text-warning"
        >
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
          <p className="min-w-0 flex-1">
            {gps.status === 'denied'
              ? labels.gpsDenied
              : (labels.gpsUnavailable ?? DEFAULT_LABELS.gpsUnavailable)}
          </p>
          <Button size="sm" variant="secondary" onClick={locate}>
            {labels.gpsRetry ?? DEFAULT_LABELS.gpsRetry}
          </Button>
        </div>
      ) : null}
      {gps.status === 'ok' && gps.accuracy > GPS_ACCURACY_WARN_M ? (
        <p role="alert" className="flex items-center gap-2 text-sm text-warning">
          <AlertTriangle aria-hidden className="size-4 shrink-0" />
          {labels.gpsLow(gps.accuracy)}
        </p>
      ) : null}

      {/* Manzil kartasi */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
        {busy ? (
          <p role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-2">
            <Spinner size={16} /> {labels.resolving}
          </p>
        ) : null}
        {manual ? (
          <p role="status" className="text-sm text-warning">
            {labels.manualMode}
          </p>
        ) : null}
        {precision && !busy ? (
          <span
            className={cn(
              'inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
              EXACT.has(precision)
                ? 'bg-success-soft text-success'
                : 'bg-warning-soft text-warning',
            )}
          >
            {EXACT.has(precision) ? labels.exact : labels.approximate}
          </span>
        ) : null}
        <Input
          label={labels.addressLabel}
          value={addressText}
          onChange={(e) => {
            setAddressText(e.target.value);
          }}
          maxLength={255}
        />
        {needsHouse && !busy ? (
          <Input
            label={labels.houseLabel}
            hint={labels.houseMissing}
            value={house}
            inputMode="text"
            maxLength={20}
            onChange={(e) => {
              setHouse(e.target.value);
            }}
          />
        ) : null}
        <Button fullWidth size="lg" disabled={!canConfirm} onClick={confirm}>
          {labels.confirm}
        </Button>
      </div>
    </div>
  );
}
