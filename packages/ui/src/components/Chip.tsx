import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';

export type JuiceTone =
  'granat' | 'apelsin' | 'olcha' | 'shaftoli' | 'olma' | 'multifrukt' | 'qulupnay';

export const juiceDotClass: Record<JuiceTone, string> = {
  granat: 'bg-juice-granat',
  apelsin: 'bg-juice-apelsin',
  olcha: 'bg-juice-olcha',
  shaftoli: 'bg-juice-shaftoli',
  olma: 'bg-juice-olma',
  multifrukt: 'bg-juice-multifrukt',
  qulupnay: 'bg-juice-qulupnay',
};

export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
  /** Ta'm rangidagi nuqta (kategoriya chipi). */
  dot?: JuiceTone;
  icon?: ReactNode;
}

/** Filtr chipi — tanlanganda "teskari" rang (preview.html). */
export function Chip({
  selected = false,
  onSelectedChange,
  dot,
  icon,
  className,
  children,
  onClick,
  ...props
}: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={(e) => {
        onClick?.(e);
        onSelectedChange?.(!selected);
      }}
      className={cn(
        'relative inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium',
        'transition-[color,box-shadow,transform] duration-(--dur) ease-out active:scale-[0.96]',
        // ≥ 44px bosish maydoni (ko'rinishi 36px)
        'after:absolute after:inset-x-0 after:-inset-y-1 after:content-[""]',
        selected
          ? 'border-transparent bg-primary font-semibold text-on-primary shadow-primary'
          : 'border-border bg-surface text-2 shadow-xs hover:text-1 hover:shadow-sm',
        className,
      )}
      {...props}
    >
      {dot ? <span className={cn('size-2 rounded-full', juiceDotClass[dot])} aria-hidden /> : null}
      {icon ? <span className="flex [&_svg]:size-4">{icon}</span> : null}
      {children}
    </button>
  );
}
