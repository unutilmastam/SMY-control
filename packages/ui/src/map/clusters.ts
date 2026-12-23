/**
 * Oddiy grid-klasterlash (docs/13 §6): Web Mercator piksel to'rida yaqin markerlar bitta
 * "N" belgisiga birlashadi. Sof funksiya — testlanadi, xarita kutubxonasiga bog'liq emas.
 */
export interface GeoPoint {
  id: string;
  lat: number;
  lng: number;
}

export type ClusterItem<T extends GeoPoint> =
  | { type: 'point'; point: T }
  | { type: 'cluster'; id: string; lat: number; lng: number; points: T[] };

const TILE = 256;

/** Zoom darajasidagi dunyo piksel koordinatasi. */
export function project(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = TILE * 2 ** zoom;
  const sin = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999);
  return {
    x: ((lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}

export function clusterPoints<T extends GeoPoint>(
  points: readonly T[],
  zoom: number,
  gridPx = 64,
  /** Shu zoomdan boshlab klasterlanmaydi (ko'cha darajasi). */
  maxZoom = 16,
): ClusterItem<T>[] {
  if (zoom >= maxZoom) return points.map((point) => ({ type: 'point', point }));
  const cells = new Map<string, T[]>();
  const z = Math.round(zoom);
  for (const p of points) {
    const { x, y } = project(p.lat, p.lng, z);
    const key = `${String(Math.floor(x / gridPx))}:${String(Math.floor(y / gridPx))}`;
    const cell = cells.get(key);
    if (cell) cell.push(p);
    else cells.set(key, [p]);
  }
  const out: ClusterItem<T>[] = [];
  for (const [key, group] of cells) {
    const first = group[0];
    if (!first) continue;
    if (group.length === 1) {
      out.push({ type: 'point', point: first });
      continue;
    }
    const lat = group.reduce((s, p) => s + p.lat, 0) / group.length;
    const lng = group.reduce((s, p) => s + p.lng, 0) / group.length;
    out.push({ type: 'cluster', id: `c:${key}:${String(group.length)}`, lat, lng, points: group });
  }
  return out;
}

/** Nuqtalarni to'liq ko'rsatadigan chegara ([[minLng,minLat],[maxLng,maxLat]]). */
export function boundsOf(
  points: readonly { lat: number; lng: number }[],
): [[number, number], [number, number]] | null {
  if (points.length === 0) return null;
  let minLat = Infinity;
  let minLng = Infinity;
  let maxLat = -Infinity;
  let maxLng = -Infinity;
  for (const p of points) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLng = Math.min(minLng, p.lng);
    maxLng = Math.max(maxLng, p.lng);
  }
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

/**
 * B56: juda yaqin nuqtalarda haddan tashqari kattalashmasin — chegara kamida `minSpan`
 * (gradus, ~300 m) bo'ladi.
 */
export function paddedBounds(
  points: readonly { lat: number; lng: number }[],
  minSpan = 0.003,
): [[number, number], [number, number]] | null {
  const b = boundsOf(points);
  if (!b) return null;
  const [[minLng, minLat], [maxLng, maxLat]] = b;
  const padLat = Math.max(0, (minSpan - (maxLat - minLat)) / 2);
  const padLng = Math.max(0, (minSpan - (maxLng - minLng)) / 2);
  return [
    [minLng - padLng, minLat - padLat],
    [maxLng + padLng, maxLat + padLat],
  ];
}
