import { DEBT_FILTERS, formatUzPhone, type DebtFilter, type DebtorRow } from '@smy/shared';
import {
  Chip,
  EmptyState,
  ErrorState,
  Input,
  Money,
  PageBody,
  PageHeader,
  Skeleton,
  cn,
} from '@smy/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ChevronRight, HandCoins, Search, TriangleAlert } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/messages';
import { useAuth } from '../auth/context';
import { debtListQuery, fmtDay } from './api';

/** B83: muddatiga shuncha yoki kamroq kun qolsa — qizil ogohlantirish. */
const DUE_SOON_DAYS = 3;

/** B57: qarzdorlar ro'yxati — magazin, egasi, qarz, to'lov muddati. */
export function DebtsPage() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const [filter, setFilter] = useState<DebtFilter>('all');
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search);
  const list = useQuery(debtListQuery(session, filter, q));

  let body;
  if (list.isPending) {
    body = (
      <div className="grid gap-2" aria-busy="true">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-[76px] w-full" />
        ))}
      </div>
    );
  } else if (list.isError) {
    body = (
      <ErrorState
        title={t('debts.loadError')}
        description={errorMessage(t, list.error)}
        onRetry={() => void list.refetch()}
        retrying={list.isFetching}
      />
    );
  } else if (list.data.items.length === 0) {
    body = (
      <EmptyState
        icon={<HandCoins aria-hidden />}
        title={q.trim() || filter !== 'all' ? t('debts.emptyFiltered') : t('debts.emptyTitle')}
        description={q.trim() || filter !== 'all' ? undefined : t('debts.emptyText')}
      />
    );
  } else {
    body = (
      <ul className="flex flex-col gap-2" aria-label={t('debts.listLabel')}>
        {list.data.items.map((row) => (
          <DebtorItem key={row.shopId} row={row} />
        ))}
      </ul>
    );
  }

  return (
    <>
      <PageHeader title={t('debts.title')} />
      <PageBody className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-4">
        <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2" aria-live="polite">
          <SummaryTile
            label={t('debts.total')}
            value={list.data?.totalDebt}
            hint={list.data ? t('debts.shopsCount', { count: list.data.count }) : undefined}
          />
          <SummaryTile label={t('debts.overdueTotal')} value={list.data?.overdueDebt} danger />
        </div>

        <div className="flex flex-col gap-2">
          <Input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
            }}
            placeholder={t('debts.search')}
            aria-label={t('debts.search')}
            iconLeft={<Search aria-hidden className="size-4" />}
          />
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('debts.filter')}>
            {DEBT_FILTERS.map((f) => (
              <Chip
                key={f}
                selected={filter === f}
                onSelectedChange={() => {
                  setFilter(f);
                }}
              >
                {t(`debts.filters.${f}`)}
              </Chip>
            ))}
          </div>
        </div>

        {body}
      </PageBody>
    </>
  );
}

function SummaryTile({
  label,
  value,
  hint,
  danger = false,
}: {
  label: string;
  value: number | undefined;
  hint?: string | undefined;
  danger?: boolean;
}) {
  return (
    <div
      className={cn(
        'min-w-0 rounded-lg border border-border bg-surface p-3',
        danger && value ? 'border-danger/40 bg-danger-soft/40' : '',
      )}
    >
      <p className="text-xs text-2">{label}</p>
      {value === undefined ? (
        <Skeleton className="mt-1 h-6 w-2/3" />
      ) : (
        <Money
          value={value}
          className={cn('mt-0.5 block text-[17px] font-bold', danger && value ? 'text-danger' : '')}
        />
      )}
      {hint ? <p className="mt-0.5 text-xs text-3">{hint}</p> : null}
    </div>
  );
}

/** Muddat belgisi: o'tib ketgan yoki yaqin (≤ 3 kun) — qizil ogohlantirish (B83). */
export function DueChip({
  dueOn,
  daysLeft,
  overdue,
}: {
  dueOn: string | null;
  daysLeft: number | null;
  overdue: boolean;
}) {
  const { t } = useTranslation();
  if (!dueOn || daysLeft === null) return null;
  let text;
  if (overdue) text = t('debts.overdueDays', { count: -daysLeft });
  else if (daysLeft === 0) text = t('debts.dueToday');
  else text = t('debts.daysLeft', { count: daysLeft });
  const soon = !overdue && daysLeft <= DUE_SOON_DAYS;
  return (
    <span
      data-testid="due-chip"
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
        overdue && 'bg-danger text-on-primary shadow-sm',
        soon && 'bg-danger-soft text-danger ring-1 ring-danger/40',
        !overdue && !soon && 'bg-surface-2 text-2',
      )}
    >
      {overdue || soon ? <TriangleAlert aria-hidden className="size-3.5 shrink-0" /> : null}
      {fmtDay(dueOn)} · {text}
    </span>
  );
}

function DebtorItem({ row }: { row: DebtorRow }) {
  const { t } = useTranslation();
  return (
    <li data-debtor={row.shopId}>
      <Link
        to="/debts/$shopId"
        params={{ shopId: row.shopId }}
        className={cn(
          'flex min-h-[64px] items-center gap-3 rounded-lg border border-border bg-surface p-3 transition-colors hover:bg-surface-2 focus-visible:shadow-ring focus-visible:outline-none',
          (row.overdue || (row.daysLeft !== null && row.daysLeft <= DUE_SOON_DAYS)) &&
            'border-danger/40',
        )}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-1">{row.shopName}</p>
          <p className="truncate text-sm text-2">
            {row.ownerName}
            {row.phone ? ` · ${formatUzPhone(row.phone)}` : ''}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <DueChip dueOn={row.dueOn} daysLeft={row.daysLeft} overdue={row.overdue} />
            {row.openCount > 1 ? (
              <span className="text-xs text-3">
                {t('debts.ordersCount', { count: row.openCount })}
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Money value={row.debt} className="text-[15px] font-bold text-danger" />
          <ChevronRight aria-hidden className="size-4 text-3" />
        </div>
      </Link>
    </li>
  );
}
