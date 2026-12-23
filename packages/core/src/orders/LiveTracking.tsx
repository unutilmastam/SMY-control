import { useSession } from '../auth/context';
import { isApiError } from '../api/errors';
import { errorMessage } from '../api/messages';
import {
  formatUzPhone,
  orderTrackingSchema,
  TRACKING_STAGES,
  type OrderTracking,
} from '@smy/shared';
import {
  Button,
  Card,
  ErrorState,
  MapView,
  Skeleton,
  buttonClass,
  cn,
  type MapLine,
  type MapMarkerData,
  type MapVehicle,
  type MapViewHandle,
} from '@smy/ui';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { Maximize2, Phone, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

/** Yo'ldagi buyurtma kuzatuvi: har 10 s (docs/11 §7). Yo'lda bo'lmasa server 404 beradi. */
const trackingQuery = (session: ReturnType<typeof useSession>, id: string) =>
  queryOptions({
    queryKey: ['orders', 'tracking', id],
    queryFn: ({ signal }) =>
      session.request(`/orders/${encodeURIComponent(id)}/tracking`, orderTrackingSchema, {
        signal,
      }),
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
    retry: (n, e) => !isApiError(e, 'NOT_FOUND') && n < 2,
  });

/**
 * Buyurtma (ON_THE_WAY): "Kuryer qayerda" — xarita, masofa, taxminiy vaqt, bosqich.
 * Agent (B15) va ombor (B51). `mapsKey` — ilovaning Yandex kaliti.
 */
export function LiveTracking({ orderId, mapsKey }: { orderId: string; mapsKey?: string }) {
  const { t } = useTranslation();
  const session = useSession();
  const q = useQuery(trackingQuery(session, orderId));

  if (q.isPending) {
    return <Skeleton className="h-72 w-full" aria-busy="true" />;
  }
  if (q.isError) {
    // Kuzatuv yopilgan (yetkazildi) — karta ko'rsatilmaydi.
    if (isApiError(q.error, 'NOT_FOUND')) return null;
    return (
      <ErrorState
        title={t('liveTrack.loadError')}
        description={errorMessage(t, q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
      />
    );
  }
  return <TrackingCard data={q.data} mapsKey={mapsKey} />;
}

function minutes(sec: number): number {
  return Math.max(1, Math.round(sec / 60));
}

function agoMin(iso: string): number {
  return Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60_000));
}

function TrackingCard({ data, mapsKey }: { data: OrderTracking; mapsKey: string | undefined }) {
  const { t } = useTranslation();
  const [full, setFull] = useState(false);
  const stageIndex = TRACKING_STAGES.indexOf(data.stage);

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFull(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [full]);

  const facts = (
    <div className="grid grid-cols-2 gap-2 text-sm">
      <div className="rounded-md bg-surface-2 p-2">
        <p className="text-xs text-2">{t('liveTrack.distance')}</p>
        <p className="font-semibold tabular-nums">
          {data.distanceM === null
            ? '—'
            : data.distanceM < 1000
              ? `${String(data.distanceM)} m`
              : `${(data.distanceM / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} km`}
        </p>
      </div>
      <div className="rounded-md bg-surface-2 p-2">
        <p className="text-xs text-2">{t('liveTrack.eta')}</p>
        <p className="font-semibold tabular-nums">
          {data.etaSec === null
            ? '—'
            : data.etaSec === 0
              ? t('liveTrack.stage.ARRIVED')
              : t('liveTrack.etaValue', { min: minutes(data.etaSec) })}
        </p>
      </div>
    </div>
  );

  return (
    <Card className="flex flex-col gap-3" aria-live="polite">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-heading text-md font-bold">{t('liveTrack.title')}</h2>
        <Button
          size="sm"
          variant="ghost"
          iconLeft={<Maximize2 aria-hidden className="size-4" />}
          onClick={() => {
            setFull(true);
          }}
        >
          {t('liveTrack.fullscreen')}
        </Button>
      </div>

      {/* Bosqichlar: Yo'lda → Yaqinlashmoqda → Yetib keldi */}
      <ol className="grid grid-cols-3 gap-1 text-xs font-semibold">
        {TRACKING_STAGES.map((s, i) => (
          <li
            key={s}
            aria-current={i === stageIndex ? 'step' : undefined}
            className={cn(
              'rounded-full px-2 py-1.5 text-center',
              i < stageIndex && 'bg-success-soft text-success',
              i === stageIndex && 'bg-primary text-on-primary',
              i > stageIndex && 'bg-surface-2 text-3',
            )}
          >
            {t(`liveTrack.stage.${s}`)}
          </li>
        ))}
      </ol>

      <TrackingMap data={data} mapsKey={mapsKey} className="h-56" />
      {facts}
      {data.before > 0 ? (
        <p className="text-sm text-2">{t('liveTrack.before', { count: data.before })}</p>
      ) : null}
      {data.courier === null ? (
        <p className="text-sm text-warning">{t('liveTrack.noPosition')}</p>
      ) : data.courier.stale ? (
        <p className="text-sm text-warning">
          {t('liveTrack.stale', {
            ago: t('tracking.ago.min', { count: agoMin(data.courier.updatedAt) }),
          })}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="min-w-0">
          {t('liveTrack.courier')}: <span className="font-semibold">{data.courierName}</span>
          {data.vehicle ? <span className="text-2"> · {data.vehicle}</span> : null}
        </span>
        {data.courierPhone ? (
          <a href={`tel:${data.courierPhone}`} className={buttonClass('secondary', 'sm')}>
            <Phone aria-hidden className="size-4" />
            {formatUzPhone(data.courierPhone)}
          </a>
        ) : null}
      </div>

      {full
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('liveTrack.title')}
              className="fixed inset-0 z-50 flex flex-col bg-bg pt-[var(--safe-top)] pb-[var(--safe-bottom)]"
            >
              <div className="flex items-center justify-between gap-2 px-4 py-2">
                <p className="font-heading font-bold">
                  {t('liveTrack.title')} · {t(`liveTrack.stage.${data.stage}`)}
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  autoFocus
                  iconLeft={<X aria-hidden className="size-4" />}
                  onClick={() => {
                    setFull(false);
                  }}
                >
                  {t('liveTrack.close')}
                </Button>
              </div>
              <TrackingMap data={data} mapsKey={mapsKey} className="min-h-0 flex-1 rounded-none" />
              <div className="p-4">{facts}</div>
            </div>,
            document.body,
          )
        : null}
    </Card>
  );
}

function TrackingMap({
  data,
  mapsKey,
  className,
}: {
  data: OrderTracking;
  mapsKey: string | undefined;
  className?: string;
}) {
  const { t } = useTranslation();
  const mapRef = useRef<MapViewHandle>(null);
  const c = data.courier;
  const vehicles = useMemo<MapVehicle[]>(
    () =>
      c
        ? [
            {
              id: 'courier',
              lat: c.lat,
              lng: c.lng,
              course: c.course,
              tone: c.stale ? 'lost' : 'delivering',
              label: `${t('liveTrack.courier')}: ${data.courierName}`,
            },
          ]
        : [],
    [c, data.courierName, t],
  );
  const markers = useMemo<MapMarkerData[]>(
    () => [
      {
        id: 'dest',
        lat: data.destination.lat,
        lng: data.destination.lng,
        label: t('liveTrack.destination'),
      },
    ],
    [data.destination, t],
  );
  const lines = useMemo<MapLine[]>(
    () =>
      c
        ? [
            {
              id: 'route',
              points: [
                [c.lat, c.lng],
                [data.destination.lat, data.destination.lng],
              ],
              tone: 'primary',
              width: 3,
              dashed: true,
            },
          ]
        : [],
    [c, data.destination],
  );
  // Birinchi ma'lumotda ikkala nuqtani sig'dirish.
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current) return;
    const id = window.setTimeout(() => {
      fitted.current = true;
      mapRef.current?.fitPoints(c ? [c, data.destination] : [data.destination]);
    }, 300);
    return () => {
      window.clearTimeout(id);
    };
  }, [c, data.destination]);

  return (
    <MapView
      apiKey={mapsKey}
      center={c ? { lat: c.lat, lng: c.lng } : data.destination}
      zoom={14}
      vehicles={vehicles}
      markers={markers}
      lines={lines}
      mapRef={mapRef}
      labels={{
        unavailableTitle: t('shops.map.unavailableTitle'),
        noKeyText: t('shops.map.noKeyText'),
        failedText: t('shops.map.failedText'),
        retry: t('common.retry'),
      }}
      className={className}
    />
  );
}
