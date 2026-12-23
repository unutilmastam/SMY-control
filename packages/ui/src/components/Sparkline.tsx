import { cn } from '../lib/cn';

export interface SparklineProps {
  values: readonly number[];
  className?: string;
}

/**
 * Mini trend chizig'i (docs/17 §1, StatCard): yengil SVG, kutubxonasiz (Recharts emas — bundle).
 * Rang — `currentColor` (tone klassi orqali), maydon — shu rangning xira to'ldirilishi.
 */
export function Sparkline({ values, className }: SparklineProps) {
  if (values.length < 2) return null;
  const w = 100;
  const h = 32;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = w / (values.length - 1);
  const pts = values.map((v, i) => [i * step, h - 2 - ((v - min) / span) * (h - 4)] as const);
  const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
  const area = `${line.join(' ')} L${String(w)} ${String(h)} L0 ${String(h)} Z`;
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${String(w)} ${String(h)}`}
      preserveAspectRatio="none"
      className={cn('h-8 w-24 overflow-visible', className)}
    >
      <path d={area} fill="currentColor" fillOpacity={0.1} stroke="none" />
      <path
        d={line.join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
