/* eslint-disable @typescript-eslint/no-unsafe-class-instance-assignment --
   ymaps3 klasslari skript orqali ish vaqtida yuklanadi (`typeof ymaps3`), tur paketi bilan bir xil. */
import type { YMap, YMapFeature, YMapMarker } from '@yandex/ymaps3-types';
import { LocateFixed, MapPinOff, Minus, Navigation2, Plus } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../components/Button';
import { Skeleton } from '../components/States';
import { Icon } from '../icons';
import { cn } from '../lib/cn';
import type { ResolvedTheme } from '../theme/theme';
import { boundsOf, clusterPoints, paddedBounds, type GeoPoint } from './clusters';
import { loadYmaps, type Ymaps } from './loadYmaps';
import { hybridCustomization, mapCustomization } from './mapStyle';

export type MarkerTone = 'primary' | 'muted' | 'danger' | 'success' | 'warning' | 'info';

export interface MapMarkerData extends GeoPoint {
  /** Ekran o'quvchi va tanlanganda ko'rinadigan nom. */
  label: string;
  /** B68: belgi ustida doim ko'rinib turadigan qisqa yozuv (masalan, magazin egasining ismi). */
  caption?: string;
  tone?: MarkerTone;
  /** 1–3: marker o'lchami (masalan, aylanma bo'yicha). */
  size?: 1 | 2 | 3;
  /** Uzuk (punktir) — masalan, "uxlab yotgan" magazin. */
  ring?: boolean;
  /** Belgi: magazin (standart), zavod yoki buyurtma. */
  icon?: 'shop' | 'factory' | 'order';
}

/** Issiqlik qatlami nuqtasi: og'irlik 0–1. */
export interface MapHeatPoint {
  id: string;
  lat: number;
  lng: number;
  weight: number;
}

/** Klaster rangi — ichidagi eng "yomon" holat. */
const TONE_RANK: Record<MarkerTone, number> = {
  muted: 0,
  success: 1,
  primary: 2,
  info: 3,
  warning: 4,
  danger: 5,
};
function worstTone(tones: readonly (MarkerTone | undefined)[]): MarkerTone {
  let best: MarkerTone = 'primary';
  let rank = -1;
  for (const t of tones) {
    const v = t ?? 'primary';
    if (TONE_RANK[v] > rank) {
      rank = TONE_RANK[v];
      best = v;
    }
  }
  return best;
}

/** Harakatlanuvchi obyekt (kuryer): yo'nalish strelkasi, rang — holat (docs/11 §4). */
export type VehicleTone = 'delivering' | 'free' | 'stopped' | 'lost' | 'overspeed';

export interface MapVehicle extends GeoPoint {
  label: string;
  /** Qisqa yozuv (ism) — marker ostida. */
  name?: string;
  /** 0–359° (shimoldan soat yo'nalishida); null — nuqta. */
  course?: number | null;
  tone: VehicleTone;
}

/** Chiziq (iz yoki marshrut): `[lat, lng]` nuqtalar. */
export interface MapLine {
  id: string;
  points: readonly (readonly [number, number])[];
  tone?: 'primary' | 'success' | 'info' | 'muted';
  width?: number;
  dashed?: boolean;
  /**
   * B60: ikki nuqta orasidagi chiziq yo'l bo'ylab (Yandex marshruti). Marshrut olinmasa —
   * to'g'ri emas, yumshoq egri chiziq.
   */
  road?: boolean;
}

export interface MapViewHandle {
  flyTo: (lat: number, lng: number, zoom?: number) => void;
  /** Nuqtalarni sig'dirish (bitta bo'lsa — markazga). */
  fitPoints: (points: readonly { lat: number; lng: number }[]) => void;
}

export interface MapMoveState {
  lat: number;
  lng: number;
  zoom: number;
  /** Xarita hozir harakatlanyaptimi (sudrash/animatsiya). */
  moving: boolean;
}

export interface MapViewLabels {
  zoomIn: string;
  zoomOut: string;
  locate: string;
  unavailableTitle: string;
  noKeyText: string;
  failedText: string;
  retry: string;
  cluster: (n: number) => string;
  me: string;
  layers: string;
  scheme: string;
  satellite: string;
  hybrid: string;
}

const DEFAULT_LABELS: MapViewLabels = {
  zoomIn: 'Yaqinlashtirish',
  zoomOut: 'Uzoqlashtirish',
  locate: 'Mening joyim',
  unavailableTitle: 'Xarita yuklanmadi',
  noKeyText: "Xarita kaliti sozlanmagan. Manzil va ro'yxat ishlayveradi.",
  failedText: "Internet yoki xarita xizmati bilan muammo. Qayta urinib ko'ring.",
  retry: 'Qayta urinish',
  cluster: (n) => `${String(n)} ta magazin`,
  me: 'Siz shu yerdasiz',
  layers: 'Xarita turi',
  scheme: 'Sxema',
  satellite: 'Sputnik',
  hybrid: 'Gibrid',
};

type LayerEntity = Parameters<YMap['addChild']>[0];
type SatelliteCtor = new (props: Record<string, never>) => LayerEntity;

/** Sputnik qatlami API'ning yangi versiyalarida bor; tur paketida eksport qilinmagan. */
function satelliteLayerOf(y: Ymaps): SatelliteCtor | null {
  const c = (y as unknown as { YMapDefaultSatelliteLayer?: SatelliteCtor })
    .YMapDefaultSatelliteLayer;
  return typeof c === 'function' ? c : null;
}

export type MapMode = 'scheme' | 'satellite' | 'hybrid';

/** B24 (docs/16 R13): xarita temasi ilova temasiga bog'lanmaydi — har doim yorug'. */
const MAP_THEME: ResolvedTheme = 'light';
const MODE_KEY = 'barff.mapMode';
const MODES: readonly MapMode[] = ['scheme', 'hybrid', 'satellite'];

function savedMode(): MapMode {
  try {
    const v = localStorage.getItem(MODE_KEY);
    return v === 'satellite' || v === 'hybrid' ? v : 'scheme';
  } catch {
    return 'scheme';
  }
}

type LngLat = [number, number];

/** B60: marshrutlar keshi (~100 m aniqlikda): har GPS yangilanishida Yandex'ga so'rov ketmasin. */
const routeCache = new Map<string, LngLat[] | 'fail'>();
const routeKey = (p: readonly LngLat[]) =>
  p.map(([a, b]) => `${a.toFixed(3)},${b.toFixed(3)}`).join('|');

/** Yo'l bo'ylab marshrut (avtomobil). Kalitda marshrut ruxsati bo'lmasa yoki xato — null. */
async function roadRoute(y: Ymaps, pair: readonly LngLat[]): Promise<LngLat[] | null> {
  const key = routeKey(pair);
  const hit = routeCache.get(key);
  if (hit) return hit === 'fail' ? null : hit;
  try {
    const timeout = new Promise<null>((resolve) => {
      setTimeout(() => {
        resolve(null);
      }, 8000);
    });
    const res = await Promise.race([y.route({ points: [...pair], type: 'driving' }), timeout]);
    const coords = res?.[0]?.toRoute().geometry.coordinates;
    if (!coords || coords.length < 2) throw new Error('route');
    const road = coords.map(([a, b]): LngLat => [a, b]);
    routeCache.set(key, road);
    return road;
  } catch {
    routeCache.set(key, 'fail');
    return null;
  }
}

/** To'g'ri chiziq o'rniga yumshoq yoy (kvadratik Bezye), 24 nuqta. */
export function curveBetween(pair: readonly LngLat[]): LngLat[] {
  const [a, b] = pair as [LngLat, LngLat];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  // Yoy balandligi — masofaning ~18 %i, chiziqqa perpendikulyar.
  const c: LngLat = [(a[0] + b[0]) / 2 - dy * 0.18, (a[1] + b[1]) / 2 + dx * 0.18];
  const out: LngLat[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const u = 1 - t;
    out.push([
      u * u * a[0] + 2 * u * t * c[0] + t * t * b[0],
      u * u * a[1] + 2 * u * t * c[1] + t * t * b[1],
    ]);
  }
  return out;
}

export interface MapViewProps {
  apiKey: string | undefined;
  center: { lat: number; lng: number };
  zoom?: number;
  markers?: readonly MapMarkerData[];
  selectedId?: string | null;
  onMarkerClick?: (id: string) => void;
  /** Klasterlash (ko'p magazin). */
  cluster?: boolean;
  /** Ilk yuklanishda barcha markerlarni sig'dirish. */
  fitMarkers?: boolean;
  /**
   * B56: shu nuqtalar (masalan, men va manzil) doim to'liq ko'rinsin — nuqtalar o'zgarsa
   * qayta sig'diriladi. `margin` — [tepa, o'ng, past, chap] px (marker va tugmalar uchun joy).
   */
  fit?: {
    points: readonly { lat: number; lng: number }[];
    margin?: readonly [number, number, number, number];
  };
  me?: { lat: number; lng: number; accuracy?: number } | null;
  /** "Mening joyim" tugmasi bosilganda (berilmasa tugma yo'q). */
  onLocate?: () => void;
  onMove?: (state: MapMoveState) => void;
  /** Mini-xarita: sudrash, zoom va boshqaruvlar o'chiq. */
  interactive?: boolean;
  /** B68: xarita markazida belgi (statik mini-xarita: markaz — magazin joyi). */
  centerPin?: boolean;
  mapRef?: Ref<MapViewHandle>;
  labels?: Partial<MapViewLabels>;
  className?: string;
  /** Xarita ustidagi qatlam (AddressPicker pini). */
  children?: ReactNode;
  /** Xarita yuklanmasa (kalit yo'q, offline) — chaqiriladi. */
  onUnavailable?: () => void;
  /** Kuryerlar (B15): joy o'zgarsa marker silliq suriladi. */
  vehicles?: readonly MapVehicle[];
  selectedVehicleId?: string | null;
  onVehicleClick?: (id: string) => void;
  lines?: readonly MapLine[];
  /** Issiqlik qatlami (sotuv zichligi). */
  heat?: readonly MapHeatPoint[];
  /** B95: xaritani shu to'rtburchak ichida ushlash: [[g'arb, janub], [sharq, shimol]]. */
  restrictArea?: [[number, number], [number, number]];
}

type LoadState =
  { status: 'loading' } | { status: 'ready'; y: Ymaps } | { status: 'error'; noKey: boolean };

const glassButton =
  'flex size-11 items-center justify-center rounded-full border border-border bg-bg-elevated text-1 shadow-md transition-colors duration-(--dur) hover:bg-bg-elevated focus-visible:shadow-ring focus-visible:outline-none [&_svg]:size-5';

/** Magazin markeri: soyali pin, tanlanganda kattalashadi (docs/13 §7). */
const TONE_BG: Record<MarkerTone, string> = {
  primary: 'bg-primary text-on-primary',
  muted: 'bg-surface-3 text-2',
  danger: 'bg-danger text-on-primary',
  success: 'bg-success text-on-primary',
  warning: 'bg-warning text-on-primary',
  info: 'bg-info text-on-primary',
};

const PIN_SIZE = {
  1: 'size-8 [&_svg]:size-4',
  2: 'size-10 [&_svg]:size-5',
  3: 'size-12 [&_svg]:size-6',
};

/** Belgi ustidagi yozuv: pin balandligi + oraliq qadar yuqorida (tanlanganda pin kattalashadi). */
const CAPTION_LIFT = {
  1: '-translate-y-[calc(100%+2.5rem)]',
  2: '-translate-y-[calc(100%+3rem)]',
  3: '-translate-y-[calc(100%+3.5rem)]',
};
const CAPTION_LIFT_SELECTED = {
  1: '-translate-y-[calc(100%+3rem)]',
  2: '-translate-y-[calc(100%+3.75rem)]',
  3: '-translate-y-[calc(100%+4.25rem)]',
};

function ShopPin({
  caption,
  ...rest
}: {
  tone?: MarkerTone | undefined;
  selected: boolean;
  size?: 1 | 2 | 3 | undefined;
  ring?: boolean | undefined;
  icon?: MapMarkerData['icon'];
  caption?: string | undefined;
}) {
  if (!caption) return <PinShape {...rest} />;
  const size = rest.size ?? 2;
  return (
    <span className="relative inline-block">
      <PinShape {...rest} />
      <span
        className={cn(
          'pointer-events-none absolute top-0 left-0 max-w-36 -translate-x-1/2 truncate rounded-full border border-border bg-bg-elevated px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-fg shadow-md transition-transform duration-(--dur)',
          rest.selected ? CAPTION_LIFT_SELECTED[size] : CAPTION_LIFT[size],
        )}
      >
        {caption}
      </span>
    </span>
  );
}

function PinShape({
  tone = 'primary',
  selected,
  size = 2,
  ring = false,
  icon = 'shop',
}: {
  tone?: MarkerTone | undefined;
  selected: boolean;
  size?: 1 | 2 | 3 | undefined;
  ring?: boolean | undefined;
  icon?: MapMarkerData['icon'];
}) {
  return (
    <span
      className={cn(
        'flex -translate-x-1/2 -translate-y-full items-center justify-center rounded-full rounded-br-none border-2 border-surface shadow-lg transition-transform duration-(--dur) ease-(--ease-out)',
        '-rotate-45 [&>*]:rotate-45',
        PIN_SIZE[size],
        TONE_BG[tone],
        ring && 'outline-2 outline-offset-2 outline-fg-3 outline-dashed',
        selected && 'scale-125 ring-4 ring-primary-ring',
      )}
    >
      {icon === 'factory' ? (
        <Icon.Factory aria-hidden />
      ) : icon === 'order' ? (
        <Icon.OrderNew aria-hidden />
      ) : (
        <Icon.DealerShop aria-hidden />
      )}
    </span>
  );
}

function ClusterBubble({ count, tone = 'primary' }: { count: number; tone?: MarkerTone }) {
  return (
    <span
      className={cn(
        'flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-primary-ring text-sm font-bold shadow-lg',
        TONE_BG[tone],
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

function HeatBlob({ weight }: { weight: number }) {
  const w = Math.max(0.15, Math.min(1, weight));
  const px = Math.round(40 + w * 80);
  return (
    <span
      aria-hidden
      className="pointer-events-none block -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,var(--danger)_0%,transparent_70%)]"
      style={{ width: px, height: px, opacity: 0.25 + w * 0.45 }}
    />
  );
}

function MeDot() {
  return (
    <span className="relative flex size-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center">
      <span className="absolute inset-0 rounded-full bg-info/30 motion-safe:animate-pulse-dot" />
      <span className="size-3.5 rounded-full border-2 border-surface bg-info shadow-md" />
    </span>
  );
}

const VEHICLE_TONE: Record<VehicleTone, string> = {
  delivering: 'bg-success',
  free: 'bg-info',
  stopped: 'bg-fg-3',
  lost: 'bg-danger',
  overspeed: 'bg-warning',
};

/** Kuryer markeri: yo'nalish strelkasi (aylanadi) + ism. */
function VehiclePin({
  tone,
  course,
  name,
  selected,
}: {
  tone: VehicleTone;
  course: number | null | undefined;
  name: string | undefined;
  selected: boolean;
}) {
  return (
    <span className="flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5">
      <span
        className={cn(
          'flex size-9 items-center justify-center rounded-full border-2 border-surface text-on-primary shadow-lg transition-transform duration-(--dur) [&_svg]:size-5',
          VEHICLE_TONE[tone],
          selected && 'scale-125 ring-4 ring-primary-ring',
          tone === 'lost' && 'motion-safe:animate-pulse-dot',
        )}
      >
        {course === null || course === undefined ? (
          <span className="size-2.5 rounded-full bg-on-primary" />
        ) : (
          <Navigation2
            aria-hidden
            className="transition-transform duration-500"
            style={{ transform: `rotate(${String(course)}deg)` }}
          />
        )}
      </span>
      {name ? (
        <span className="max-w-28 truncate rounded-full bg-bg-elevated/90 px-2 text-xs font-semibold text-1 shadow-sm">
          {name}
        </span>
      ) : null}
    </span>
  );
}

interface VehicleSlot {
  marker: YMapMarker;
  el: HTMLElement;
  lat: number;
  lng: number;
  raf: number;
}

const LINE_COLOR: Record<NonNullable<MapLine['tone']>, string> = {
  primary: '--primary',
  success: '--success',
  info: '--info',
  muted: '--text-3',
};

function reducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

interface WantedMarker {
  id: string;
  lat: number;
  lng: number;
  node: ReactNode;
  label: string;
  zIndex: number;
  onClick?: () => void;
}

interface MarkerSlot {
  marker: YMapMarker;
  el: HTMLElement;
}

/**
 * Yandex xaritasi (JS API v3, imperativ): o'z stil (yorug'/qorong'i), shisha boshqaruvlar,
 * HTML markerlar (React portal), grid-klasterlash. Kalit yo'q yoki yuklanmasa — xato holati,
 * ilova ishlayveradi (docs/13 §7.1).
 */
export function MapView({
  apiKey,
  center,
  zoom = 14,
  markers = [],
  selectedId = null,
  onMarkerClick,
  cluster = false,
  fitMarkers = false,
  fit,
  me = null,
  onLocate,
  onMove,
  interactive = true,
  centerPin = false,
  mapRef,
  labels: labelsOverride,
  className,
  children,
  onUnavailable,
  vehicles,
  selectedVehicleId = null,
  onVehicleClick,
  lines,
  heat,
  restrictArea,
}: MapViewProps) {
  const labels = { ...DEFAULT_LABELS, ...labelsOverride };
  const containerRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<YMap | null>(null);
  const slots = useRef(new Map<string, MarkerSlot>());
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [currentZoom, setCurrentZoom] = useState(zoom);
  const [portals, setPortals] = useState<{ id: string; el: HTMLElement; node: ReactNode }[]>([]);
  const vehicleSlots = useRef(new Map<string, VehicleSlot>());
  const features = useRef<YMapFeature[]>([]);
  const [vehiclePortals, setVehiclePortals] = useState<
    { id: string; el: HTMLElement; node: ReactNode }[]
  >([]);
  const emitVehicleClick = useEffectEvent((id: string) => {
    onVehicleClick?.(id);
  });
  const emitMove = useEffectEvent((s: MapMoveState) => {
    onMove?.(s);
  });
  const emitUnavailable = useEffectEvent(() => {
    onUnavailable?.();
  });
  const [initial] = useState(() => ({ center, zoom, restrictArea }));
  const [mode, setModeState] = useState<MapMode>(savedMode);
  const [mapEpoch, setMapEpoch] = useState(0);
  const setMode = (m: MapMode) => {
    setModeState(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      /* xususiy rejim — eslab qolinmaydi */
    }
  };

  // 1) Skript
  useEffect(() => {
    let alive = true;
    loadYmaps({ apiKey }).then(
      (y) => {
        if (alive) setState({ status: 'ready', y });
      },
      () => {
        if (!alive) return;
        setState({ status: 'error', noKey: !apiKey });
        emitUnavailable();
      },
    );
    return () => {
      alive = false;
    };
  }, [apiKey, attempt]);

  // 2) Xarita
  const y = state.status === 'ready' ? state.y : null;
  useEffect(() => {
    const el = containerRef.current;
    if (!y || !el) return;
    const start = initial;
    const map = new y.YMap(
      el,
      {
        location: { center: [start.center.lng, start.center.lat], zoom: start.zoom },
        behaviors: interactive ? ['drag', 'pinchZoom', 'scrollZoom', 'dblClick'] : [],
        // B95: SMY Control "faqat O'zbekiston" — xarita mamlakat chegarasidan chiqmaydi.
        ...(start.restrictArea ? { restrictMapArea: start.restrictArea } : {}),
        theme: MAP_THEME,
        copyrightsPosition: 'bottom left',
      },
      [new y.YMapDefaultFeaturesLayer({})],
    );
    let lastZoom = Math.round(start.zoom);
    map.addChild(
      new y.YMapListener({
        layer: 'any',
        onUpdate: ({ location, mapInAction }) => {
          const [lng, lat] = location.center;
          emitMove({ lat, lng, zoom: location.zoom, moving: mapInAction });
          const z = Math.round(location.zoom);
          if (z !== lastZoom) {
            lastZoom = z;
            setCurrentZoom(location.zoom);
          }
        },
      }),
    );
    mapInstance.current = map;
    setMapEpoch((n) => n + 1);
    const current = slots.current;
    const vehicleCurrent = vehicleSlots.current;
    return () => {
      current.clear();
      for (const v of vehicleCurrent.values()) cancelAnimationFrame(v.raf);
      vehicleCurrent.clear();
      features.current = [];
      setPortals([]);
      setVehiclePortals([]);
      mapInstance.current = null;
      map.destroy();
    };
  }, [y, interactive, initial]);

  // Asosiy qatlamlar: sxema / sputnik / gibrid (sputnik + yo'l va nomlar).
  const Satellite = y ? satelliteLayerOf(y) : null;
  const hasSatellite = Satellite !== null;
  useEffect(() => {
    const map = mapInstance.current;
    if (!y || !map) return;
    const m = Satellite ? mode : 'scheme';
    const added: LayerEntity[] = [];
    if (m !== 'scheme' && Satellite) added.push(new Satellite({}));
    if (m !== 'satellite') {
      added.push(
        new y.YMapDefaultSchemeLayer({
          customization:
            m === 'hybrid'
              ? hybridCustomization(containerRef.current)
              : mapCustomization(MAP_THEME, containerRef.current),
        }),
      );
    }
    for (const layer of added) map.addChild(layer);
    return () => {
      for (const layer of added) {
        try {
          map.removeChild(layer);
        } catch {
          /* xarita allaqachon yo'q qilingan (tema almashdi) */
        }
      }
    };
  }, [y, mapEpoch, mode, Satellite]);

  useImperativeHandle(
    mapRef,
    () => ({
      flyTo: (lat, lng, z) => {
        mapInstance.current?.setLocation({
          center: [lng, lat],
          ...(z === undefined ? {} : { zoom: z }),
          duration: 400,
        });
      },
      fitPoints: (points) => {
        const m = mapInstance.current;
        if (!m || points.length === 0) return;
        const first = points[0];
        if (points.length === 1 && first) {
          m.setLocation({ center: [first.lng, first.lat], zoom: 15, duration: 400 });
          return;
        }
        const b = boundsOf(points.map((p, i) => ({ id: String(i), lat: p.lat, lng: p.lng })));
        if (b) m.setLocation({ bounds: b, duration: 400 });
      },
    }),
    [],
  );

  // Markazni tashqaridan o'zgartirish (masalan GPS topildi).
  const centerKey = `${center.lat.toFixed(6)},${center.lng.toFixed(6)}`;
  const firstCenter = useRef(true);
  useEffect(() => {
    if (firstCenter.current) {
      firstCenter.current = false;
      return;
    }
    mapInstance.current?.setLocation({ center: [center.lng, center.lat], duration: 300 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- centerKey yetarli
  }, [centerKey]);

  // Markerlarni sig'dirish (bir marta, xarita tayyor bo'lganda).
  const fitted = useRef(false);
  useEffect(() => {
    if (!fitMarkers || fitted.current || !y || !mapInstance.current || markers.length === 0) return;
    fitted.current = true;
    if (markers.length === 1 && markers[0]) {
      mapInstance.current.setLocation({ center: [markers[0].lng, markers[0].lat], zoom: 15 });
      return;
    }
    const b = boundsOf(markers);
    if (b) mapInstance.current.setLocation({ bounds: b });
  }, [fitMarkers, y, markers]);

  // B56: berilgan nuqtalar doim xarita ichida (marshrut chizig'i chetdan chiqmaydi).
  const fitKey = fit
    ? fit.points.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join(';') +
      `|${(fit.margin ?? []).join(',')}`
    : '';
  useEffect(() => {
    const map = mapInstance.current;
    if (!fit || !y || !map || fit.points.length === 0) return;
    const margin = fit.margin ?? [24, 24, 24, 24];
    map.update({ margin: [margin[0], margin[1], margin[2], margin[3]] });
    const first = fit.points[0];
    if (fit.points.length === 1 && first) {
      map.setLocation({ center: [first.lng, first.lat], zoom: 15 });
      return;
    }
    const b = paddedBounds(fit.points);
    if (b) map.setLocation({ bounds: b });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fitKey yetarli
  }, [fitKey, y, mapEpoch]);

  // 3) Markerlar (klaster + "men") → YMapMarker + portal.
  const items = useMemo(
    () =>
      cluster
        ? clusterPoints(markers, currentZoom)
        : markers.map((point) => ({ type: 'point' as const, point })),
    [cluster, markers, currentZoom],
  );

  const handleClick = useCallback(
    (id: string) => {
      onMarkerClick?.(id);
    },
    [onMarkerClick],
  );

  useEffect(() => {
    const map = mapInstance.current;
    if (!y || !map) return;
    const want: WantedMarker[] = items.map((it) =>
      it.type === 'point'
        ? {
            id: `p:${it.point.id}`,
            lat: it.point.lat,
            lng: it.point.lng,
            label: it.point.label,
            zIndex: it.point.id === selectedId ? 1000 : 100,
            node: (
              <ShopPin
                tone={it.point.tone}
                selected={it.point.id === selectedId}
                size={it.point.size}
                ring={it.point.ring}
                icon={it.point.icon}
                caption={it.point.caption}
              />
            ),
            onClick: () => {
              handleClick(it.point.id);
            },
          }
        : {
            id: it.id,
            lat: it.lat,
            lng: it.lng,
            label: labels.cluster(it.points.length),
            zIndex: 200,
            node: (
              <ClusterBubble
                count={it.points.length}
                tone={worstTone(it.points.map((p) => p.tone))}
              />
            ),
            onClick: () => {
              map.setLocation({
                center: [it.lng, it.lat],
                zoom: Math.min(currentZoom + 2, 18),
                duration: 300,
              });
            },
          },
    );
    for (const h of heat ?? []) {
      want.push({
        id: `h:${h.id}`,
        lat: h.lat,
        lng: h.lng,
        label: '',
        zIndex: 10,
        node: <HeatBlob weight={h.weight} />,
      });
    }
    if (me) {
      want.push({
        id: 'me',
        lat: me.lat,
        lng: me.lng,
        label: labels.me,
        zIndex: 500,
        node: <MeDot />,
      });
    }
    const keep = new Set(want.map((w) => w.id));
    for (const [id, slot] of slots.current) {
      if (!keep.has(id)) {
        map.removeChild(slot.marker);
        slots.current.delete(id);
      }
    }
    for (const w of want) {
      const existing = slots.current.get(w.id);
      if (existing) {
        existing.marker.update({ coordinates: [w.lng, w.lat], zIndex: w.zIndex });
        continue;
      }
      const el = document.createElement(w.onClick ? 'button' : 'div');
      if (w.label) el.setAttribute('aria-label', w.label);
      else el.setAttribute('aria-hidden', 'true');
      el.className = 'barff-map-marker';
      if (w.onClick) {
        el.setAttribute('type', 'button');
        const fn = w.onClick;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          fn();
        });
      }
      const marker = new y.YMapMarker({ coordinates: [w.lng, w.lat], zIndex: w.zIndex }, el);
      map.addChild(marker);
      slots.current.set(w.id, { marker, el });
    }
    setPortals(
      want.flatMap((w) => {
        const slot = slots.current.get(w.id);
        return slot ? [{ id: w.id, el: slot.el, node: w.node }] : [];
      }),
    );
    // labels — har renderda yangi obyekt; matnlar o'zgarishi kam, kerak emas
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, items, selectedId, me?.lat, me?.lng, handleClick, currentZoom, heat]);

  // 4) Kuryerlar: yangi joyga 1 s da silliq suriladi (reduced-motion — darhol).
  useEffect(() => {
    const map = mapInstance.current;
    if (!y || !map) return;
    const list = vehicles ?? [];
    const keep = new Set(list.map((v) => v.id));
    for (const [id, slot] of vehicleSlots.current) {
      if (!keep.has(id)) {
        cancelAnimationFrame(slot.raf);
        map.removeChild(slot.marker);
        vehicleSlots.current.delete(id);
      }
    }
    const instant = reducedMotion();
    for (const v of list) {
      const z = v.id === selectedVehicleId ? 1100 : 600;
      const slot = vehicleSlots.current.get(v.id);
      if (!slot) {
        const el = document.createElement('button');
        el.setAttribute('type', 'button');
        el.className = 'barff-map-marker';
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          emitVehicleClick(v.id);
        });
        const marker = new y.YMapMarker({ coordinates: [v.lng, v.lat], zIndex: z }, el);
        map.addChild(marker);
        vehicleSlots.current.set(v.id, { marker, el, lat: v.lat, lng: v.lng, raf: 0 });
        el.setAttribute('aria-label', v.label);
        continue;
      }
      slot.el.setAttribute('aria-label', v.label);
      cancelAnimationFrame(slot.raf);
      const from = { lat: slot.lat, lng: slot.lng };
      slot.lat = v.lat;
      slot.lng = v.lng;
      if (instant || (from.lat === v.lat && from.lng === v.lng)) {
        slot.marker.update({ coordinates: [v.lng, v.lat], zIndex: z });
        continue;
      }
      const t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / 1000);
        const e = 1 - (1 - k) * (1 - k);
        slot.marker.update({
          coordinates: [from.lng + (v.lng - from.lng) * e, from.lat + (v.lat - from.lat) * e],
          zIndex: z,
        });
        if (k < 1) slot.raf = requestAnimationFrame(step);
      };
      slot.raf = requestAnimationFrame(step);
    }
    setVehiclePortals(
      list.flatMap((v) => {
        const slot = vehicleSlots.current.get(v.id);
        return slot
          ? [
              {
                id: `v:${v.id}`,
                el: slot.el,
                node: (
                  <VehiclePin
                    tone={v.tone}
                    course={v.course}
                    name={v.name}
                    selected={v.id === selectedVehicleId}
                  />
                ),
              },
            ]
          : [];
      }),
    );
  }, [y, vehicles, selectedVehicleId]);

  // 5) Chiziqlar (iz, marshrut). Rang — tokenlardan (CSS o'zgaruvchi).
  useEffect(() => {
    const map = mapInstance.current;
    const host = containerRef.current;
    if (!y || !map || !host) return;
    for (const f of features.current) map.removeChild(f);
    features.current = [];
    let alive = true;
    const css = getComputedStyle(host);
    for (const l of lines ?? []) {
      if (l.points.length < 2) continue;
      const color = css.getPropertyValue(LINE_COLOR[l.tone ?? 'primary']).trim();
      const straight = l.points.map(([lat, lng]): LngLat => [lng, lat]);
      const pair = l.road && straight.length === 2 ? straight : null;
      const cached = pair ? routeCache.get(routeKey(pair)) : undefined;
      const coordinates = pair ? (Array.isArray(cached) ? cached : curveBetween(pair)) : straight;
      const feature = new y.YMapFeature({
        id: l.id,
        geometry: { type: 'LineString', coordinates },
        style: {
          stroke: [{ color, width: l.width ?? 5, ...(l.dashed ? { dash: [8, 8] } : {}) }],
        },
      });
      map.addChild(feature);
      features.current.push(feature);
      if (pair && cached === undefined) {
        void roadRoute(y, pair).then((road) => {
          if (alive && road)
            feature.update({ geometry: { type: 'LineString', coordinates: road } });
        });
      }
    }
    return () => {
      alive = false;
    };
  }, [y, lines]);

  const zoomBy = (d: number) => {
    const m = mapInstance.current;
    if (!m) return;
    m.setLocation({ zoom: m.zoom + d, duration: 200 });
  };

  if (state.status === 'error') {
    return (
      <div
        role="status"
        className={cn(
          'flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border border-border bg-surface-2 p-6 text-center',
          className,
        )}
      >
        <MapPinOff aria-hidden className="size-8 text-3" />
        <p className="font-semibold">{labels.unavailableTitle}</p>
        <p className="max-w-xs text-sm text-2">
          {state.noKey ? labels.noKeyText : labels.failedText}
        </p>
        {state.noKey ? null : (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setState({ status: 'loading' });
              setAttempt((a) => a + 1);
            }}
          >
            {labels.retry}
          </Button>
        )}
        {children}
      </div>
    );
  }

  return (
    <div
      // R13: xarita (markerlar, tugmalar bilan) ilova qorong'i bo'lsa ham yorug'.
      data-theme={MAP_THEME}
      className={cn(
        'barff-map relative isolate overflow-hidden rounded-lg bg-surface-2 text-fg',
        className,
      )}
    >
      <div
        ref={containerRef}
        className={cn(
          'absolute inset-0',
          // B60: mini-xarita (bosh sahifa) barmoqni ushlab qolmasin — ustidan surilganda ham
          // sahifa tepaga/pastga suriladi. Marker bosilishi kerak bo'lsa — teginish qoladi.
          !interactive && !onMarkerClick && !onVehicleClick && 'pointer-events-none',
        )}
      />
      {state.status === 'loading' ? <Skeleton className="absolute inset-0 rounded-none" /> : null}
      {centerPin && state.status === 'ready' ? (
        <span aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 z-10">
          <PinShape selected={false} />
        </span>
      ) : null}
      {children}
      {interactive && state.status === 'ready' ? (
        <div className="absolute right-3 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-2">
          <button
            type="button"
            className={glassButton}
            aria-label={labels.zoomIn}
            onClick={() => {
              zoomBy(1);
            }}
          >
            <Plus aria-hidden />
          </button>
          <button
            type="button"
            className={glassButton}
            aria-label={labels.zoomOut}
            onClick={() => {
              zoomBy(-1);
            }}
          >
            <Minus aria-hidden />
          </button>
        </div>
      ) : null}
      {interactive && state.status === 'ready' && hasSatellite ? (
        <div
          role="radiogroup"
          aria-label={labels.layers}
          className="absolute left-3 top-3 z-10 flex rounded-full border border-border bg-bg-elevated p-0.5 shadow-md"
        >
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              className={cn(
                'min-h-9 rounded-full px-3 text-xs font-semibold transition-colors duration-(--dur) focus-visible:shadow-ring focus-visible:outline-none',
                mode === m ? 'bg-primary text-on-primary' : 'text-2 hover:text-1',
              )}
              onClick={() => {
                setMode(m);
              }}
            >
              {labels[m]}
            </button>
          ))}
        </div>
      ) : null}
      {onLocate && interactive ? (
        <button
          type="button"
          aria-label={labels.locate}
          className={cn(
            glassButton,
            'absolute bottom-3 right-3 z-10 border-primary bg-primary text-on-primary hover:bg-primary-hover',
          )}
          onClick={onLocate}
        >
          <LocateFixed aria-hidden />
        </button>
      ) : null}
      {portals.map((p) => createPortal(p.node, p.el, p.id))}
      {vehiclePortals.map((p) => createPortal(p.node, p.el, p.id))}
    </div>
  );
}
