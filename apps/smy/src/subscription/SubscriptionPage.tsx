import { formatTashkentDate, LicenseStatusCard, useSession } from '@smy/core';
import type { SubscriptionEvent, SubscriptionEventType } from '@smy/shared';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageBody,
  PageHeader,
  SkeletonCard,
  SkeletonGroup,
  cn,
} from '@smy/ui';
import { useQuery } from '@tanstack/react-query';
import { History, Lock, Plus, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { vendorSubscriptionQuery } from '../api';
import { ExtendSheet } from './ExtendSheet';

const EVENT_DOT: Record<SubscriptionEventType, string> = {
  EXTENDED: 'bg-success',
  REACTIVATED: 'bg-success',
  UNLOCKED: 'bg-success',
  EXPIRING: 'bg-warning',
  FEE_CHANGED: 'bg-info',
  GRACE: 'bg-danger',
  SUSPENDED: 'bg-danger',
  LOCKED: 'bg-danger',
  TAMPER_DETECTED: 'bg-danger',
};

function eventDetail(e: SubscriptionEvent): string | null {
  const m = e.meta;
  if (!m) return null;
  const reason = m.reason;
  if (typeof reason === 'string') return reason;
  const note = m.note;
  if (typeof note === 'string') return note;
  return null;
}

/** SMY Control → Obuna (docs/09 §7): holat, uzaytirish, hodisalar. */
export function SubscriptionPage() {
  const { t } = useTranslation();
  const session = useSession();
  const sub = useQuery(vendorSubscriptionQuery(session));
  const [extendOpen, setExtendOpen] = useState(false);

  return (
    <>
      <PageHeader title={t('smy.homeTitle')} />
      <PageBody className="flex max-w-3xl flex-col gap-6">
        {sub.isPending ? (
          <SkeletonGroup className="flex flex-col gap-4">
            <SkeletonCard className="h-56" />
            <SkeletonCard className="h-40" />
          </SkeletonGroup>
        ) : sub.isError ? (
          <ErrorState
            title={t('license.loadError')}
            onRetry={() => void sub.refetch()}
            retrying={sub.isFetching}
          />
        ) : (
          <>
            <LicenseStatusCard
              state={sub.data.state}
              reason={sub.data.reason}
              paidUntil={sub.data.paidUntil}
              daysLeft={sub.data.daysLeft}
              graceDaysLeft={sub.data.graceDaysLeft}
              plan={sub.data.plan}
              monthlyFee={sub.data.monthlyFee}
              action={
                <Button
                  iconLeft={<Plus aria-hidden />}
                  onClick={() => {
                    setExtendOpen(true);
                  }}
                >
                  {t('smy.extend')}
                </Button>
              }
            >
              <p className="text-sm text-2">
                {t('smy.client')}:{' '}
                <span className="font-semibold text-1">{sub.data.clientName}</span>
              </p>
              {sub.data.reason === 'TAMPER' ? (
                <p
                  role="alert"
                  className="flex items-start gap-2 rounded-md bg-danger-soft px-4 py-3 text-sm text-danger"
                >
                  <ShieldAlert aria-hidden size={18} className="mt-0.5 shrink-0" />
                  {t('smy.tamperText')}
                </p>
              ) : null}
              {sub.data.manualLock ? (
                <p className="flex items-start gap-2 rounded-md bg-danger-soft px-4 py-3 text-sm text-danger">
                  <Lock aria-hidden size={18} className="mt-0.5 shrink-0" />
                  {t('smy.locked', { reason: sub.data.lockReason ?? '—' })}
                </p>
              ) : null}
            </LicenseStatusCard>

            <section aria-labelledby="smy-events" className="flex flex-col gap-3">
              <h2 id="smy-events" className="text-lg font-semibold text-1">
                {t('smy.events')}
              </h2>
              {sub.data.events.length === 0 ? (
                <EmptyState icon={<History aria-hidden />} title={t('smy.noEvents')} />
              ) : (
                <Card padding="md">
                  <ol className="flex flex-col gap-3">
                    {sub.data.events.map((e) => {
                      const detail = eventDetail(e);
                      return (
                        <li key={e.id} className="flex gap-3">
                          <span
                            aria-hidden
                            className={cn(
                              'mt-1.5 size-2.5 shrink-0 rounded-full',
                              EVENT_DOT[e.type],
                            )}
                          />
                          <div className="flex min-w-0 flex-col">
                            <span className="font-semibold text-1">
                              {t(`smy.eventTypes.${e.type}`)}
                            </span>
                            <span className="text-sm text-3">
                              {formatTashkentDate(e.createdAt)}
                              {detail ? ` · ${detail}` : ''}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </Card>
              )}
            </section>

            {extendOpen ? (
              <ExtendSheet sub={sub.data} open={extendOpen} onOpenChange={setExtendOpen} />
            ) : null}
          </>
        )}
      </PageBody>
    </>
  );
}
