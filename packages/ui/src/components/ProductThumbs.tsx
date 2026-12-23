import { Package } from 'lucide-react';
import { cn } from '../lib/cn';

export interface ProductThumbsProps {
  /** Mahsulot rasmlari (200px WebP). Bo'sh bo'lsa — quti ikonkasi. */
  urls: readonly string[];
  /** Ko'rsatilmagan qolgan mahsulotlar soni ("+2"). */
  extra?: number;
  /** sm 36px, md 44px, lg 52px. */
  size?: 'sm' | 'md' | 'lg';
  /** `single` — bitta katta rasm, burchagida "+N" belgisi (tor kartalar uchun). */
  layout?: 'stack' | 'single';
  className?: string;
}

const box = {
  sm: 'size-9 rounded-xs',
  md: 'size-11 rounded-sm',
  lg: 'size-13 rounded-sm',
} as const;

/**
 * Buyurtma kartasidagi mahsulot rasmlari: bir-birining ustiga chiqqan yumaloq plitkalar
 * (namuna dizayn — buyurtma ro'yxatlari). Faqat bezak: ma'no matnda bor (aria-hidden).
 */
export function ProductThumbs({
  urls,
  extra = 0,
  size = 'md',
  layout = 'stack',
  className,
}: ProductThumbsProps) {
  const shown = urls.slice(0, layout === 'single' ? 1 : 3);
  const more = extra + (layout === 'single' ? Math.max(0, urls.length - 1) : 0);
  const base = cn(
    'relative shrink-0 overflow-hidden border border-border/70 shadow-sm ring-2 ring-surface',
    box[size],
  );
  const tile = cn(base, 'bg-surface');
  return (
    <span aria-hidden className={cn('flex items-center', className)}>
      {shown.length === 0 ? (
        <span className={cn(tile, 'grid place-items-center text-3 [&_svg]:size-1/2')}>
          <Package strokeWidth={1.8} />
        </span>
      ) : (
        shown.map((u, i) => (
          <span
            key={u}
            className={cn(tile, i > 0 && (size === 'sm' ? '-ml-3' : '-ml-4'))}
            style={{ zIndex: shown.length - i }}
          >
            <img
              src={u}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-full object-contain p-0.5"
            />
          </span>
        ))
      )}
      {layout === 'single' && more > 0 ? (
        <span className="relative z-10 -ml-3.5 grid h-5 min-w-5 place-items-center self-end rounded-full bg-primary px-1 text-[10.5px] leading-none font-bold text-on-primary tabular-nums shadow-primary ring-2 ring-surface">
          +{more}
        </span>
      ) : null}
      {layout === 'stack' && extra > 0 ? (
        <span
          className={cn(
            base,
            '-ml-3 grid place-items-center bg-primary-soft text-[12px] font-bold text-primary tabular-nums',
          )}
        >
          +{extra}
        </span>
      ) : null}
    </span>
  );
}
