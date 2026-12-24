import { errorMessage, useSession } from '@smy/core';
import type { ActivityItem } from '@smy/shared/control';
import {
  Button,
  Chip,
  EmptyState,
  ErrorState,
  PageBody,
  PageHeader,
  Skeleton,
  SkeletonGroup,
  cn,
} from '@smy/ui';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  CreditCard,
  Download,
  FolderPlus,
  History,
  KeyRound,
  Lock,
  LockOpen,
  LogIn,
  Settings2,
  ShieldCheck,
  UserPen,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { activityQuery } from '../monitor/api';

type Filter = 'all' | 'auth' | 'project' | 'subscription' | 'security';
const FILTERS: readonly Filter[] = ['all', 'auth', 'project', 'subscription', 'security'];

function groupOf(action: string): Exclude<Filter, 'all'> {
  if (action === 'auth.login') return 'auth';
  if (action.startsWith('subscription.')) return 'subscription';
  if (action.startsWith('project.')) return 'project';
  return 'security';
}

const ICONS: Record<string, ReactNode> = {
  'auth.login': <LogIn />,
  'auth.revoke_all': <ShieldCheck />,
  'user.profile': <UserPen />,
  'user.password_reset': <KeyRound />,
  'passkey.create': <ShieldCheck />,
  'passkey.delete': <ShieldCheck />,
  'project.create': <FolderPlus />,
  'subscription.extend': <CreditCard />,
  'subscription.lock': <Lock />,
  'subscription.unlock': <LockOpen />,
};

const timeFmt = new Intl.DateTimeFormat('uz-UZ', {
  timeZone: 'Asia/Tashkent',
  hour: '2-digit',
  minute: '2-digit',
});
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' });

function detailText(item: ActivityItem): string | null {
  const d = item.details;
  if (d && typeof d === 'object' && 'device' in d && typeof d.device === 'string') return d.device;
  return null;
}

function toCsv(rows: readonly ActivityItem[], label: (a: string) => string): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const head = ['Vaqt', 'Amal', 'Loyiha', 'Kim', 'IP', 'Tafsilot'];
  const lines = rows.map((r) =>
    [
      `${dayKey.format(new Date(r.createdAt))} ${timeFmt.format(new Date(r.createdAt))}`,
      label(r.action),
      r.project ?? '',
      r.user ?? '',
      r.ip ?? '',
      detailText(r) ?? '',
    ]
      .map(esc)
      .join(','),
  );
  return '\uFEFF' + [head.map(esc).join(','), ...lines].join('\n');
}

/** S3: faoliyat jurnali — kim, qachon, qayerdan, nima qildi (kirishlar, loyiha va obuna o'zgarishlari). */
export function ActivityPage() {
  const { t, i18n } = useTranslation();
  const session = useSession();
  const [filter, setFilter] = useState<Filter>('all');
  const q = useInfiniteQuery(activityQuery(session));
  const all = useMemo(() => q.data?.pages.flatMap((p) => p.items) ?? [], [q.data]);
  const items = filter === 'all' ? all : all.filter((i) => groupOf(i.action) === filter);
  const label = (a: string): string => {
    const key = `smy.s3.act.${a.replace(/\./g, '_')}`;
    return i18n.exists(key) ? t(key as 'smy.s3.act.auth_login') : a.replace(/[._]/g, ' ');
  };

  const download = () => {
    const blob = new Blob([toCsv(items, label)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smy-faoliyat-${dayKey.format(new Date())}.csv`;
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  };

  let body: ReactNode;
  if (q.isPending) {
    body = (
      <SkeletonGroup className="grid gap-2">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </SkeletonGroup>
    );
  } else if (q.isError) {
    body = (
      <ErrorState
        title={t('smy.s3.activity.loadError')}
        description={errorMessage(t, q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
        retryLabel={t('common.retry')}
      />
    );
  } else if (items.length === 0) {
    body = (
      <EmptyState
        icon={<History aria-hidden />}
        title={t('smy.s3.activity.empty')}
        description={t('smy.s3.activity.emptyText')}
      />
    );
  } else {
    const groups: { day: string; label: string; rows: ActivityItem[] }[] = [];
    for (const it of items) {
      const d = new Date(it.createdAt);
      const k = dayKey.format(d);
      const last = groups[groups.length - 1];
      if (last?.day === k) last.rows.push(it);
      else groups.push({ day: k, label: k.split('-').reverse().join('.'), rows: [it] });
    }
    body = (
      <div className="flex flex-col gap-5">
        {groups.map((g) => (
          <section key={g.day} aria-label={g.label} className="flex flex-col gap-2">
            <h2 className="px-1 text-xs font-semibold tracking-wide text-3 uppercase">{g.label}</h2>
            <ul className="smy-card divide-y divide-border/70 overflow-hidden">
              {g.rows.map((r) => {
                const grp = groupOf(r.action);
                const detail = detailText(r);
                return (
                  <li key={r.id} className="flex items-start gap-3 px-4 py-3">
                    <span
                      aria-hidden
                      className={cn(
                        'mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg [&_svg]:size-4.5',
                        grp === 'auth' && 'bg-info-soft text-info',
                        grp === 'project' && 'bg-primary-soft text-primary',
                        grp === 'subscription' && 'bg-(--smy-ok-soft) text-(--smy-ok-text)',
                        grp === 'security' && 'bg-warning-soft text-warning',
                      )}
                    >
                      {ICONS[r.action] ?? <Settings2 />}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-sm font-semibold text-1">{label(r.action)}</span>
                      <span className="truncate text-xs text-3">
                        {[r.project, r.user, detail, r.ip].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <time
                      dateTime={r.createdAt}
                      className="shrink-0 text-xs text-3 tabular-nums"
                    >
                      {timeFmt.format(new Date(r.createdAt))}
                    </time>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {q.hasNextPage ? (
          <Button
            variant="secondary"
            loading={q.isFetchingNextPage}
            onClick={() => void q.fetchNextPage()}
          >
            {t('smy.s3.activity.more')}
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={t('smy.s3.activity.title')}
        actions={
          items.length > 0 ? (
            <Button
              size="sm"
              variant="secondary"
              iconLeft={<Download aria-hidden />}
              onClick={download}
              aria-label={t('smy.s3.activity.csv')}
            >
              <span className="max-sm:sr-only">CSV</span>
            </Button>
          ) : null
        }
      />
      <PageBody className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <div role="group" aria-label={t('smy.s3.activity.filter')} className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Chip
              key={f}
              selected={filter === f}
              onClick={() => {
                setFilter(f);
              }}
            >
              {t(`smy.s3.activity.f.${f}`)}
            </Chip>
          ))}
        </div>
        {body}
      </PageBody>
    </>
  );
}
