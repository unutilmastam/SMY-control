import {
  formatMoney,
  type SubscriptionPayment,
  type SubscriptionReason,
  type SubscriptionState,
} from '@smy/shared';
import { Button, Card, EmptyState, cn } from '@smy/ui';
import { FileText, ReceiptText } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { formatIsoDay, formatTashkentDate } from './api';

const STATE_TONE: Record<SubscriptionState, string> = {
  ACTIVE: 'bg-success-soft text-success',
  EXPIRING: 'bg-warning-soft text-warning',
  GRACE: 'bg-danger-soft text-danger',
  SUSPENDED: 'bg-danger text-fg-inverse',
};

const BAR_TONE: Record<SubscriptionState, string> = {
  ACTIVE: 'bg-success',
  EXPIRING: 'bg-warning',
  GRACE: 'bg-danger',
  SUSPENDED: 'bg-danger',
};

/** Holat belgisi: Faol / Tugamoqda / Imtiyozli muddat / To'xtatilgan. */
export function LicenseStateBadge({ state }: { state: SubscriptionState }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold',
        STATE_TONE[state],
      )}
    >
      {t(`license.states.${state}`)}
    </span>
  );
}

export interface LicenseStatusCardProps {
  state: SubscriptionState;
  reason: SubscriptionReason;
  paidUntil: string;
  daysLeft: number;
  graceDaysLeft: number | null;
  plan?: string | null | undefined;
  monthlyFee?: number | null | undefined;
  /** Qo'shimcha qatorlar (mijoz nomi, ogohlantirish ...). */
  children?: ReactNode;
  /** Sarlavha yonidagi amal (masalan "Uzaytirish"). */
  action?: ReactNode;
}

/** Obuna holati kartasi (Admin → Obuna, SMY → Obuna). 30 kunlik shkala bilan. */
export function LicenseStatusCard({
  state,
  reason,
  paidUntil,
  daysLeft,
  graceDaysLeft,
  plan,
  monthlyFee,
  children,
  action,
}: LicenseStatusCardProps) {
  const { t } = useTranslation();
  const fee = monthlyFee ?? null;
  const hasFee = fee !== null;
  const hasMeta = Boolean(plan) || hasFee;
  const pct = Math.max(0, Math.min(100, Math.round((daysLeft / 30) * 100)));
  const left =
    daysLeft >= 0
      ? t('license.daysLeft', { count: daysLeft })
      : t('license.daysOverdue', { count: -daysLeft });
  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <LicenseStateBadge state={state} />
            <span className="text-sm text-3">{t(`license.reasons.${reason}`)}</span>
          </div>
          <p className="text-2xl font-bold text-1 tabular-nums">
            {t('license.paidUntil', { date: formatTashkentDate(paidUntil) })}
          </p>
          <p className="text-sm text-2">
            {left}
            {state === 'GRACE' && graceDaysLeft !== null
              ? ` · ${t('license.graceLeft', { count: graceDaysLeft })}`
              : ''}
          </p>
        </div>
        {action}
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-label={left}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div
          className={cn('h-full rounded-full motion-safe:transition-[width]', BAR_TONE[state])}
          style={{ width: `${String(pct)}%` }}
        />
      </div>
      {hasMeta && (
        <dl className="grid grid-cols-2 gap-3 text-sm">
          {plan ? (
            <div>
              <dt className="text-3">{t('license.plan')}</dt>
              <dd className="font-semibold text-1">{plan}</dd>
            </div>
          ) : null}
          {fee !== null ? (
            <div>
              <dt className="text-3">{t('license.monthlyFee')}</dt>
              <dd className="font-semibold text-1 tabular-nums">{formatMoney(fee)}</dd>
            </div>
          ) : null}
        </dl>
      )}
      {children}
    </Card>
  );
}

export interface SubscriptionPaymentListProps {
  items: readonly SubscriptionPayment[];
  /** Berilsa — "Kvitansiya" tugmasi (ADMIN, VENDOR). */
  onReceipt?: (payment: SubscriptionPayment) => void;
  pendingReceiptId?: string | null;
}

/** To'lovlar tarixi ro'yxati (bo'sh holat bilan). */
export function SubscriptionPaymentList({
  items,
  onReceipt,
  pendingReceiptId,
}: SubscriptionPaymentListProps) {
  const { t } = useTranslation();
  if (items.length === 0) {
    return (
      <EmptyState
        icon={<ReceiptText aria-hidden />}
        title={t('license.noPayments')}
        description={t('license.noPaymentsText')}
      />
    );
  }
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
      {items.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="font-semibold text-1 tabular-nums">{formatMoney(p.amount)}</span>
            <span className="text-sm text-3">
              {formatTashkentDate(p.paidAt)} · {t(`license.methods.${p.method}`)} ·{' '}
              {t('license.monthsCount', { count: p.months })}
            </span>
            <span className="text-sm text-2 tabular-nums">
              {t('license.period')}: {formatIsoDay(p.periodFrom)} – {formatIsoDay(p.periodTo)}
            </span>
            {p.note ? <span className="text-sm text-3">{p.note}</span> : null}
          </div>
          {onReceipt ? (
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<FileText aria-hidden size={18} />}
              loading={pendingReceiptId === p.id}
              onClick={() => {
                onReceipt(p);
              }}
              aria-label={t('license.receiptOf', { date: formatTashkentDate(p.paidAt) })}
              className="min-h-11"
            >
              {t('license.receipt')}
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
