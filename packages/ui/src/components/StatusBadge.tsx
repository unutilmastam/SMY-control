import { ORDER_STATUS_META, type OrderStatus } from '@smy/shared';
import { cn } from '../lib/cn';
import { statusToneClass } from './tones';

export interface StatusBadgeProps {
  status: OrderStatus;
  size?: 'sm' | 'md';
  className?: string;
}

/** Buyurtma holati belgisi — nom va rang packages/shared dagi ORDER_STATUS_META dan. */
export function StatusBadge({ status, size = 'md', className }: StatusBadgeProps) {
  const meta = ORDER_STATUS_META[status];
  return (
    <span
      data-status={status}
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold',
        'transition-colors duration-(--dur-slow) ease-out',
        size === 'md' ? 'h-6.5 pr-2.5 pl-2 text-xs' : 'h-5.5 pr-2 pl-1.5 text-[11px]',
        statusToneClass[meta.tone],
        className,
      )}
    >
      <i
        aria-hidden
        className={cn('size-1.75 rounded-full bg-current', meta.live && 'animate-pulse-dot')}
      />
      {meta.label}
    </span>
  );
}

export type DutyStatus = 'FREE' | 'BUSY' | 'OFF';

const DUTY_DOT: Record<DutyStatus, string> = {
  FREE: 'bg-success/75 ring-success/25',
  BUSY: 'bg-warning/80 ring-warning/25',
  OFF: 'bg-danger/65 ring-danger/20',
};

/**
 * Kuryer holati nuqtasi: Ishdaman — xira yashil, Yetkazishda — sariq, Dam — xira qizil.
 * Matn oldidan qo'yiladi (rang yagona belgi emas — yonida doim yozuv bor).
 */
export function DutyDot({ status, className }: { status: DutyStatus; className?: string }) {
  return (
    <i
      aria-hidden
      data-duty={status}
      className={cn(
        'inline-block size-2 shrink-0 rounded-full ring-2',
        DUTY_DOT[status],
        status !== 'OFF' && 'animate-pulse-dot',
        className,
      )}
    />
  );
}
