import { invoiceListSchema, type InvoiceListItem } from '@smy/shared';
import {
  Button,
  EmptyState,
  ErrorState,
  Icon,
  Input,
  Money,
  PageBody,
  PageHeader,
  Skeleton,
  StatusBadge,
} from '@smy/ui';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ChevronRight, FileText, Search, X } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/messages';
import { useAuth } from '../auth/context';
import { InvoiceSheet } from '../receipt/InvoiceSheet';

const DATE_TIME = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Tashkent',
});

/** Reestr (zavod direktori uchun) — faqat rahbariyat. */
const REGISTER_ROLES = new Set(['ADMIN', 'MANAGER', 'ACCOUNTANT', 'OWNER']);

/**
 * B77: Nakladnoylar — har buyurtmaning o'zgarmas tartib raqami (1, 2, 3 ...).
 * Raqam terilsa — o'sha nakladnoy chiqadi; magazin nomi bilan ham qidiriladi.
 * Bosilsa — nakladnoy (PDF, printer, rasm). Admin, agent, ombor, kuryer — bitta sahifa.
 */
export function InvoicesPage() {
  const { t } = useTranslation();
  const { session, user } = useAuth();
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search.trim());
  const [open, setOpen] = useState<InvoiceListItem | null>(null);

  const list = useInfiniteQuery({
    queryKey: ['invoices', q],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (pageParam > 0) params.set('before', String(pageParam));
      const qs = params.toString();
      return session.request(`/invoices${qs ? `?${qs}` : ''}`, invoiceListSchema, { signal });
    },
    getNextPageParam: (last) => last.next ?? undefined,
  });
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  let body;
  if (list.isPending) {
    body = (
      <div className="grid gap-2" aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-[76px] w-full" />
        ))}
      </div>
    );
  } else if (list.isError) {
    body = (
      <ErrorState
        title={t('invoices.loadError')}
        description={errorMessage(t, list.error)}
        retryLabel={t('common.retry')}
        onRetry={() => void list.refetch()}
        retrying={list.isFetching}
      />
    );
  } else if (items.length === 0) {
    body = (
      <EmptyState
        icon={<Icon.SetInvoice aria-hidden />}
        title={q ? t('invoices.notFound', { q }) : t('invoices.emptyTitle')}
        description={q ? t('invoices.notFoundHint') : t('invoices.emptyText')}
      />
    );
  } else {
    body = (
      <>
        <ul className="flex flex-col gap-2" aria-label={t('invoices.title')}>
          {items.map((it) => (
            <li key={it.orderId}>
              <button
                type="button"
                data-testid="invoice-row"
                onClick={() => {
                  setOpen(it);
                }}
                className="flex w-full min-w-0 items-center gap-3 rounded-lg border border-border bg-surface p-3 text-left shadow-xs transition-colors hover:bg-surface-2 focus-visible:shadow-ring focus-visible:outline-none"
              >
                <span className="grid min-w-14 shrink-0 place-items-center rounded-md bg-primary-soft px-2 py-1.5 text-primary">
                  <span className="text-[10px] leading-none font-semibold uppercase">
                    {t('invoices.no')}
                  </span>
                  <span className="font-display text-lg leading-tight font-extrabold tabular-nums">
                    {it.invoiceNo}
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{it.shopName}</span>
                  <span className="block truncate text-xs text-3 tabular-nums">
                    {DATE_TIME.format(new Date(it.createdAt))} ·{' '}
                    {t('units.packs', { count: it.packs })}
                    {it.agentName ? ` · ${it.agentName}` : ''}
                  </span>
                  <StatusBadge status={it.status} size="sm" className="mt-1" />
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <Money value={it.total} className="text-sm font-bold" />
                  <ChevronRight aria-hidden className="size-4 text-3" />
                </span>
              </button>
            </li>
          ))}
        </ul>
        {list.hasNextPage ? (
          <Button
            variant="secondary"
            loading={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            {t('invoices.more')}
          </Button>
        ) : null}
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('invoices.title')} />
      <PageBody className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-3">
        <Input
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label={t('invoices.searchLabel')}
          placeholder={t('invoices.search')}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
          }}
          iconLeft={<Search aria-hidden className="size-5" />}
          iconRight={
            search ? (
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => {
                  setSearch('');
                }}
                className="relative grid size-8 place-items-center rounded-full text-3 after:absolute after:-inset-1.5 after:content-[''] hover:bg-surface-2 hover:text-1"
              >
                <X aria-hidden className="size-4.5" />
              </button>
            ) : undefined
          }
        />
        {user && REGISTER_ROLES.has(user.role) ? (
          <Link
            to="/invoices/register"
            className="flex min-h-12 items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2 font-semibold shadow-xs hover:bg-surface-2 focus-visible:shadow-ring focus-visible:outline-none"
          >
            <FileText aria-hidden className="size-5 text-primary" />
            <span className="min-w-0 flex-1">
              <span className="block">{t('invoices.register')}</span>
              <span className="block text-xs font-normal text-3">{t('invoices.registerHint')}</span>
            </span>
            <ChevronRight aria-hidden className="size-4 text-3" />
          </Link>
        ) : null}
        {body}
      </PageBody>
      {open ? (
        <InvoiceSheet
          orderId={open.orderId}
          number={String(open.invoiceNo)}
          onClose={() => {
            setOpen(null);
          }}
        />
      ) : null}
    </>
  );
}
