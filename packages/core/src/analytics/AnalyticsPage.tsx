import {
  ANALYTICS_PERIODS,
  analyticsSchema,
  formatMoneyShort,
  type Analytics,
  type AnalyticsPeriod,
} from '@smy/shared';
import {
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  Money,
  PageBody,
  PageHeader,
  ProductArt,
  SegmentedControl,
  Skeleton,
  StatCard,
  UserAvatar,
} from '@smy/ui';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import {
  ArrowLeft,
  ChartNoAxesCombined,
  Package,
  Receipt,
  ShoppingBag,
  Store,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/messages';
import { useAuth } from '../auth/context';
import { useCatalogFormat } from '../catalog';

const DAY = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'UTC',
});
const DATE = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'Asia/Tashkent',
});
const dayLabel = (iso: string) => DAY.format(new Date(`${iso}T00:00:00Z`));

/** 1–3 o'rin — oltin, kumush, bronza (tokenlar). */
const RANK_CLASS = [
  'bg-warning text-on-primary',
  'bg-surface-3 text-1',
  'bg-juice-apelsin text-on-primary',
] as const;

function Rank({ n }: { n: number }) {
  const { t } = useTranslation();
  return (
    <span
      aria-label={t('analytics.rank', { n })}
      className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold tabular-nums ${
        RANK_CLASS[n - 1] ?? 'bg-surface-2 text-2'
      }`}
    >
      {n}
    </span>
  );
}

/** Nisbiy chiziq (eng kattasiga nisbatan). */
function Bar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.max(3, Math.round((value / max) * 100)) : 0;
  return (
    <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2">
      <span className="block h-full rounded-full bg-primary" style={{ width: `${String(pct)}%` }} />
    </span>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="flex min-w-0 flex-col gap-3">
      <h2 className="font-heading text-md font-bold">{title}</h2>
      {children}
    </Card>
  );
}

function Row({
  label,
  children,
  strong,
}: {
  label: string;
  children: ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-3 border-b border-border/60 last:border-0">
      <dt className={strong ? 'font-semibold' : 'text-2'}>{label}</dt>
      <dd className={`text-right tabular-nums ${strong ? 'font-bold' : 'font-semibold'}`}>
        {children}
      </dd>
    </div>
  );
}

function Hero({ a }: { a: Analytics }) {
  const { t } = useTranslation();
  const prev = a.sales.prevAmount;
  const delta = prev > 0 ? Math.round(((a.sales.amount - prev) / prev) * 100) : null;
  const up = delta === null || delta >= 0;
  const trend = a.days.map((d) => d.amount);
  const max = Math.max(1, ...trend);
  return (
    <div
      data-testid="analytics-hero"
      className="relative overflow-hidden rounded-xl bg-linear-to-br from-primary via-info to-juice-olma p-5 text-on-primary shadow-md"
    >
      <ChartNoAxesCombined
        aria-hidden
        className="pointer-events-none absolute -right-4 -bottom-6 size-36 opacity-15"
      />
      <p className="text-sm font-semibold opacity-90">{t('analytics.revenue')}</p>
      <p className="mt-1 font-display text-[clamp(1.75rem,8vw,2.5rem)] leading-tight font-extrabold break-words">
        <Money value={a.sales.amount} />
      </p>
      {delta !== null ? (
        <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
          {up ? (
            <TrendingUp aria-hidden className="size-4" />
          ) : (
            <TrendingDown aria-hidden className="size-4" />
          )}
          <span className="tabular-nums">
            {up ? '+' : ''}
            {delta}%
          </span>
          <span className="font-normal opacity-85">{t('analytics.vsPrev')}</span>
        </p>
      ) : null}
      {trend.length > 1 ? (
        <ol aria-hidden className="relative mt-4 flex h-12 items-end gap-0.5">
          {trend.map((v, i) => (
            <li
              key={a.days[i]?.date ?? i}
              className="min-w-0 flex-1 rounded-t-sm bg-on-primary/80"
              style={{ height: `${String(Math.max(4, Math.round((v / max) * 100)))}%` }}
            />
          ))}
        </ol>
      ) : null}
    </div>
  );
}

function Body({ a }: { a: Analytics }) {
  const { t } = useTranslation();
  const f = useCatalogFormat();
  const unpaid = Math.max(0, a.sales.amount - a.money.collected);
  const share = a.sales.amount > 0 ? Math.round((a.money.collected / a.sales.amount) * 100) : 0;
  const maxDay = Math.max(1, ...a.days.map((d) => d.amount));
  const topPacks = a.products[0]?.packs ?? 0;
  const topShop = a.shops[0]?.amount ?? 0;
  const topAgent = a.agents[0]?.amount ?? 0;

  return (
    <>
      <Hero a={a} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          label={t('analytics.orders')}
          value={String(a.sales.orders)}
          icon={<ShoppingBag aria-hidden />}
          tone="primary"
        />
        <StatCard
          label={t('analytics.avgOrder')}
          value={formatMoneyShort(a.sales.avgOrder)}
          icon={<Receipt aria-hidden />}
          tone="done"
        />
        <StatCard
          label={t('analytics.packs')}
          value={String(a.sales.packs)}
          icon={<Package aria-hidden />}
          tone="picking"
        />
        <StatCard
          label={t('analytics.shops')}
          value={String(a.sales.shops)}
          icon={<Store aria-hidden />}
          tone="confirmed"
        />
      </div>

      <Section title={t('analytics.finance')}>
        <div>
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="text-2">{t('analytics.collectedShare')}</span>
            <span className="font-bold tabular-nums">{share}%</span>
          </div>
          <span
            aria-hidden
            className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-surface-2"
          >
            <span
              className="block h-full rounded-full bg-success"
              style={{ width: `${String(share)}%` }}
            />
          </span>
        </div>
        <dl data-testid="analytics-finance" className="flex flex-col text-sm">
          <Row label={t('analytics.subtotal')}>
            <Money value={a.sales.subtotal} />
          </Row>
          {a.sales.discount > 0 ? (
            <Row label={t('analytics.discount')}>
              <span className="text-danger">
                −<Money value={a.sales.discount} />
              </span>
            </Row>
          ) : null}
          <Row label={t('analytics.revenue')} strong>
            <Money value={a.sales.amount} />
          </Row>
          {a.sales.bonusPacks > 0 ? (
            <Row label={t('analytics.bonus')}>
              {t('units.packs', { count: a.sales.bonusPacks })}
            </Row>
          ) : null}
          <Row label={t('analytics.delivered')}>
            <Money value={a.money.delivered} />
          </Row>
          <Row label={t('analytics.collected')}>
            <span className="text-success">
              <Money value={a.money.collected} />
            </span>
          </Row>
          <Row label={t('analytics.unpaid')}>
            <span className={unpaid > 0 ? 'text-warning' : undefined}>
              <Money value={unpaid} />
            </span>
          </Row>
          <Row label={t('analytics.outstanding')} strong>
            <span className={a.money.outstanding > 0 ? 'text-danger' : undefined}>
              <Money value={a.money.outstanding} />
            </span>
          </Row>
          {a.money.cancelled > 0 ? (
            <Row label={t('analytics.cancelled')}>{a.money.cancelled}</Row>
          ) : null}
        </dl>
      </Section>

      {a.days.length > 1 ? (
        <Section title={t('analytics.byDay')}>
          <ol className="flex h-36 items-end gap-1" aria-label={t('analytics.byDay')}>
            {a.days.map((d) => (
              <li
                key={d.date}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
              >
                <span
                  className="w-full rounded-t-sm bg-primary"
                  style={{
                    height: `${String(Math.max(2, Math.round((d.amount / maxDay) * 100)))}%`,
                  }}
                  title={`${dayLabel(d.date)}: ${formatMoneyShort(d.amount)}`}
                />
                <span className="sr-only">
                  {dayLabel(d.date)}: {d.orders}, {formatMoneyShort(d.amount)}
                </span>
                {a.days.length <= 7 ? (
                  <span aria-hidden className="text-[11px] text-3 tabular-nums">
                    {dayLabel(d.date)}
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </Section>
      ) : null}

      {a.products.length > 0 ? (
        <Section title={t('analytics.topProducts')}>
          <ol className="flex flex-col gap-3" data-testid="analytics-products">
            {a.products.map((p, i) => (
              <li key={p.id} className="flex min-w-0 items-center gap-3">
                <Rank n={i + 1} />
                <ProductArt
                  src={p.imageUrl}
                  alt=""
                  flavor={p.flavor}
                  size="sm"
                  fit="contain"
                  className="shrink-0"
                />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 leading-snug font-semibold">{f.name(p.name)}</span>
                  <span className="block truncate text-xs text-3">
                    {f.volume(p.volumeMl, p.measureUnit)} · {t('units.packs', { count: p.packs })}
                  </span>
                  <Bar value={p.packs} max={topPacks} />
                </span>
                <Money value={p.amount} short className="shrink-0 text-sm font-bold" />
              </li>
            ))}
          </ol>
        </Section>
      ) : null}

      {a.shops.length > 0 ? (
        <Section title={t('analytics.topShops')}>
          <ol className="flex flex-col gap-3" data-testid="analytics-shops">
            {a.shops.map((s, i) => (
              <li key={s.id} className="flex min-w-0 items-center gap-3">
                <Rank n={i + 1} />
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary">
                  <Store aria-hidden className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{s.name}</span>
                  <span className="block truncate text-xs text-3">
                    {t('analytics.ordersCount', { count: s.orders })}
                    {s.lastAt
                      ? ` · ${t('analytics.lastOrder', { date: DATE.format(new Date(s.lastAt)) })}`
                      : ''}
                  </span>
                  <Bar value={s.amount} max={topShop} />
                </span>
                <Money value={s.amount} short className="shrink-0 text-sm font-bold" />
              </li>
            ))}
          </ol>
        </Section>
      ) : null}

      {a.agents.length > 0 ? (
        <Section title={t('analytics.topAgents')}>
          <ol className="flex flex-col gap-3" data-testid="analytics-agents">
            {a.agents.map((g, i) => (
              <li key={g.id} className="flex min-w-0 items-center gap-3">
                <Rank n={i + 1} />
                <UserAvatar name={g.name} className="size-10 shrink-0 text-sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{g.name}</span>
                  <span className="block truncate text-xs text-3">
                    {t('analytics.ordersCount', { count: g.orders })}
                  </span>
                  <Bar value={g.amount} max={topAgent} />
                </span>
                <Money value={g.amount} short className="shrink-0 text-sm font-bold" />
              </li>
            ))}
          </ol>
        </Section>
      ) : null}
    </>
  );
}

/**
 * B80: Analitika — moliya hisob-kitobi, kunlik savdo, eng ko'p sotilgan mahsulotlar (rasm bilan),
 * eng faol magazinlar (rahbariyatga — agentlar ham). Agent — faqat o'z savdosi (server tekshiradi).
 */
export function AnalyticsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { session } = useAuth();
  const [period, setPeriod] = useState<AnalyticsPeriod>('week');
  const q = useQuery({
    queryKey: ['analytics', period],
    queryFn: ({ signal }) =>
      session.request(`/analytics?period=${period}`, analyticsSchema, { signal }),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  let body;
  if (q.isPending) {
    body = (
      <div className="flex flex-col gap-3" aria-busy="true">
        <Skeleton className="h-44 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  } else if (q.isError) {
    body = (
      <ErrorState
        title={t('analytics.loadError')}
        description={errorMessage(t, q.error)}
        retryLabel={t('common.retry')}
        retrying={q.isFetching}
        onRetry={() => void q.refetch()}
      />
    );
  } else if (q.data.sales.orders === 0 && q.data.money.outstanding === 0) {
    body = (
      <EmptyState
        icon={<ChartNoAxesCombined aria-hidden />}
        title={t('analytics.emptyTitle')}
        description={t('analytics.emptyText')}
      />
    );
  } else {
    body = <Body a={q.data} />;
  }

  return (
    <>
      <PageHeader
        leading={
          <IconButton
            variant="ghost"
            label={t('common.back')}
            icon={<ArrowLeft aria-hidden className="size-5" />}
            onClick={() => {
              if (window.history.length > 1) window.history.back();
              else void navigate({ to: '/' });
            }}
          />
        }
        title={t('analytics.title')}
      />
      <PageBody className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-3 pb-6">
        <SegmentedControl
          aria-label={t('analytics.period')}
          fullWidth
          value={period}
          onValueChange={(v) => {
            const p = ANALYTICS_PERIODS.find((x) => x === v);
            if (p) setPeriod(p);
          }}
          items={ANALYTICS_PERIODS.map((p) => ({ value: p, label: t(`analytics.periods.${p}`) }))}
        />
        {body}
      </PageBody>
    </>
  );
}
