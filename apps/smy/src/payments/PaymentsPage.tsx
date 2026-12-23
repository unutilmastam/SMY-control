import { SubscriptionPaymentList, useSession } from '@smy/core';
import { ErrorState, PageBody, PageHeader, Skeleton, SkeletonGroup } from '@smy/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { vendorPaymentsQuery } from '../api';

/** SMY Control → To'lovlar: tanlangan loyihaning to'lovlar tarixi. */
export function PaymentsPage() {
  const { t } = useTranslation();
  const session = useSession();
  const payments = useQuery(vendorPaymentsQuery(session));
  return (
    <>
      <PageHeader title={t('license.payments')} />
      <PageBody className="max-w-3xl">
        {payments.isPending ? (
          <SkeletonGroup className="flex flex-col gap-2">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </SkeletonGroup>
        ) : payments.isError ? (
          <ErrorState
            title={t('license.loadError')}
            onRetry={() => void payments.refetch()}
            retrying={payments.isFetching}
          />
        ) : (
          <SubscriptionPaymentList items={payments.data.items} />
        )}
      </PageBody>
    </>
  );
}
