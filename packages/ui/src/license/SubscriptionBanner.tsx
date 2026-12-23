import { CalendarClock, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface SubscriptionBannerProps {
  /** EXPIRING — sariq (warning), GRACE — qizil (danger). docs/09 §2. */
  tone: 'warning' | 'danger';
  title: ReactNode;
  description?: ReactNode;
  /** Masalan: "Batafsil" havolasi (Admin → Obuna). */
  action?: ReactNode;
  className?: string;
}

/** Obuna ogohlantirishi — faqat ADMIN/OWNER ko'radi; ish jarayonini to'smaydi (sahifa tepasida). */
export function SubscriptionBanner({
  tone,
  title,
  description,
  action,
  className,
}: SubscriptionBannerProps) {
  const Icon = tone === 'danger' ? TriangleAlert : CalendarClock;
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      data-tone={tone}
      className={cn(
        'flex items-start gap-3 rounded-lg border px-4 py-3 text-sm sm:items-center',
        tone === 'danger'
          ? 'border-danger/30 bg-danger-soft text-danger'
          : 'border-warning/30 bg-warning-soft text-warning',
        className,
      )}
    >
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0 sm:mt-0" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        {description ? <p className="mt-0.5 opacity-90">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
