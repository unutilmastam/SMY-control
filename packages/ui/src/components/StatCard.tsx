import { TrendingDown, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Card } from './Card';
import { AnimatedNumber } from './Money';
import { Sparkline } from './Sparkline';
import {
  accentTile,
  accentToneClass,
  tileSoftClass,
  tileToneClass,
  type AccentTone,
  type TileTone,
} from './tones';

export interface StatCardProps {
  label: ReactNode;
  value: ReactNode;
  icon?: ReactNode;
  tone?: AccentTone;
  /** Qo'shimcha qator: "+3 so'nggi soatda" yoki "+15%". */
  delta?: ReactNode;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  /** Mini trend (masalan oxirgi 7 kun) — o'ngda sparkline. */
  trend?: readonly number[];
  /** `solid` (namuna, B29) — to'q rangli doira, oq ikonka, och halqa; `soft` — och doira. */
  iconStyle?: 'solid' | 'soft';
  /** O'ng tomondagi element (masalan, strelka — karta havola bo'lsa). */
  trailing?: ReactNode;
  className?: string;
}

/** Doira atrofidagi och halqa (namunadagi "nur" o'rniga — tekis). */
const haloClass: Record<TileTone, string> = {
  blue: 'ring-4 ring-primary-soft',
  green: 'ring-4 ring-success-soft',
  purple: 'ring-4 ring-purple-soft',
  orange: 'ring-4 ring-warning-soft',
  red: 'ring-4 ring-danger-soft',
  teal: 'ring-4 ring-cyan-soft',
};

const deltaClass = {
  positive: 'text-success',
  negative: 'text-danger',
  neutral: 'text-3',
} as const;

/**
 * KPI kartasi (dizayn v5, namuna — docs/design-refs): chapda rangli doira + ikonka,
 * katta raqam, ostida nomi; o'sish/pasayish — yashil/qizil strelka; o'ngda trend chizig'i.
 * Tor joyda (< 13rem) ikonka tepada.
 */
export function StatCard({
  label,
  value,
  icon,
  tone = 'primary',
  delta,
  deltaTone = 'positive',
  trend,
  iconStyle = 'solid',
  trailing,
  className,
}: StatCardProps) {
  const tile = accentTile[tone];
  const iconClass = tile
    ? iconStyle === 'solid'
      ? cn(tileToneClass[tile], haloClass[tile])
      : tileSoftClass[tile]
    : accentToneClass[tone];
  return (
    <Card padding="md" elevation="md" className={cn('relative @container', className)}>
      <div className="flex flex-col items-start gap-3 @[13rem]:flex-row @[13rem]:items-center @[13rem]:gap-3.5">
        {icon ? (
          <div
            className={cn(
              'm-1 grid size-12 shrink-0 place-items-center rounded-full [&_svg]:size-5.5',
              iconClass,
            )}
          >
            {icon}
          </div>
        ) : null}
        <div className="w-full min-w-0 flex-1">
          <div className="figure truncate text-2xl text-1">
            {typeof value === 'number' ? <AnimatedNumber value={value} /> : value}
          </div>
          <div className="truncate text-[13px] font-medium text-2">{label}</div>
          {delta ? (
            <div
              className={cn(
                'mt-0.5 inline-flex items-center gap-1 text-xs font-bold [&_svg]:size-3.5',
                deltaClass[deltaTone],
              )}
            >
              {deltaTone === 'positive' ? (
                <TrendingUp aria-hidden />
              ) : deltaTone === 'negative' ? (
                <TrendingDown aria-hidden />
              ) : null}
              {delta}
            </div>
          ) : null}
        </div>
        {trend && trend.length > 1 ? (
          <Sparkline
            values={trend}
            className={cn(
              'hidden shrink-0 @[16rem]:block',
              deltaTone === 'negative' ? 'text-danger' : 'text-primary',
            )}
          />
        ) : null}
        {/* Tor kartada — yuqori o'ng burchakda (namuna), keng kartada — qator oxirida. */}
        {trailing ? (
          <div className="absolute top-4 right-4 shrink-0 @[13rem]:static">{trailing}</div>
        ) : null}
      </div>
    </Card>
  );
}
