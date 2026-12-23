import { formatTashkentDate, useSession } from '@smy/core';
import { ROLES, type Role, type VendorHealth, type VendorUsage } from '@smy/shared';
import {
  Card,
  ErrorState,
  Icon,
  PageBody,
  PageHeader,
  SkeletonCard,
  SkeletonGroup,
  StatCard,
  cn,
} from '@smy/ui';
import { useQuery } from '@tanstack/react-query';
import { Contact, UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { vendorHealthQuery, vendorUsageQuery } from '../api';

const isRole = (r: string): r is Role => (ROLES as readonly string[]).includes(r);

/** "2026-11" → "11.2026". */
const monthLabel = (ym: string) => ym.split('-').reverse().join('.');

function OrdersChart({ data }: { data: VendorUsage['ordersByMonth'] }) {
  const { t } = useTranslation();
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-1">{t('smy.ordersByMonth')}</h2>
      <ul className="flex flex-col gap-2.5">
        {data.map((d) => (
          <li key={d.month} className="grid grid-cols-[4.5rem_1fr_3.5rem] items-center gap-3">
            <span className="text-sm text-3 tabular-nums">{monthLabel(d.month)}</span>
            <span className="h-3 overflow-hidden rounded-full bg-surface-2" aria-hidden>
              <span
                className="block h-full rounded-full bg-primary"
                style={{ width: `${String(Math.round((d.count / max) * 100))}%` }}
              />
            </span>
            <span className="text-right font-semibold text-1 tabular-nums">{d.count}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function HealthCard({ health }: { health: VendorHealth }) {
  const { t } = useTranslation();
  const hours = Math.floor(health.uptimeSec / 3600);
  const rows: [string, string, boolean?][] = [
    [t('smy.version'), health.version],
    [
      t('smy.uptime'),
      `${t('smy.hours', { count: hours })} · ${formatTashkentDate(health.startedAt)}`,
    ],
    [t('smy.database'), health.db === 'ok' ? t('smy.dbOk') : t('smy.dbError'), health.db !== 'ok'],
    [t('smy.errors24h'), String(health.errors24h), health.errors24h > 0],
    [t('smy.lastMigration'), health.lastMigration ?? '—'],
  ];
  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-1">{t('smy.health')}</h2>
      <dl className="divide-y divide-border">
        {rows.map(([k, v, bad]) => (
          <div key={k} className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-sm text-3">{k}</dt>
            <dd className={cn('font-semibold tabular-nums', bad ? 'text-danger' : 'text-1')}>
              {v}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/** SMY Control → Statistika: faqat sonlar, summalarsiz (CLAUDE.md §16, docs/09 §7). */
export function UsagePage() {
  const { t } = useTranslation();
  const session = useSession();
  const usage = useQuery(vendorUsageQuery(session));
  const health = useQuery(vendorHealthQuery(session));

  return (
    <>
      <PageHeader title={t('nav.usage')} />
      <PageBody className="flex max-w-4xl flex-col gap-6">
        {usage.isPending ? (
          <SkeletonGroup className="grid gap-4 sm:grid-cols-3">
            <SkeletonCard className="h-28" />
            <SkeletonCard className="h-28" />
            <SkeletonCard className="h-28" />
          </SkeletonGroup>
        ) : usage.isError ? (
          <ErrorState
            title={t('license.loadError')}
            onRetry={() => void usage.refetch()}
            retrying={usage.isFetching}
          />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard
                label={t('smy.shops')}
                value={usage.data.shops}
                icon={<Icon.DealerShop aria-hidden />}
              />
              <StatCard
                label={t('smy.agents')}
                value={usage.data.agents}
                icon={<Contact aria-hidden />}
              />
              <StatCard
                label={t('smy.activeUsers')}
                value={usage.data.activeUsers30d}
                icon={<UsersRound aria-hidden />}
              />
            </div>
            <OrdersChart data={usage.data.ordersByMonth} />
            <Card padding="lg" className="flex flex-col gap-3">
              <h2 className="text-lg font-semibold text-1">{t('smy.usersByRole')}</h2>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {Object.entries(usage.data.usersByRole).map(([role, n]) => (
                  <div key={role} className="rounded-md bg-surface-2 px-3 py-2.5">
                    <dt className="text-sm text-3">{isRole(role) ? t(`roles.${role}`) : role}</dt>
                    <dd className="text-xl font-bold text-1 tabular-nums">{n}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </>
        )}
        {health.isPending ? (
          <SkeletonGroup>
            <SkeletonCard className="h-56" />
          </SkeletonGroup>
        ) : health.isError ? (
          <ErrorState
            title={t('license.loadError')}
            onRetry={() => void health.refetch()}
            retrying={health.isFetching}
          />
        ) : (
          <HealthCard health={health.data} />
        )}
      </PageBody>
    </>
  );
}
