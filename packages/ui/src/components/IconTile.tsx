import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { tileSoftClass, type TileTone } from './tones';

export interface IconTileProps {
  tone: TileTone;
  children: ReactNode;
  /** sm 36px, md 44px, lg 52px. */
  size?: 'sm' | 'md' | 'lg';
  /** Doira (bildirishnomalar) yoki yumaloq kvadrat. */
  shape?: 'circle' | 'square';
  className?: string;
}

const sizeClass = {
  sm: 'size-9 [&_svg]:size-4.5',
  md: 'size-11 [&_svg]:size-5.5',
  lg: 'size-13 [&_svg]:size-6.5',
} as const;

/** Dizayn v5: och rangli fon ustida rangli kontur ikonka (KPI, bildirishnoma, menyu). */
export function IconTile({
  tone,
  children,
  size = 'md',
  shape = 'square',
  className,
}: IconTileProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'ui-tile grid shrink-0 place-items-center',
        shape === 'circle' ? 'rounded-full' : size === 'sm' ? 'rounded-sm' : 'rounded-md',
        sizeClass[size],
        tileSoftClass[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * Bosh sahifadagi katta rangli tugma-plitka (namuna: "Yangi buyurtma" — yashil,
 * "Magazinlarim" — ko'k, ...). Havola/tugma elementiga qo'yiladigan klasslar.
 */
export function actionTileClass(tone: TileTone): string {
  return cn(
    'relative flex min-h-[104px] flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border border-border bg-surface px-3 py-4 text-center text-1 shadow-sm',
    'text-[15px] leading-tight font-semibold [&_svg]:size-6',
    '[&>svg]:box-content [&>svg]:rounded-full [&>svg]:p-2.5',
    'transition-[box-shadow,transform] duration-(--dur) ease-out hover:shadow-md active:scale-[0.98]',
    'focus-visible:shadow-ring focus-visible:outline-none',
    actionIconClass[tone],
  );
}

/** Plitka ichidagi ikonka doirasi (v5): och fon + rangli kontur. */
const actionIconClass: Record<TileTone, string> = {
  green: '[&>svg]:bg-success-soft [&>svg]:text-success',
  blue: '[&>svg]:bg-primary-soft [&>svg]:text-primary',
  purple: '[&>svg]:bg-purple-soft [&>svg]:text-purple',
  orange: '[&>svg]:bg-warning-soft [&>svg]:text-warning',
  red: '[&>svg]:bg-danger-soft [&>svg]:text-danger',
  teal: '[&>svg]:bg-cyan-soft [&>svg]:text-cyan',
};
