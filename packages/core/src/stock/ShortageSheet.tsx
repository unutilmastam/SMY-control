import {
  Role,
  SHORTAGE_REPORT_MAX_ITEMS,
  shortageReportListSchema,
  shortageReportSchema,
  type ShortageReport,
  type ShortageReportInput,
} from '@smy/shared';
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Sheet,
  Skeleton,
  Textarea,
  cn,
  toast,
} from '@smy/ui';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, PackageX, Plus, Search, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/messages';
import { useAuth } from '../auth/context';
import type { AuthSession } from '../auth/session';
import { pickUzRuName } from '../catalog';
import { STOCK_KEY, stockQuery } from './api';

/** B52: ombor kamomadi haqida adminga xabar. */
export const shortageQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: [...STOCK_KEY, 'shortage'],
    queryFn: ({ signal }) =>
      session.request('/warehouse/shortage-reports?limit=30', shortageReportListSchema, {
        signal,
      }),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

const SEND_ROLES: readonly string[] = [Role.WAREHOUSE, Role.ADMIN, Role.MANAGER];
const SEEN_ROLES: readonly string[] = [Role.ADMIN, Role.MANAGER];

const timeFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/** Qoldiq ekranidagi tugma + varaq: xabarlar ro'yxati, omborchi — yangi xabar. */
export function ShortageButton() {
  const { t } = useTranslation();
  const { session, user } = useAuth();
  const [open, setOpen] = useState(false);
  const q = useQuery(shortageQuery(session));
  const canSeen = user ? SEEN_ROLES.includes(user.role) : false;
  const unseen = canSeen ? (q.data?.unseen ?? 0) : 0;
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        iconLeft={<PackageX aria-hidden className="size-4" />}
        onClick={() => {
          setOpen(true);
        }}
        aria-label={
          unseen > 0
            ? `${t('shortage.button')} (${t('shortage.unseen', { count: unseen })})`
            : undefined
        }
      >
        {t('shortage.button')}
        {unseen > 0 ? (
          <span
            aria-hidden
            className="ml-1 grid min-w-5 place-items-center rounded-full bg-danger px-1.5 text-xs font-bold text-on-primary tabular-nums"
          >
            {unseen}
          </span>
        ) : null}
      </Button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={t('shortage.title')}
        description={t('shortage.description')}
      >
        <ShortageBody canSeen={canSeen} />
      </Sheet>
    </>
  );
}

function ShortageBody({ canSeen }: { canSeen: boolean }) {
  const { t } = useTranslation();
  const { session, user } = useAuth();
  const q = useQuery(shortageQuery(session));
  const canSend = user ? SEND_ROLES.includes(user.role) : false;
  const [composing, setComposing] = useState(false);

  let list;
  if (q.isPending) {
    list = (
      <div className="grid gap-2" aria-busy="true">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    );
  } else if (q.isError) {
    list = (
      <ErrorState
        title={t('shortage.loadError')}
        description={errorMessage(t, q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
      />
    );
  } else if (q.data.items.length === 0) {
    list = (
      <EmptyState
        icon={<PackageX aria-hidden />}
        title={t('shortage.emptyTitle')}
        description={t('shortage.emptyText')}
      />
    );
  } else {
    list = (
      <ul className="grid gap-2" aria-label={t('shortage.listLabel')}>
        {q.data.items.map((r) => (
          <ReportCard key={r.id} report={r} canSeen={canSeen} />
        ))}
      </ul>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-2">
      {canSend ? (
        composing ? (
          <ShortageForm
            onDone={() => {
              setComposing(false);
            }}
          />
        ) : (
          <Button
            iconLeft={<Plus aria-hidden className="size-4" />}
            onClick={() => {
              setComposing(true);
            }}
          >
            {t('shortage.new')}
          </Button>
        )
      ) : null}
      {list}
    </div>
  );
}

function ReportCard({ report, canSeen }: { report: ShortageReport; canSeen: boolean }) {
  const { t } = useTranslation();
  const { session } = useAuth();
  const qc = useQueryClient();
  const seen = useMutation({
    mutationFn: () =>
      session.request(
        `/warehouse/shortage-reports/${encodeURIComponent(report.id)}/seen`,
        shortageReportSchema,
        { method: 'POST' },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: shortageQuery(session).queryKey });
    },
    onError: (e) => {
      toast.error(errorMessage(t, e));
    },
  });
  const isNew = report.status === 'NEW';
  return (
    <li
      data-shortage={report.id}
      className={cn(
        'rounded-lg border border-border bg-surface p-3',
        isNew && 'border-warning/60 bg-warning-soft/40',
      )}
    >
      <div className="flex items-start justify-between gap-2 text-xs text-2">
        <span>
          {report.createdByName} · {timeFmt.format(new Date(report.createdAt))}
        </span>
        <span className={cn('font-semibold', isNew ? 'text-warning' : 'text-success')}>
          {isNew ? t('shortage.statusNew') : t('shortage.statusSeen')}
        </span>
      </div>
      {report.items.length ? (
        <ul className="mt-2 grid gap-1 text-sm">
          {report.items.map((i) => (
            <li key={i.productId} className="flex justify-between gap-2">
              <span className="min-w-0 truncate">{i.name}</span>
              <span className="shrink-0 font-semibold tabular-nums">
                {t('shortage.packs', { count: i.qtyPacks })}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {report.note ? (
        <p className="mt-2 rounded-md bg-surface-2 px-2 py-1 text-sm whitespace-pre-line text-1">
          {report.note}
        </p>
      ) : null}
      {!isNew && report.seenByName ? (
        <p className="mt-2 text-xs text-3">
          {t('shortage.seenBy', {
            name: report.seenByName,
            at: report.seenAt ? timeFmt.format(new Date(report.seenAt)) : '',
          })}
        </p>
      ) : null}
      {isNew && canSeen ? (
        <Button
          size="sm"
          variant="secondary"
          className="mt-2"
          loading={seen.isPending}
          iconLeft={<Check aria-hidden className="size-4" />}
          onClick={() => {
            seen.mutate();
          }}
        >
          {t('shortage.markSeen')}
        </Button>
      ) : null}
    </li>
  );
}

interface Line {
  productId: string;
  name: string;
  qty: string;
}

function ShortageForm({ onDone }: { onDone: () => void }) {
  const { t, i18n } = useTranslation();
  const { session } = useAuth();
  const all = useQuery(stockQuery(session, { q: '', low: false }));
  const products = all.data?.items ?? [];
  const qc = useQueryClient();
  const [lines, setLines] = useState<Line[]>([]);
  const [search, setSearch] = useState('');
  const [note, setNote] = useState('');

  const picked = new Set(lines.map((l) => l.productId));
  const needle = search.trim().toLowerCase();
  const found = needle
    ? products
        .filter(
          (p) =>
            !picked.has(p.productId) &&
            (p.name.uz.toLowerCase().includes(needle) || p.name.ru.toLowerCase().includes(needle)),
        )
        .slice(0, 6)
    : [];

  const qtyOk = (v: string) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 100_000;
  const linesOk = lines.every((l) => qtyOk(l.qty));
  const ok = linesOk && (lines.length > 0 || note.trim().length > 0);

  const send = useMutation({
    mutationFn: () => {
      const body: ShortageReportInput = {
        items: lines.map((l) => ({ productId: l.productId, qtyPacks: Number(l.qty) })),
        note: note.trim() || null,
      };
      return session.request('/warehouse/shortage-reports', shortageReportSchema, {
        method: 'POST',
        body,
      });
    },
    onSuccess: () => {
      toast.success(t('shortage.sent'));
      void qc.invalidateQueries({ queryKey: shortageQuery(session).queryKey });
      onDone();
    },
    onError: (e) => {
      toast.error(errorMessage(t, e));
    },
  });

  return (
    <form
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface-2/50 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) send.mutate();
      }}
      noValidate
    >
      <p className="font-semibold text-1">{t('shortage.new')}</p>
      {lines.length < SHORTAGE_REPORT_MAX_ITEMS ? (
        <div>
          <Input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
            }}
            placeholder={t('shortage.searchProduct')}
            aria-label={t('shortage.searchProduct')}
            iconLeft={<Search aria-hidden />}
          />
          {found.length ? (
            <ul className="mt-1 grid gap-1">
              {found.map((p) => (
                <li key={p.productId}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-surface-2 focus-visible:shadow-ring focus-visible:outline-none"
                    onClick={() => {
                      setLines((ls) => [
                        ...ls,
                        {
                          productId: p.productId,
                          name: pickUzRuName(p.name, i18n.language),
                          qty: '1',
                        },
                      ]);
                      setSearch('');
                    }}
                  >
                    <Plus aria-hidden className="size-4 shrink-0 text-primary" />
                    <span className="min-w-0 truncate">{pickUzRuName(p.name, i18n.language)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {lines.length ? (
        <ul className="grid gap-2" aria-label={t('shortage.lines')}>
          {lines.map((l) => (
            <li key={l.productId} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{l.name}</span>
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                aria-label={t('shortage.qtyFor', { name: l.name })}
                value={l.qty}
                onChange={(e) => {
                  const v = e.target.value;
                  setLines((ls) =>
                    ls.map((x) => (x.productId === l.productId ? { ...x, qty: v } : x)),
                  );
                }}
                error={qtyOk(l.qty) ? null : ' '}
                containerClassName="w-24 shrink-0"
              />
              <span className="w-8 shrink-0 text-xs text-3">{t('shortage.packUnit')}</span>
              <IconButton
                label={t('shortage.remove', { name: l.name })}
                icon={<Trash2 aria-hidden />}
                variant="ghost"
                onClick={() => {
                  setLines((ls) => ls.filter((x) => x.productId !== l.productId));
                }}
              />
            </li>
          ))}
        </ul>
      ) : null}
      <Textarea
        label={t('shortage.note')}
        placeholder={t('shortage.notePlaceholder')}
        value={note}
        maxLength={1000}
        rows={3}
        onChange={(e) => {
          setNote(e.target.value);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          loading={send.isPending}
          disabled={!ok}
          iconLeft={<Send aria-hidden className="size-4" />}
        >
          {t('shortage.send')}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          {t('common.cancel')}
        </Button>
      </div>
    </form>
  );
}
