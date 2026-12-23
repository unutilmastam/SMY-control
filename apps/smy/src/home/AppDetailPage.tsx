import { useSession } from '@smy/core';
import { APPS } from '@smy/shared';
import { EmptyState, ErrorState, IconButton, PageBody, PageHeader, Skeleton } from '@smy/ui';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import {
  ArrowLeft,
  ChartNoAxesCombined,
  CreditCard,
  ExternalLink,
  SlidersHorizontal,
  SearchX,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  projectsQuery,
  vendorHealthQuery,
  vendorSubscriptionQuery,
  vendorUsageQuery,
} from '../api';
import { useCurrentProject } from '../project';
import { appUsers, appsRunning, isManagedApp } from './apps';
import { AppIcon, IconTile, StatusPill } from './parts';
import '../smy.css';

const actionClass =
  'smy-card smy-lift flex min-h-24 flex-col items-center justify-center gap-2 p-3 text-center text-xs font-semibold text-1 focus-visible:outline-2 focus-visible:outline-(--primary)';

function BackHome() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <IconButton
      variant="ghost"
      label={t('common.back')}
      icon={<ArrowLeft aria-hidden className="size-5" />}
      onClick={() => void navigate({ to: '/' })}
    />
  );
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <dt className="text-sm text-3">{label}</dt>
      <dd className="text-right text-sm font-semibold text-1 tabular-nums">{children}</dd>
    </div>
  );
}

/**
 * B108: ilova tafsiloti (Premium Corporate): holat, bugungi ko'rsatkichlar, amallar,
 * ma'lumot va yordam. Ilovalar alohida yoqilmaydi — hammasi obunaga bog'liq (soxta tugma yo'q).
 */
export function AppDetailPage() {
  const { t } = useTranslation();
  const session = useSession();
  const params: { id?: string } = useParams({ strict: false });
  const id = params.id;
  const sub = useQuery(vendorSubscriptionQuery(session));
  const usage = useQuery(vendorUsageQuery(session));
  const health = useQuery(vendorHealthQuery(session));
  const projects = useQuery(projectsQuery(session));
  const current = useCurrentProject();
  // Ilova loyiha domenida (masalan https://diler.barff.uz/diler/) — SMY boshqa domenda.
  const siteUrl =
    projects.data?.items.find((p) => p.slug === current)?.url?.replace(/\/$/, '') ?? '';

  if (!isManagedApp(id)) {
    return (
      <>
        <PageHeader title={t('smy.ui.apps')} leading={<BackHome />} />
        <PageBody>
          <EmptyState icon={<SearchX aria-hidden />} title={t('smy.ui.loadError')} />
        </PageBody>
      </>
    );
  }
  const app = APPS[id];
  const name = t(`smy.ui.appNames.${id}`);

  return (
    <>
      <PageHeader title={name} leading={<BackHome />} />
      <PageBody className="flex max-w-3xl flex-col gap-5">
        {sub.isPending || usage.isPending ? (
          <div className="flex flex-col gap-4" aria-busy>
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        ) : sub.isError || usage.isError ? (
          <ErrorState
            title={t('smy.ui.loadError')}
            onRetry={() => {
              void sub.refetch();
              void usage.refetch();
            }}
            retrying={sub.isFetching || usage.isFetching}
          />
        ) : (
          <>
            <section className="smy-card smy-rise flex flex-col gap-4 p-5">
              <div className="flex items-center gap-4">
                <IconTile tone="red" size="lg">
                  <AppIcon id={id} />
                </IconTile>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-xl font-bold text-1">{app.name}</span>
                  <span className="text-sm text-3">{t(`smy.ui.appDesc.${id}`)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-(--surface-2) px-4 py-3">
                <span className="text-sm text-2">{t('smy.ui.appState')}</span>
                <StatusPill on={appsRunning(sub.data.state)}>
                  {appsRunning(sub.data.state) ? t('smy.ui.appActive') : t('smy.ui.appStopped')}
                </StatusPill>
              </div>
              <p className="text-xs text-3">{t('smy.ui.appStateHint')}</p>
            </section>

            <div className="grid grid-cols-2 gap-3">
              <div className="smy-card smy-rise flex flex-col gap-1 p-4">
                <span className="text-xs text-3">{t('smy.usersByRole')}</span>
                <span className="text-2xl font-bold text-1 tabular-nums">
                  {appUsers(id, usage.data.usersByRole)}
                </span>
              </div>
              <div className="smy-card smy-rise flex flex-col gap-1 p-4">
                <span className="text-xs text-3">{t('nav.subscription')}</span>
                <span className="text-lg font-bold text-1">
                  {t(`license.states.${sub.data.state}`)}
                </span>
                {sub.data.daysLeft >= 0 ? (
                  <span className="text-xs text-3">
                    {t('smy.ui.daysLeft', { count: sub.data.daysLeft })}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Link to="/usage" className={actionClass}>
                <IconTile tone="blue" size="sm">
                  <ChartNoAxesCombined aria-hidden />
                </IconTile>
                {t('nav.usage')}
              </Link>
              <Link to="/control" className={actionClass}>
                <IconTile tone="red" size="sm">
                  <SlidersHorizontal aria-hidden />
                </IconTile>
                {t('nav.control')}
              </Link>
              <Link to="/subscription" className={actionClass}>
                <IconTile tone="green" size="sm">
                  <CreditCard aria-hidden />
                </IconTile>
                {t('nav.subscription')}
              </Link>
              <a
                href={`${siteUrl}${app.base}`}
                target="_blank"
                rel="noreferrer"
                className={actionClass}
              >
                <IconTile tone="violet" size="sm">
                  <ExternalLink aria-hidden />
                </IconTile>
                {t('smy.ui.openApp')}
              </a>
            </div>

            <section aria-labelledby="smy-app-info" className="smy-card smy-rise px-5 py-1">
              <h2 id="smy-app-info" className="sr-only">
                {t('smy.ui.appInfo')}
              </h2>
              <dl className="divide-y divide-(--divider)">
                <InfoRow label={t('smy.ui.appPath')}>{`${siteUrl}${app.base}`}</InfoRow>
                <InfoRow label={t('smy.version')}>{health.data?.version ?? '—'}</InfoRow>
                <InfoRow label={t('smy.lastMigration')}>
                  {health.data?.lastMigration ?? '—'}
                </InfoRow>
              </dl>
            </section>
          </>
        )}
      </PageBody>
    </>
  );
}
