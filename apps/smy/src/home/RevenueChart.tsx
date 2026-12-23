import { formatMoney, formatMoneyShort } from '@smy/shared';
import { cn } from '@smy/ui';
import { useId, useMemo, useState, type PointerEvent } from 'react';
import { bucketLabel, type Bucket, type RevenuePeriod } from './revenue';

const W = 600;
const H = 200;
const PAD = { l: 8, r: 8, t: 14, b: 8 };

/** Silliq egri chiziq (monoton kubik — tepaga "sakramaydi"). */
function smoothPath(pts: readonly [number, number][]): string {
  if (pts.length === 0) return '';
  const [first] = pts;
  if (!first) return '';
  let d = `M${first[0].toFixed(1)} ${first[1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i += 1) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    if (!p0 || !p1) continue;
    const mx = (p0[0] + p1[0]) / 2;
    d += ` C${mx.toFixed(1)} ${p0[1].toFixed(1)} ${mx.toFixed(1)} ${p1[1].toFixed(1)} ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`;
  }
  return d;
}

/**
 * B108: daromad grafigi — qizil chiziq va yengil qizil maydon, kursor/barmoq ostida sana va
 * summa. Kutubxonasiz SVG (bundle yengil).
 */
export function RevenueChart({
  buckets,
  period,
  label,
}: {
  buckets: readonly Bucket[];
  period: RevenuePeriod;
  label: string;
}) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const { pts, max } = useMemo(() => {
    const top = Math.max(1, ...buckets.map((b) => b.sum));
    const n = Math.max(1, buckets.length - 1);
    return {
      max: top,
      pts: buckets.map(
        (b, i) =>
          [
            PAD.l + (i / n) * (W - PAD.l - PAD.r),
            PAD.t + (1 - b.sum / top) * (H - PAD.t - PAD.b),
          ] as [number, number],
      ),
    };
  }, [buckets]);
  const line = smoothPath(pts);
  const last = pts[pts.length - 1];
  const firstPt = pts[0];
  const area =
    last && firstPt
      ? `${line} L${String(last[0])} ${String(H)} L${String(firstPt[0])} ${String(H)} Z`
      : '';
  const active = hover ?? (buckets.length ? buckets.length - 1 : null);
  const ap = active === null ? undefined : pts[active];
  const ab = active === null ? undefined : buckets[active];

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    pts.forEach((p, i) => {
      const cur = pts[best];
      if (cur && Math.abs(p[0] - x) < Math.abs(cur[0] - x)) best = i;
    });
    setHover(best);
  };

  const grid = [0, 0.25, 0.5, 0.75, 1];
  return (
    <div className="relative">
      <div className="flex">
        <div
          aria-hidden
          className="flex w-14 shrink-0 flex-col justify-between py-1 pr-2 text-right text-[11px] text-3 tabular-nums"
        >
          {grid.map((g) => (
            <span key={g}>{formatMoneyShort(Math.round(max * (1 - g)))}</span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <svg
            viewBox={`0 0 ${String(W)} ${String(H)}`}
            preserveAspectRatio="none"
            role="img"
            aria-label={label}
            className="h-44 w-full touch-pan-y sm:h-52"
            onPointerMove={onMove}
            onPointerDown={onMove}
            onPointerLeave={() => {
              setHover(null);
            }}
          >
            <defs>
              <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--smy-neon)" stopOpacity="0.22" />
                <stop offset="1" stopColor="var(--smy-neon)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {grid.map((g) => (
              <line
                key={g}
                x1={0}
                x2={W}
                y1={PAD.t + g * (H - PAD.t - PAD.b)}
                y2={PAD.t + g * (H - PAD.t - PAD.b)}
                stroke="var(--divider)"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <path d={area} fill={`url(#${id}f)`} />
            <path
              d={line}
              fill="none"
              stroke="var(--smy-neon)"
              strokeWidth="2.5"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className="smy-draw-line"
            />
            {ap ? (
              <line
                x1={ap[0]}
                x2={ap[0]}
                y1={ap[1]}
                y2={H}
                stroke="var(--smy-neon)"
                strokeDasharray="4 4"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ) : null}
          </svg>
          {ap && ab ? (
            <>
              <span
                aria-hidden
                className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-(--smy-neon) bg-surface shadow-sm"
                style={{
                  left: `${String((ap[0] / W) * 100)}%`,
                  top: `${String((ap[1] / H) * 100)}%`,
                }}
              />
              <span
                className={cn(
                  'pointer-events-none absolute rounded-lg bg-(--smy-ink) px-2.5 py-1.5 text-center text-(--smy-ink-fg) shadow-md',
                  ap[0] / W > 0.7 ? '-translate-x-full' : ap[0] / W < 0.3 ? '' : '-translate-x-1/2',
                  // Tepada bo'lsa — nuqtaning pastida (sarlavhani yopmasin).
                  ap[1] / H < 0.45 ? 'translate-y-3' : '-translate-y-[calc(100%+12px)]',
                )}
                style={{
                  left: `${String((ap[0] / W) * 100)}%`,
                  top: `${String((ap[1] / H) * 100)}%`,
                }}
              >
                <span className="block text-[11px] text-(--smy-ink-muted)">
                  {bucketLabel(ab, period)}
                </span>
                <span className="block text-sm font-bold whitespace-nowrap tabular-nums">
                  {formatMoney(ab.sum)}
                </span>
              </span>
            </>
          ) : null}
        </div>
      </div>
      <div aria-hidden className="mt-2 ml-14 flex justify-between text-[11px] text-3 tabular-nums">
        {buckets
          .filter((_, i) => {
            const step = Math.max(1, Math.ceil(buckets.length / 7));
            return i % step === 0 || i === buckets.length - 1;
          })
          .map((b) => (
            <span key={b.from}>{bucketLabel(b, period).split('–')[0]}</span>
          ))}
      </div>
    </div>
  );
}
