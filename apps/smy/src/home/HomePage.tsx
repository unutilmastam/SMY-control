import { formatTashkentDate, useAuth, useSession } from '@smy/core';
import { formatMoney, formatMoneyShort, type SubscriptionEvent } from '@smy/shared';
import { EmptyState, ErrorState, PageBody, Skeleton, UserAvatar, cn } from '@smy/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  AppWindow,
  ArrowRight,
  ChartNoAxesCombined,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock3,
  Cpu,
  CreditCard,
  Database,
  Globe,
  HardDrive,
  Lock,
  MemoryStick,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  vendorPaymentsQuery,
  vendorPulseQuery,
  vendorRegionQuery,
  vendorSubscriptionQuery,
  vendorSystemQuery,
  vendorUsageQuery,
} from '../api';
import { SmyLogo } from '../brand/SmyLogo';
import { FaceIdPrompt } from '../face/FaceIdCards';
import { MANAGED_APPS, appUsers, appsRunning, formatBytes } from './apps';
import { AppIcon, Card, CardHead, IconTile, Meter, StatusPill, type Tone } from './parts';
import { RevenueChart } from './RevenueChart';
import { REVENUE_PERIODS, revenueBuckets, type RevenuePeriod } from './revenue';
import '../smy.css';

const timeFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});
const shortTimeFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/** Salomlashish: "Assalomu alaykum," + ism, shior, profil belgisi. */
function Greeting() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const name = user?.fullName ?? 'SMY';
  return (
    <header className="smy-rise flex items-center justify-between gap-3 pt-1">
      <div className="flex min-w-0 items-center gap-3">
        <SmyLogo className="size-11 shrink-0 md:hidden" />
        <div className="flex min-w-0 flex-col">
          <h1 className="truncate font-heading text-xl font-bold text-1 sm:text-2xl md:text-[28px]">
            <span className="block text-sm font-medium text-3 md:inline md:text-[length:inherit] md:text-2">
              {t('smy.ui.pro.hello')}{' '}
            </span>
            {name}
          </h1>
          <p className="hidden truncate text-sm text-3 sm:block">{t('smy.ui.pro.slogan')}</p>
        </div>
      </div>
      <Link
        to="/settings"
        aria-label={t('smy.ui.con.profile')}
        className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-full border border-border bg-surface py-1 pr-1 pl-1 shadow-xs transition-shadow hover:shadow-sm focus-visible:outline-2 focus-visible:outline-(--primary) md:pr-4"
      >
        <UserAvatar
          name={name}
          src={user?.avatarUrl ?? null}
          className="size-9 bg-(--smy-neon) text-sm text-(--smy-ink-fg)"
        />
        <span className="hidden max-w-40 truncate text-sm font-semibold text-1 md:block">
          {name}
        </span>
      </Link>
    </header>
  );
}

function Stat({
  tone,
  icon,
  label,
  value,
  note,
  to,
  delay,
}: {
  tone: Tone;
  icon: ReactNode;
  label: string;
  value: ReactNode;
  note: ReactNode;
  to: '/control' | '/subscription' | '/usage';
  delay: number;
}) {
  return (
    <li className="smy-rise" style={{ animationDelay: `${String(delay)}ms` }}>
      <Link
        to={to}
        className="smy-card smy-lift flex h-full min-h-32 flex-col gap-3 p-4 text-1 focus-visible:outline-2 focus-visible:outline-(--primary) sm:p-5"
      >
        <IconTile tone={tone}>{icon}</IconTile>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="truncate text-xs font-medium text-2 sm:text-sm">{label}</span>
          <span className="truncate text-xl font-bold tabular-nums sm:text-2xl">{value}</span>
          <span className="truncate text-xs text-3">{note}</span>
        </span>
      </Link>
    </li>
  );
}

/** 4 ta asosiy ko'rsatkich (faqat haqiqiy ma'lumot). */
function Stats() {
  const { t } = useTranslation();
  const session = useSession();
  const sub = useQuery(vendorSubscriptionQuery(session));
  const pulse = useQuery(vendorPulseQuery(session));
  const region = useQuery(vendorRegionQuery(session));
  if (sub.isPending || pulse.isPending) {
    return (
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-busy>
        {[0, 1, 2, 3].map((i) => (
          <li key={i}>
            <Skeleton className="h-36 rounded-2xl" />
          </li>
        ))}
      </ul>
    );
  }
  if (pulse.isError) {
    return (
      <ErrorState
        title={t('smy.ui.loadError')}
        onRetry={() => void pulse.refetch()}
        retrying={pulse.isFetching}
      />
    );
  }
  const h = pulse.data.health;
  const ok = h.db === 'ok' && h.errors24h === 0;
  const running = sub.data ? appsRunning(sub.data.state) : true;
  const active = running ? MANAGED_APPS.length : 0;
  const c = region.data?.settings.countries;
  const countries = c ? [c.UZ, c.TJ, c.RU].filter(Boolean).length : null;
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat
        delay={0}
        tone="red"
        to="/control"
        icon={<AppWindow aria-hidden />}
        label={t('smy.ui.pro.myApps')}
        value={
          <>
            {active}
            <span className="text-base font-semibold text-3">/{MANAGED_APPS.length}</span>
          </>
        }
        note={t('smy.ui.pro.appsActive', { count: active })}
      />
      <Stat
        delay={60}
        tone="green"
        to="/subscription"
        icon={<Wallet aria-hidden />}
        label={t('smy.ui.pro.monthly')}
        value={sub.data ? `${formatMoneyShort(sub.data.monthlyFee)} so'm` : '—'}
        note={sub.data ? t('smy.ui.pro.daysLeft', { count: Math.max(0, sub.data.daysLeft) }) : '—'}
      />
      <Stat
        delay={120}
        tone="blue"
        to="/usage"
        icon={<ShieldCheck aria-hidden />}
        label={t('smy.ui.pro.security')}
        value={
          <span className={ok ? 'text-(--smy-ok-text)' : 'text-danger'}>
            {ok ? t('smy.ui.pro.secOk') : t('smy.ui.pro.secWarn')}
          </span>
        }
        note={h.db === 'ok' ? t('smy.ui.pro.secNote', { count: h.errors24h }) : t('smy.dbError')}
      />
      <Stat
        delay={180}
        tone="violet"
        to="/control"
        icon={<Globe aria-hidden />}
        label={t('smy.ui.pro.countries')}
        value={
          countries === null ? (
            '—'
          ) : (
            <>
              {countries}
              {c?.OTHER ? <span className="text-base font-semibold text-3">+</span> : null}
            </>
          )
        }
        note={
          region.data
            ? region.data.settings.ipCheck
              ? t('smy.ui.pro.ipOn')
              : t('smy.ui.pro.ipOff')
            : t('smy.ui.pro.countriesNote')
        }
      />
    </ul>
  );
}

/** Daromad dinamikasi — SMY ga tushgan haqiqiy obuna to'lovlari (`/vendor/payments`). */
function Revenue() {
  const { t } = useTranslation();
  const session = useSession();
  const payments = useQuery(vendorPaymentsQuery(session));
  const [period, setPeriod] = useState<RevenuePeriod>('d30');
  const buckets = useMemo(
    () => (payments.data ? revenueBuckets(payments.data.items, period) : []),
    [payments.data, period],
  );
  const total = buckets.at(-1)?.sum ?? 0; // o'sib boruvchi jami — oxirgisi
  const periodLabel = t(`smy.ui.pro.periods.${period}`);
  return (
    <Card className="smy-rise flex flex-col gap-4 lg:col-span-2" labelledBy="smy-rev">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="smy-rev" className="text-base font-bold text-1">
            {t('smy.ui.pro.revenue')}
          </h2>
          <p className="text-xs text-3">{t('smy.ui.pro.revenueTotal')}</p>
          <p className="text-2xl font-bold text-1 tabular-nums">
            {payments.data ? formatMoney(total) : '—'}
          </p>
        </div>
        <div
          role="radiogroup"
          aria-label={t('smy.ui.pro.revenue')}
          className="flex rounded-xl bg-(--surface-3) p-1"
        >
          {REVENUE_PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={period === p}
              onClick={() => {
                setPeriod(p);
              }}
              className={cn(
                'min-h-11 rounded-lg px-3 text-xs font-semibold transition-colors duration-(--dur) focus-visible:outline-2 focus-visible:outline-(--primary) sm:text-sm',
                period === p
                  ? 'bg-(--smy-neon) text-(--smy-ink-fg) shadow-sm'
                  : 'text-2 hover:text-1',
              )}
            >
              {t(`smy.ui.pro.periods.${p}`)}
            </button>
          ))}
        </div>
      </div>
      {payments.isPending ? (
        <Skeleton className="h-52 rounded-xl" />
      ) : payments.isError ? (
        <ErrorState
          title={t('smy.ui.loadError')}
          onRetry={() => void payments.refetch()}
          retrying={payments.isFetching}
        />
      ) : total === 0 ? (
        <EmptyState
          icon={<ChartNoAxesCombined aria-hidden />}
          title={t('smy.ui.pro.revenueEmpty')}
        />
      ) : (
        <RevenueChart
          key={period}
          buckets={buckets}
          period={period}
          label={t('smy.ui.pro.revenueChart', { period: periodLabel, sum: formatMoney(total) })}
        />
      )}
    </Card>
  );
}

const EVENT_TONE: Record<SubscriptionEvent['type'], Tone> = {
  EXTENDED: 'green',
  REACTIVATED: 'green',
  UNLOCKED: 'green',
  FEE_CHANGED: 'blue',
  EXPIRING: 'orange',
  GRACE: 'orange',
  SUSPENDED: 'red',
  LOCKED: 'red',
  TAMPER_DETECTED: 'red',
};
const EVENT_ICON: Record<SubscriptionEvent['type'], ReactNode> = {
  EXTENDED: <CircleCheck aria-hidden />,
  REACTIVATED: <RefreshCw aria-hidden />,
  UNLOCKED: <ShieldCheck aria-hidden />,
  FEE_CHANGED: <CreditCard aria-hidden />,
  EXPIRING: <Clock3 aria-hidden />,
  GRACE: <Clock3 aria-hidden />,
  SUSPENDED: <CircleAlert aria-hidden />,
  LOCKED: <Lock aria-hidden />,
  TAMPER_DETECTED: <CircleAlert aria-hidden />,
};

/** So'nggi faoliyat: server ishga tushgani + obuna hodisalari (haqiqiy yozuvlar). */
function Activity() {
  const { t } = useTranslation();
  const session = useSession();
  const sub = useQuery(vendorSubscriptionQuery(session));
  const pulse = useQuery(vendorPulseQuery(session));
  const h = pulse.data?.health;
  return (
    <Card className="smy-rise flex flex-col gap-3" labelledBy="smy-act">
      <CardHead
        id="smy-act"
        title={t('smy.ui.pro.activity')}
        action={
          <Link
            to="/subscription"
            className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-link hover:underline focus-visible:outline-2 focus-visible:outline-(--primary)"
          >
            {t('smy.ui.pro.all')}
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        }
      />
      {sub.isPending ? (
        <Skeleton className="h-48 rounded-xl" />
      ) : sub.isError ? (
        <ErrorState
          title={t('smy.ui.loadError')}
          onRetry={() => void sub.refetch()}
          retrying={sub.isFetching}
        />
      ) : sub.data.events.length === 0 && !h ? (
        <EmptyState icon={<ScrollText aria-hidden />} title={t('smy.ui.con.journalEmpty')} />
      ) : (
        <ol className="flex flex-col">
          {sub.data.events.slice(0, 5).map((e) => (
            <li
              key={e.id}
              className="flex items-center gap-3 border-b border-divider py-2.5 last:border-0"
            >
              <IconTile tone={EVENT_TONE[e.type]} size="sm">
                {EVENT_ICON[e.type]}
              </IconTile>
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-1">
                {t(`smy.eventTypes.${e.type}`)}
              </span>
              <time className="shrink-0 text-xs text-3 tabular-nums" dateTime={e.createdAt}>
                {shortTimeFmt.format(new Date(e.createdAt))}
              </time>
            </li>
          ))}
          {h ? (
            <li className="flex items-center gap-3 py-2.5">
              <IconTile tone="blue" size="sm">
                <RefreshCw aria-hidden />
              </IconTile>
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-1">
                {t('smy.ui.pro.bootEvent')}
              </span>
              <time className="shrink-0 text-xs text-3 tabular-nums" dateTime={h.startedAt}>
                {shortTimeFmt.format(new Date(h.startedAt))}
              </time>
            </li>
          ) : null}
        </ol>
      )}
    </Card>
  );
}

/** Qora "premium" banner: xavfsizlik shiori va boshqaruvga havola. */
function Hero() {
  const { t } = useTranslation();
  return (
    <section className="smy-rise relative flex flex-col items-start gap-4 overflow-hidden rounded-2xl bg-(--smy-ink) p-5 text-(--smy-ink-fg) shadow-md sm:flex-row sm:items-center sm:p-6">
      <span
        aria-hidden
        className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-(--smy-neon) opacity-30 blur-3xl"
      />
      <SmyLogo className="relative size-14 shrink-0" />
      <p className="relative min-w-0 flex-1 text-lg leading-snug font-bold sm:text-xl">
        {t('smy.ui.pro.heroText')}
      </p>
      <Link
        to="/control"
        className="relative inline-flex min-h-11 items-center gap-2 rounded-xl bg-(--smy-neon) px-4 text-sm font-semibold text-(--smy-ink-fg) transition-colors hover:bg-(--smy-neon-2) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--smy-ink-fg)"
      >
        {t('smy.ui.pro.heroBtn')}
        <ArrowRight aria-hidden className="size-4" />
      </Link>
    </section>
  );
}

function AppsList() {
  const { t } = useTranslation();
  const session = useSession();
  const sub = useQuery(vendorSubscriptionQuery(session));
  const usage = useQuery(vendorUsageQuery(session));
  const on = sub.data ? appsRunning(sub.data.state) : true;
  return (
    <Card className="smy-rise flex flex-col gap-2" labelledBy="smy-apps" flush>
      <div className="px-5 pt-5">
        <CardHead id="smy-apps" title={t('smy.ui.apps')} />
      </div>
      <ul className="flex flex-col pb-2">
        {MANAGED_APPS.map((id) => (
          <li key={id}>
            <Link
              to="/apps/$id"
              params={{ id }}
              className="flex min-h-16 items-center gap-3 px-5 py-2.5 text-1 transition-colors hover:bg-(--surface-2) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--primary)"
            >
              <IconTile tone="red">
                <AppIcon id={id} />
              </IconTile>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-semibold">{t(`smy.ui.appNames.${id}`)}</span>
                <span className="truncate text-xs text-3">
                  /{id}
                  {usage.data
                    ? ` · ${t('smy.ui.appUsers', { count: appUsers(id, usage.data.usersByRole) })}`
                    : ''}
                </span>
              </span>
              <StatusPill on={on}>{on ? t('smy.ui.appActive') : t('smy.ui.appStopped')}</StatusPill>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-3" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function SubscriptionCard() {
  const { t } = useTranslation();
  const session = useSession();
  const sub = useQuery(vendorSubscriptionQuery(session));
  if (sub.isPending) return <Skeleton className="h-48 rounded-2xl" />;
  if (sub.isError) {
    return (
      <ErrorState
        title={t('license.loadError')}
        onRetry={() => void sub.refetch()}
        retrying={sub.isFetching}
      />
    );
  }
  const s = sub.data;
  const days = Math.max(0, s.daysLeft);
  return (
    <Link
      to="/subscription"
      className="smy-card smy-lift smy-rise flex flex-col gap-4 p-5 text-1 focus-visible:outline-2 focus-visible:outline-(--primary)"
    >
      <span className="flex items-center gap-3">
        <IconTile tone="green">
          <CreditCard aria-hidden />
        </IconTile>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base font-bold">{t('smy.ui.pro.subscriptionCard')}</span>
          <span className="truncate text-xs text-3">{s.clientName}</span>
        </span>
        <StatusPill on={appsRunning(s.state)}>{t(`license.states.${s.state}`)}</StatusPill>
      </span>
      <span className="flex items-end justify-between gap-3">
        <span className="flex flex-col">
          <span className="text-xs text-3">{t('smy.ui.con.remaining')}</span>
          <span className="text-3xl font-bold tabular-nums">
            {days} <span className="text-base font-semibold text-3">{t('smy.ui.con.days')}</span>
          </span>
        </span>
        <span className="text-right text-xs text-3">
          {t('smy.ui.con.until', { date: formatTashkentDate(s.paidUntil) })}
        </span>
      </span>
      <Meter ratio={Math.min(1, days / 31)} label={t('smy.ui.con.remaining')} tone="green" />
    </Link>
  );
}

function Resource({
  icon,
  title,
  used,
  total,
  note,
  extra,
}: {
  icon: ReactNode;
  title: string;
  used: number;
  total: number | null;
  note: string;
  extra?: ReactNode;
}) {
  const { t } = useTranslation();
  const ratio = total ? used / total : 0;
  return (
    <div className="flex flex-col gap-2.5 py-3.5 first:pt-0 last:pb-0">
      <div className="flex items-center gap-3">
        <IconTile tone="blue" size="sm">
          {icon}
        </IconTile>
        <span className="flex-1 text-sm font-semibold text-1">{title}</span>
        <span className="text-sm font-bold text-1 tabular-nums">
          {total ? `${String(Math.round(ratio * 100))}%` : formatBytes(used)}
        </span>
      </div>
      {total ? <Meter ratio={ratio} label={title} /> : null}
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-3 tabular-nums">
        <span>
          {formatBytes(used)}
          {total ? ` / ${formatBytes(total)}` : ''}
          {total ? ` · ${t('smy.ui.con.free', { v: formatBytes(Math.max(0, total - used)) })}` : ''}
        </span>
        <span>{note}</span>
      </div>
      {extra}
    </div>
  );
}

/** Hosting resurslari — disk, RAM, protsessor va saqlash tarkibi (serverdan haqiqiy). */
function Resources() {
  const { t } = useTranslation();
  const session = useSession();
  const sys = useQuery(vendorSystemQuery(session));
  let body: ReactNode;
  if (sys.isPending) body = <Skeleton className="h-64 rounded-xl" />;
  else if (sys.isError) {
    body = (
      <ErrorState
        title={t('smy.ui.loadError')}
        onRetry={() => void sys.refetch()}
        retrying={sys.isFetching}
      />
    );
  } else {
    const s = sys.data;
    const cpuRatio = s.cpu.load1 / s.cpu.cores;
    const storage = [
      { key: 'db', icon: <Database aria-hidden />, v: s.storage.databaseBytes },
      { key: 'uploads', icon: <HardDrive aria-hidden />, v: s.storage.uploadsBytes },
      { key: 'backups', icon: <ScrollText aria-hidden />, v: s.storage.backupsBytes },
    ] as const;
    body = (
      <div className="grid gap-5 md:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col divide-y divide-(--divider)">
          <Resource
            icon={<HardDrive aria-hidden />}
            title={t('smy.ui.con.disk')}
            used={s.disk.usedBytes}
            total={s.disk.totalBytes}
            note={t(`smy.ui.con.diskSource.${s.disk.source}`)}
            extra={
              s.disk.files ? (
                <div className="flex justify-between text-xs text-3 tabular-nums">
                  <span>{t('smy.ui.con.files')}</span>
                  <span className="text-2">
                    {s.disk.files.used.toLocaleString('ru-RU')}
                    {' / '}
                    {s.disk.files.limit
                      ? s.disk.files.limit.toLocaleString('ru-RU')
                      : t('smy.ui.con.unlimited')}
                  </span>
                </div>
              ) : null
            }
          />
          <Resource
            icon={<MemoryStick aria-hidden />}
            title={t('smy.ui.con.ram')}
            used={s.memory.usedBytes}
            total={s.memory.totalBytes}
            note={`${t(`smy.ui.con.ramSource.${s.memory.source}`)} · ${t('smy.ui.con.appRam', { v: formatBytes(s.memory.appBytes) })}`}
          />
          <div className="flex flex-col gap-2.5 pt-3.5">
            <div className="flex items-center gap-3">
              <IconTile tone="blue" size="sm">
                <Cpu aria-hidden />
              </IconTile>
              <span className="flex-1 text-sm font-semibold text-1">{t('smy.ui.con.cpu')}</span>
              <span className="text-sm font-bold text-1 tabular-nums">
                {String(Math.round(Math.min(1, cpuRatio) * 100))}%
              </span>
            </div>
            <Meter ratio={cpuRatio} label={t('smy.ui.con.cpu')} />
            <div className="flex justify-between text-xs text-3 tabular-nums">
              <span>load {s.cpu.load1.toFixed(2)}</span>
              <span>
                {t('smy.ui.con.cores', { count: s.cpu.cores })} · node {s.node}
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-1 self-start rounded-xl bg-(--surface-2) p-4">
          <p className="pb-1 text-xs font-semibold text-2">{t('smy.ui.con.storage')}</p>
          <ul className="flex flex-col">
            {storage.map((row) => (
              <li key={row.key} className="flex items-center gap-2.5 py-2 text-sm">
                <span className="text-(--smy-blue-text) [&_svg]:size-4">{row.icon}</span>
                <span className="flex-1 text-2">{t(`smy.ui.con.${row.key}`)}</span>
                <span className="font-semibold text-1 tabular-nums">
                  {row.v === null ? '—' : formatBytes(row.v)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }
  return (
    <Card className="smy-rise flex flex-col gap-4" labelledBy="smy-res">
      <CardHead id="smy-res" title={t('smy.ui.con.resources')} />
      {body}
    </Card>
  );
}

const COMMANDS = [
  { to: '/subscription', icon: <CreditCard />, label: 'nav.subscription', tone: 'green' },
  { to: '/payments', icon: <Wallet />, label: 'nav.subscriptionPayments', tone: 'orange' },
  { to: '/usage', icon: <ChartNoAxesCombined />, label: 'nav.usage', tone: 'blue' },
  { to: '/control', icon: <SlidersHorizontal />, label: 'nav.control', tone: 'red' },
  { to: '/control', icon: <Globe />, label: 'smy.ui.region', tone: 'violet' },
  { to: '/control', icon: <Trash2 />, label: 'smy.ui.cleanup', tone: 'red' },
] as const;

/** Tizim holati qatori: onlayn belgisi, oxirgi tekshiruv vaqti, versiya. */
function SystemStatus() {
  const { t } = useTranslation();
  const session = useSession();
  const pulse = useQuery(vendorPulseQuery(session));
  const h = pulse.data?.health;
  const online = !pulse.isError && !!h;
  const ok = h ? h.db === 'ok' && h.errors24h === 0 : false;
  return (
    <footer
      aria-live="polite"
      className="smy-card flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 text-sm"
    >
      <span className="flex items-center gap-2.5 font-semibold text-1">
        <span
          aria-hidden
          className={cn(
            'size-2.5 rounded-full',
            online ? 'smy-pulse bg-(--smy-ok)' : 'bg-(--smy-neon)',
          )}
        />
        {online ? t('smy.ui.pro.online') : t('smy.ui.pro.offline')}
      </span>
      {h ? (
        <span className={cn('font-medium', ok ? 'text-(--smy-ok-text)' : 'text-danger')}>
          {ok ? t('smy.ui.con.allOk') : t('smy.ui.con.issue')}
        </span>
      ) : null}
      {pulse.data ? (
        <span className="text-3 tabular-nums">
          {t('smy.ui.pro.lastCheck', { time: timeFmt.format(pulse.data.at) })} · {pulse.data.pingMs}{' '}
          ms
        </span>
      ) : null}
      {h ? (
        <span className="ml-auto text-3 tabular-nums">
          {t('smy.ui.con.version')} {h.version}
        </span>
      ) : null}
    </footer>
  );
}

/**
 * B108: SMY Control bosh sahifasi — Premium Corporate dizayn (mijoz master hujjati): salom,
 * 4 ko'rsatkich, daromad grafigi, so'nggi faoliyat, ilovalar, obuna, server resurslari,
 * tezkor amallar va tizim holati. Barcha raqamlar serverdan (soxta ma'lumot yo'q).
 */
export function HomePage() {
  const { t } = useTranslation();
  return (
    <PageBody className="flex max-w-6xl flex-col gap-5 md:gap-6">
      <Greeting />
      <FaceIdPrompt />
      <Stats />
      <div className="grid gap-5 lg:grid-cols-3 md:gap-6">
        <Revenue />
        <Activity />
      </div>
      <Hero />
      <div className="grid gap-5 lg:grid-cols-2 md:gap-6">
        <AppsList />
        <div className="flex flex-col gap-5 md:gap-6">
          <SubscriptionCard />
          <nav aria-label={t('smy.ui.quick')} className="smy-rise">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {COMMANDS.map((c) => (
                <li key={c.label}>
                  <Link
                    to={c.to}
                    className="smy-card smy-lift flex h-full min-h-24 flex-col items-start justify-between gap-2 p-3.5 text-1 focus-visible:outline-2 focus-visible:outline-(--primary)"
                  >
                    <IconTile tone={c.tone} size="sm">
                      {c.icon}
                    </IconTile>
                    <span className="line-clamp-2 text-sm font-semibold">{t(c.label)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
      <Resources />
      <SystemStatus />
    </PageBody>
  );
}
