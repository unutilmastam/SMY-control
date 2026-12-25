import type { ManagedApp } from './apps';
import { isApiError } from '@smy/core';
import { EmptyState, ErrorState, buttonClass, cn } from '@smy/ui';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { ClipboardList, LayoutDashboard, PlugZap, Truck, Warehouse } from 'lucide-react';
import type { ReactNode } from 'react';
import '../smy.css';

const ICONS: Record<ManagedApp, ReactNode> = {
  admin: <LayoutDashboard aria-hidden />,
  diler: <ClipboardList aria-hidden />,
  ombor: <Warehouse aria-hidden />,
  kuryer: <Truck aria-hidden />,
};

/** Ilova belgisi. */
export function AppIcon({ id }: { id: ManagedApp }) {
  return ICONS[id];
}

/** B108: brend palitrasidagi ohanglar (ikonka foni, holat). */
export type Tone = 'red' | 'green' | 'blue' | 'violet' | 'orange';

const TONE: Record<Tone, string> = {
  red: 'bg-(--smy-neon-soft) text-(--smy-neon)',
  green: 'bg-(--smy-ok-soft) text-(--smy-ok-text)',
  blue: 'bg-(--smy-cyan-soft) text-(--smy-blue-text)',
  violet: 'bg-(--smy-violet-soft) text-(--smy-violet)',
  orange: 'bg-(--smy-orange-soft) text-(--warning)',
};

/** Rangli kvadrat ikonka (karta va ro'yxatlar uchun). */
export function IconTile({
  tone,
  size = 'md',
  children,
  className,
}: {
  tone: Tone;
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center',
        size === 'sm' && 'size-9 rounded-[10px] [&_svg]:size-[18px]',
        size === 'md' && 'size-11 rounded-xl [&_svg]:size-5',
        size === 'lg' && 'size-14 rounded-2xl [&_svg]:size-7',
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Oq karta (yengil soya, radius 16). */
export function Card({
  children,
  className,
  labelledBy,
  flush,
}: {
  children: ReactNode;
  className?: string;
  labelledBy?: string;
  flush?: boolean;
}) {
  return (
    <section aria-labelledby={labelledBy} className={cn('smy-card', !flush && 'p-5', className)}>
      {children}
    </section>
  );
}

/** Karta sarlavhasi: chapda nom, o'ngda amal. */
export function CardHead({ id, title, action }: { id: string; title: string; action?: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <h2 id={id} className="text-base font-bold text-1">
        {title}
      </h2>
      {action}
    </div>
  );
}

/** Holat belgisi: faol — yashil, to'xtagan — qizil. */
export function StatusPill({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        'smy-pill inline-flex shrink-0 items-center gap-1.5 self-center rounded-full px-2.5 py-1 text-xs font-semibold',
        on ? 'bg-(--smy-ok-soft) text-(--smy-ok-text)' : 'bg-danger-soft text-danger',
      )}
    >
      <span
        aria-hidden
        className={cn('size-1.5 rounded-full', on ? 'bg-(--smy-ok)' : 'bg-danger')}
      />
      {children}
    </span>
  );
}

/** Foiz chizig'i: 70% dan — to'q sariq, 90% dan — qizil. */
export function Meter({
  ratio,
  label,
  tone,
}: {
  ratio: number;
  label: string;
  tone?: 'green' | 'blue';
}) {
  const r = Math.min(1, Math.max(0, ratio));
  const fill =
    tone === 'green'
      ? 'bg-(--smy-ok)'
      : r >= 0.9
        ? 'bg-(--smy-neon)'
        : r >= 0.7
          ? 'bg-(--smy-orange)'
          : 'bg-(--smy-cyan)';
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(r * 100)}
      className="ui-track h-2 overflow-hidden rounded-full bg-(--smy-track)"
    >
      <div
        className={cn('smy-bar h-full rounded-full', fill)}
        style={{ width: `${String(r * 100)}%` }}
      />
    </div>
  );
}

/**
 * S3: yuklash xatosi. Loyiha hali ulanmagan (409) bo'lsa — "xato" emas, ulash taklifi;
 * aks holda — qayta urinish tugmasi bilan xato holati.
 */
export function LoadError({
  error,
  onRetry,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  const { t } = useTranslation();
  if (isApiError(error) && error.status === 409) {
    return (
      <EmptyState
        icon={<PlugZap aria-hidden />}
        title={t('smy.projects.never')}
        description={t('smy.projects.notConnected')}
        action={
          <Link to="/projects" className={buttonClass('secondary')}>
            {t('smy.projects.connect')}
          </Link>
        }
      />
    );
  }
  return <ErrorState title={t('smy.ui.loadError')} onRetry={onRetry} retrying={retrying} />;
}
