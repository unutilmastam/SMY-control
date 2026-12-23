import type { ReactNode } from 'react';
import { Logo } from '../components/Logo';
import { cn } from '../lib/cn';
import { PRODUCT_IMAGES } from './products';

export interface AuthLayoutProps {
  /** Ilova nomi: "BARFF Agent", "BARFF Admin" ... */
  appName: string;
  /** Ilova belgisi (SVG ikonka) — logo yonida. */
  appIcon?: ReactNode;
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Katta ekrandagi chap panel shiori. */
  tagline?: ReactNode;
  children: ReactNode;
  /** Karta ostidagi havolalar (parolni unutdim, o'rnatish ...). */
  footer?: ReactNode;
  className?: string;
  /** SMY belgisi turi (docs/15 §B): pastki markazda. Olib tashlab bo'lmaydi. */
}

/** Xira mahsulot kollaji — fon (docs/06 "/login"). Dekorativ: ekran o'quvchidan yashirilgan. */
function Collage({ className }: { className?: string }) {
  const tiles = [...PRODUCT_IMAGES, ...PRODUCT_IMAGES];
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden select-none',
        '[mask-image:linear-gradient(to_bottom,black_0%,black_35%,transparent_80%)]',
        className,
      )}
    >
      {/* B60: kollaj sekin "suzadi". B61: butun qatlam bilan (kompozitor) — har bir rasmni xira
          (blur) ota ichida alohida siljitish har kadrda qayta chizishni talab qilardi. */}
      <div className="absolute -inset-x-10 -top-8 grid rotate-[-8deg] grid-cols-4 gap-4 opacity-30 blur-[1.5px] motion-safe:animate-float lg:grid-cols-6 dark:opacity-20">
        {tiles.map((p, i) => (
          <img
            key={`${p.flavor}-${String(i)}`}
            src={p.small}
            alt=""
            loading={i < 6 ? 'eager' : 'lazy'}
            fetchPriority="low"
            decoding="async"
            draggable={false}
            className={cn(
              'aspect-square w-full rounded-xl object-cover shadow-md',
              i % 2 === 1 && 'translate-y-8',
            )}
          />
        ))}
      </div>
    </div>
  );
}

/** Katta ekran (≥1024px) chap paneli: brend gradient + uchta aniq mahsulot kartasi. */
function Showcase({ appName, tagline }: { appName: string; tagline?: ReactNode }) {
  const [a, b, c] = [PRODUCT_IMAGES[0], PRODUCT_IMAGES[1], PRODUCT_IMAGES[4]];
  return (
    <div className="relative hidden overflow-hidden rounded-xl bg-grad-brand p-10 text-fg-inverse shadow-xl lg:flex lg:flex-col">
      <Logo variant="onDark" className="h-16 self-start" />
      <div className="relative my-auto h-[min(52vh,440px)]" aria-hidden>
        {a ? (
          <img
            src={a.src}
            alt=""
            className="absolute top-[8%] left-[4%] w-[46%] -rotate-6 rounded-xl shadow-xl motion-safe:animate-fade-in"
          />
        ) : null}
        {c ? (
          <img
            src={c.src}
            alt=""
            className="absolute top-[30%] right-[2%] w-[42%] rotate-6 rounded-xl shadow-xl motion-safe:animate-fade-in"
          />
        ) : null}
        {b ? (
          <img
            src={b.src}
            alt=""
            className="absolute bottom-0 left-[28%] w-[44%] rounded-xl shadow-xl ring-4 ring-white/20 motion-safe:animate-fade-in"
          />
        ) : null}
      </div>
      <p className="font-heading text-3xl leading-tight font-bold tracking-tight">{appName}</p>
      {tagline ? <p className="mt-2 max-w-sm text-brf-100">{tagline}</p> : null}
    </div>
  );
}

/**
 * Kirish ekranlari maketi: mesh gradient fon + xira mahsulot kollaji + shisha karta.
 * Telefonda — bitta ustun, kompyuterda — chapda brend paneli.
 */
export function AuthLayout({
  appName,
  appIcon,
  title,
  subtitle,
  tagline,
  children,
  footer,
  className,
}: AuthLayoutProps) {
  return (
    <div
      className={cn(
        'relative isolate min-h-dvh bg-grad-mesh px-4 pt-[max(var(--safe-top),24px)] pb-[max(var(--safe-bottom),24px)]',
        'lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8 lg:p-8',
        className,
      )}
    >
      {/* B60: fonda sekin suzuvchi ikki yumshoq nur (ilova rangida). */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <span className="absolute -top-28 -left-28 size-80 rounded-full bg-primary/25 blur-3xl motion-safe:animate-orb" />
        <span className="absolute top-1/2 -right-32 size-96 rounded-full bg-primary/15 blur-3xl motion-safe:animate-orb [animation-delay:-7s]" />
      </div>
      <Collage className="-z-10 lg:hidden" />
      <Showcase appName={appName} {...(tagline ? { tagline } : {})} />
      <main className="mx-auto flex w-full max-w-md flex-col justify-center gap-5 pt-[14vh] lg:pt-0">
        <div className="rounded-xl border border-border bg-surface p-6 shadow-lg motion-safe:animate-auth-in sm:p-8">
          <div className="mb-6 flex items-center justify-between gap-3 motion-safe:animate-auth-item motion-safe:[animation-delay:120ms]">
            <Logo className="h-14" />
            <div className="flex min-w-0 items-center gap-2.5 rounded-full border border-border bg-surface py-1 pr-3.5 pl-1 shadow-xs">
              {appIcon ? (
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-grad-brand text-fg-inverse [&_svg]:size-4.5">
                  {appIcon}
                </span>
              ) : null}
              <span className="truncate font-heading text-sm font-bold tracking-tight">
                {appName}
              </span>
            </div>
          </div>
          {title ? (
            <h1 className="font-heading text-2xl font-bold tracking-tight motion-safe:animate-auth-item motion-safe:[animation-delay:200ms]">
              {title}
            </h1>
          ) : null}
          {subtitle ? (
            <p className="mt-1 text-sm text-2 motion-safe:animate-auth-item motion-safe:[animation-delay:260ms]">
              {subtitle}
            </p>
          ) : null}
          <div
            className={cn(
              'motion-safe:animate-auth-item motion-safe:[animation-delay:320ms]',
              (title ?? subtitle) ? 'mt-6' : undefined,
            )}
          >
            {children}
          </div>
        </div>
        {footer ? (
          <div className="flex flex-col items-center gap-2 text-sm motion-safe:animate-auth-item motion-safe:[animation-delay:440ms]">
            {footer}
          </div>
        ) : null}
      </main>
    </div>
  );
}
