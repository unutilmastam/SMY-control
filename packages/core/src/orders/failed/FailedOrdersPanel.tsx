import { formatMoney } from '@smy/shared';
import { Card, ErrorState, Skeleton } from '@smy/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ChevronRight, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSession } from '../../auth/context';
import { failedOrdersQuery, formatDay, formatFailAt } from './api';
import { useFailReasonLabel } from './FailureCard';

/**
 * B100: "Yetkazilmaganlar" — admin buyurtmalar sahifasi va agent "Buyurtmalarim" tepasida.
 * Bo'sh bo'lsa ko'rinmaydi (sahifaning o'z bo'sh holati bor).
 */
export function FailedOrdersPanel() {
  const { t } = useTranslation();
  const session = useSession();
  const q = useQuery(failedOrdersQuery(session));
  const label = useFailReasonLabel();
  if (q.isPending) return <Skeleton className="h-24 rounded-lg" />;
  if (q.isError) {
    return (
      <ErrorState
        title={t('failed.loadError')}
        retryLabel={t('common.retry')}
        retrying={q.isFetching}
        onRetry={() => void q.refetch()}
      />
    );
  }
  const items = q.data.items;
  if (items.length === 0) return null;
  return (
    <Card padding="none" className="overflow-hidden border-danger/40">
      <h2 className="flex items-center gap-2 bg-danger-soft px-4 py-3 font-heading text-md font-bold text-danger">
        <TriangleAlert aria-hidden className="size-5" />
        {t('failed.listTitle', { count: items.length })}
      </h2>
      <ul className="divide-y divide-border">
        {items.map((o) => (
          <li key={o.id}>
            <Link
              to="/orders/$id"
              params={{ id: o.id }}
              className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-surface-2 focus-visible:shadow-ring focus-visible:outline-none"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-semibold text-1">{o.shopName}</span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {formatMoney(o.total)}
                  </span>
                </span>
                <span className="text-sm font-semibold text-danger">{label(o.failure)}</span>
                {o.failure.note ? (
                  <span className="truncate text-xs text-2">«{o.failure.note}»</span>
                ) : null}
                <span className="truncate text-xs text-3">
                  {[o.number, o.failure.courierName, formatFailAt(o.failure.at), o.agentName]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <span
                  className={
                    o.failure.rescheduledTo === null
                      ? 'text-xs font-semibold text-warning'
                      : 'text-xs font-semibold text-success'
                  }
                >
                  {o.failure.rescheduledTo === null
                    ? t('failed.notResent')
                    : t('failed.rescheduled', { date: formatDay(o.failure.rescheduledTo) })}
                </span>
              </div>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-3" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
