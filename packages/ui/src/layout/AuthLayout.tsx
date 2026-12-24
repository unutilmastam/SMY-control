import { Activity, BellRing, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { SmyMark } from '../components/SmyMark';
import { cn } from '../lib/cn';

export interface AuthLayoutProps {
  /** Ilova nomi: "SMY Control". */
  appName: string;
  /** Ilova belgisi (SVG ikonka) — nomi yonida. */
  appIcon?: ReactNode;
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Katta ekrandagi chap panel shiori. */
  tagline?: ReactNode;
  children: ReactNode;
  /** Karta ostidagi havolalar (parolni unutdim, o'rnatish ...). */
  footer?: ReactNode;
  className?: string;
}

/** Katta ekran (≥1024px) chap paneli: to'q fon, SMY belgisi va tizim imkoniyatlari. */
function Showcase({ appName, tagline }: { appName: string; tagline?: ReactNode }) {
  const features = [
    { icon: <Activity aria-hidden />, text: 'Loyihalar holati — real vaqtda' },
    { icon: <BellRing aria-hidden />, text: 'Push, pochta va ilova ichida ogohlantirish' },
    { icon: <ShieldCheck aria-hidden />, text: 'Face ID, shifrlangan ulanish, faoliyat jurnali' },
  ];
  return (
    <div className="relative hidden overflow-hidden rounded-xl bg-grad-brand p-10 text-fg-inverse shadow-xl lg:flex lg:flex-col">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-primary/30 blur-3xl motion-safe:animate-orb"
      />
      <SmyMark className="relative size-20 drop-shadow-xl" />
      <div className="relative my-auto">
        <p className="font-heading text-4xl leading-tight font-extrabold tracking-tight">
          {appName}
        </p>
        {tagline ? <p className="mt-3 max-w-sm text-base opacity-80">{tagline}</p> : null}
        <ul className="mt-10 grid gap-4">
          {features.map((f) => (
            <li key={f.text} className="flex items-center gap-3 text-sm opacity-90">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white/10 [&_svg]:size-5">
                {f.icon}
              </span>
              {f.text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/**
 * Kirish ekranlari maketi (SMY Control): yumshoq fon + karta.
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
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <span className="absolute -top-28 -left-28 size-80 rounded-full bg-primary/20 blur-3xl motion-safe:animate-orb" />
        <span className="absolute top-1/2 -right-32 size-96 rounded-full bg-primary/10 blur-3xl motion-safe:animate-orb [animation-delay:-7s]" />
      </div>
      <Showcase appName={appName} {...(tagline ? { tagline } : {})} />
      <main className="mx-auto flex w-full max-w-md flex-col justify-center gap-5 pt-[8vh] lg:pt-0">
        <div className="flex flex-col items-center gap-3 text-center motion-safe:animate-auth-item lg:hidden">
          <SmyMark className="size-16 drop-shadow-lg" />
        </div>
        <div className="rounded-xl border border-border bg-surface p-6 shadow-lg motion-safe:animate-auth-in sm:p-8">
          <div className="mb-6 flex items-center gap-2.5 motion-safe:animate-auth-item motion-safe:[animation-delay:120ms]">
            {appIcon ? (
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-grad-brand text-fg-inverse [&_svg]:size-4.5">
                {appIcon}
              </span>
            ) : (
              <SmyMark className="size-8 shrink-0" />
            )}
            <span className="truncate font-heading text-base font-bold tracking-tight">
              {appName}
            </span>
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
