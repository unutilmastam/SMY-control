import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export type TimelineState = 'done' | 'current' | 'pending';

export interface TimelineItem {
  key: string;
  title: ReactNode;
  description?: ReactNode;
  /** Joriy/kutilayotgan bosqich ikonkasi (bajarilganlarda — belgi). */
  icon?: ReactNode;
  state: TimelineState;
}

/** Buyurtma bosqichlari (diler kuzatuvi). */
export function Timeline({
  items,
  className,
}: {
  items: readonly TimelineItem[];
  className?: string;
}) {
  return (
    <ol className={cn('flex flex-col', className)}>
      {items.map((it, i) => {
        const last = i === items.length - 1;
        return (
          <li
            key={it.key}
            aria-current={it.state === 'current' ? 'step' : undefined}
            className="relative flex gap-3 pb-3.5 last:pb-0"
          >
            {!last ? (
              <span
                aria-hidden
                className={cn(
                  'absolute top-8 bottom-0.5 left-3.75 w-0.5',
                  it.state === 'done' ? 'bg-primary' : 'bg-border',
                )}
              />
            ) : null}
            <span
              aria-hidden
              className={cn(
                'relative z-1 grid size-8 shrink-0 place-items-center rounded-full [&_svg]:size-4.25',
                it.state === 'done' && 'bg-primary text-on-primary',
                it.state === 'current' && 'bg-st-way-bg text-primary shadow-ring animate-glow',
                it.state === 'pending' && 'bg-surface-2 text-3',
              )}
            >
              {it.state === 'done' ? <Check strokeWidth={2.5} /> : it.icon}
            </span>
            <div className="min-w-0 pt-0.5">
              <div
                className={cn(
                  'text-sm font-bold',
                  it.state === 'current' && 'text-primary',
                  it.state === 'pending' && 'text-2',
                )}
              >
                {it.title}
                <span className="sr-only">
                  {it.state === 'done'
                    ? ' — bajarildi'
                    : it.state === 'current'
                      ? ' — joriy bosqich'
                      : ' — kutilmoqda'}
                </span>
              </div>
              {it.description ? <div className="text-xs text-3">{it.description}</div> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
