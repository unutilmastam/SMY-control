import { productImageSrcSet } from '@smy/shared';
import { useState, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Icon } from '../icons';
import { juiceDotClass, type JuiceTone } from './Chip';

export interface ProductArtProps {
  src: string;
  alt: string;
  /** Ta'm: fon va dog' rangi (design/tokens.css `--juice-*`). Noma'lum — brend yashili. */
  flavor: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** Birinchi ekrandagi rasmlar — darhol yuklansin. */
  eager?: boolean;
  /** `contain` — rasm kesilmaydi, to'liq ko'rinadi (katalog kartasi, B79). */
  fit?: 'cover' | 'contain';
  /** Rasm ustidagi qo'shimcha (masalan, hajm belgisi). */
  children?: ReactNode;
}

const isTone = (f: string): f is JuiceTone => f in juiceDotClass;

const SIZES = {
  sm: { box: 'size-14 rounded-md', blob: 'size-10 blur-md -bottom-4' },
  md: { box: 'h-32 rounded-none', blob: 'size-28 blur-2xl -bottom-12' },
  lg: { box: 'h-64 rounded-xl md:h-80', blob: 'size-56 blur-3xl -bottom-24' },
} as const;

/** `<img sizes>`: kartada 2–4 ustun, Sheet/sahifada katta, ro'yxatda kichik (docs/15 §C). */
const SIZES_ATTR = {
  sm: '56px',
  md: '(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw',
  lg: '(min-width: 768px) 480px, 100vw',
} as const;

/**
 * Mahsulot rasmi: ta'm rangli yumshoq fon + pastda xira dog' (preview.html "Diler · Katalog").
 * Rasm maydonni to'liq qoplaydi (fonli fotosurat ham, shaffof PNG ham bir xil ko'rinadi —
 * shaffof joylardan ta'm rangi ko'rinadi). Rasm yuklanmasa — SVG belgi.
 */
export function ProductArt({
  src,
  alt,
  flavor,
  size = 'md',
  className,
  eager,
  fit = 'cover',
  children,
}: ProductArtProps) {
  const [failed, setFailed] = useState(false);
  const tone = isTone(flavor) ? juiceDotClass[flavor] : 'bg-primary';
  const s = SIZES[size];
  return (
    <div className={cn('relative grid place-items-center overflow-hidden', s.box, className)}>
      <span aria-hidden className={cn('absolute inset-0 opacity-15', tone)} />
      <span aria-hidden className={cn('absolute rounded-full opacity-25', tone, s.blob)} />
      {failed ? (
        <Icon.JuiceBottle aria-label={alt} className="relative size-1/2 max-h-16 text-3" />
      ) : (
        <img
          src={src}
          srcSet={productImageSrcSet(src)}
          sizes={SIZES_ATTR[size]}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => {
            setFailed(true);
          }}
          className={cn(
            'absolute inset-0 z-[1] size-full',
            fit === 'contain' ? 'object-contain p-2 drop-shadow-md' : 'object-cover',
          )}
        />
      )}
      {children}
    </div>
  );
}
