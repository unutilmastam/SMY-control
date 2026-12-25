import { ToggleGroup } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface SegmentedItem {
  value: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps {
  items: readonly SegmentedItem[];
  value: string;
  onValueChange: (value: string) => void;
  'aria-label': string;
  /** Faqat ikonka (label — aria-label sifatida). */
  iconOnly?: boolean;
  fullWidth?: boolean;
  /** sm — ixcham (sozlamalar qatori, sarlavha yonida). */
  size?: 'sm' | 'md';
  className?: string;
}

/** Bir nechta variantdan bittasini tanlash (vaqt oralig'i, tema, ko'rinish). */
export function SegmentedControl({
  items,
  value,
  onValueChange,
  iconOnly = false,
  fullWidth = false,
  size = 'md',
  className,
  ...aria
}: SegmentedControlProps) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(v) => {
        // bo'sh qiymatga yo'l qo'yilmaydi — doim bittasi tanlangan
        if (v) onValueChange(v);
      }}
      aria-label={aria['aria-label']}
      className={cn(
        'ui-seg inline-flex max-w-full gap-0.5 overflow-x-auto overflow-y-hidden rounded-full bg-surface-2 p-1 ring-1 ring-border/60 ring-inset shadow-[inset_0_1px_3px_rgb(31_80_55/0.08)] [scrollbar-width:none]',
        fullWidth && 'flex w-full',
        className,
      )}
    >
      {items.map((it) => (
        <ToggleGroup.Item
          key={it.value}
          value={it.value}
          disabled={it.disabled}
          aria-label={iconOnly ? it.label : undefined}
          title={iconOnly ? it.label : undefined}
          className={cn(
            'relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full font-medium text-2 [&_svg]:size-4',
            // ≥ 44px bosish maydoni (ko'rinishi ixcham)
            'after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[""]',
            size === 'sm' ? 'h-8 min-w-8 px-3 text-[13px]' : 'h-9 min-w-9 px-3.5 text-sm',
            'transition-[background-color,color,box-shadow] duration-(--dur) ease-out',
            'hover:text-1 disabled:opacity-50',
            'data-[state=on]:bg-surface-solid data-[state=on]:font-bold data-[state=on]:text-primary data-[state=on]:shadow-md dark:data-[state=on]:bg-surface-3',
            fullWidth && 'flex-1',
            iconOnly && 'px-0',
          )}
        >
          {it.icon}
          {iconOnly ? null : it.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
