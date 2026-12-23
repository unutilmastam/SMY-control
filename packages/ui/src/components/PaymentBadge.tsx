import { PAYMENT_BADGE_META, type PaymentBadgeKind } from '@smy/shared';
import type { ComponentType } from 'react';
import { Icon, type IconProps } from '../icons';
import { cn } from '../lib/cn';

const toneClass = {
  paid: 'bg-pay-paid-bg text-pay-paid',
  cash: 'bg-pay-cash-bg text-pay-cash',
  credit: 'bg-pay-credit-bg text-pay-credit',
} as const;

const iconByKind: Record<PaymentBadgeKind, ComponentType<IconProps>> = {
  PAID: Icon.PaymentPaid,
  CASH: Icon.CashCollect,
  CREDIT: Icon.CreditDebt,
};

export interface PaymentBadgeProps {
  kind: PaymentBadgeKind;
  className?: string;
}

/** To'lov belgisi: To'langan / Naqd olinadi / Qarzga. */
export function PaymentBadge({ kind, className }: PaymentBadgeProps) {
  const meta = PAYMENT_BADGE_META[kind];
  const KindIcon = iconByKind[kind];
  return (
    <span
      data-payment={kind}
      className={cn(
        'inline-flex h-6.5 items-center gap-1.5 whitespace-nowrap rounded-full pr-2.5 pl-2 text-xs font-semibold',
        toneClass[meta.tone],
        className,
      )}
    >
      <KindIcon size={14} />
      {meta.label}
    </span>
  );
}
