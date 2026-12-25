import { RotateCw, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Button } from './Button';
import { useUiStrings } from '../lib/ui-strings';

export interface EmptyStateProps {
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** Bo'sh holat: 64px SVG ikonka primary-soft doirada + bitta jumla + harakat (docs/05 §2.9). */
export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 px-6 py-10 text-center animate-fade-in',
        className,
      )}
    >
      <div className="ui-empty-ic mb-1 grid size-24 place-items-center rounded-full bg-primary-soft text-primary [&_svg]:size-12">
        {icon}
      </div>
      <h3 className="font-heading text-lg">{title}</h3>
      {description ? <p className="max-w-sm text-sm text-2">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export interface ErrorStateProps {
  title?: ReactNode;
  description?: ReactNode;
  onRetry?: () => void;
  retrying?: boolean;
  retryLabel?: string;
  className?: string;
}

/** Xato holati — har doim "Qayta urinish" tugmasi bilan (CLAUDE.md §10). */
export function ErrorState({
  title,
  description,
  onRetry,
  retrying = false,
  retryLabel,
  className,
}: ErrorStateProps) {
  const ui = useUiStrings();
  title ??= ui.errorTitle;
  description ??= ui.errorText;
  retryLabel ??= ui.retry;
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center gap-3 px-6 py-10 text-center animate-fade-in',
        className,
      )}
    >
      <div className="ui-empty-ic mb-1 grid size-24 place-items-center rounded-full bg-danger-soft text-danger [&_svg]:size-12">
        <TriangleAlert strokeWidth={1.75} aria-hidden />
      </div>
      <h3 className="font-heading text-lg">{title}</h3>
      {description ? <p className="max-w-sm text-sm text-2">{description}</p> : null}
      {onRetry ? (
        <Button
          variant="secondary"
          className="mt-2"
          onClick={onRetry}
          loading={retrying}
          iconLeft={<RotateCw size={18} aria-hidden />}
        >
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}

export interface SkeletonProps {
  className?: string;
  /** Doira (avatar). */
  circle?: boolean;
}

/** Yuklanish bloki — porlovchi (shimmer). */
export function Skeleton({ className, circle = false }: SkeletonProps) {
  return (
    <div
      aria-hidden
      className={cn(
        'shimmer animate-shimmer',
        circle ? 'rounded-full' : 'rounded-sm',
        className ?? 'h-4 w-full',
      )}
    />
  );
}

/** Ekran o'quvchiga "Yuklanmoqda" deb e'lon qiluvchi skeleton guruhi. */
export function SkeletonGroup({
  children,
  label,
  className,
}: {
  children: ReactNode;
  label?: string;
  className?: string;
}) {
  const ui = useUiStrings();
  label ??= ui.loading;
  return (
    <div role="status" aria-busy="true" aria-label={label} className={className}>
      {children}
    </div>
  );
}

/** Tayyor shablon: ro'yxat kartasi skeleti. */
export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('flex gap-3 rounded-lg border border-border bg-surface p-4', className)}
    >
      <Skeleton circle className="size-11 shrink-0" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  );
}
