import { useSession } from '@smy/core';
import {
  SUBSCRIPTION_PAYMENT_METHODS,
  extendPaidUntil,
  formatCalendarDate,
  tashkentDate,
  type SubscriptionPaymentMethod,
  type VendorSubscription,
} from '@smy/shared';
import { Button, Chip, Input, MoneyInput, Select, Sheet, Textarea, toast } from '@smy/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SyntheticEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { VENDOR_KEY, extendSubscription, vendorSubscriptionQuery } from '../api';

const MONTH_CHOICES = [1, 3, 6, 12] as const;

function todayYmd(): string {
  const d = tashkentDate(new Date());
  return `${String(d.y)}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
}

/** To'lovni qayd etish va obunani uzaytirish (docs/09 §5). */
export function ExtendSheet({
  sub,
  open,
  onOpenChange,
}: {
  sub: VendorSubscription;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const [months, setMonths] = useState(1);
  const [amount, setAmount] = useState<number | null>(sub.monthlyFee);
  const [method, setMethod] = useState<SubscriptionPaymentMethod>('TRANSFER');
  const [paidAt, setPaidAt] = useState(todayYmd);
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState(false);

  const pickMonths = (m: number) => {
    setMonths(m);
    setAmount(m * sub.monthlyFee);
  };

  const now = new Date();
  // Buzilgan yozuv (TAMPER) — server muddatni bugundan hisoblaydi.
  const base = sub.reason === 'TAMPER' ? now : new Date(sub.paidUntil);
  const nextUntil = formatCalendarDate(tashkentDate(extendPaidUntil(now, base, months)));

  const mutation = useMutation({
    mutationFn: () => {
      const trimmed = note.trim();
      return extendSubscription(session, {
        months,
        amount: amount ?? 0,
        method,
        paidAt,
        ...(trimmed ? { note: trimmed } : {}),
      });
    },
    onSuccess: (next) => {
      qc.setQueryData(vendorSubscriptionQuery(session).queryKey, next);
      void qc.invalidateQueries({ queryKey: VENDOR_KEY });
      toast.success(
        t('smy.extended', { date: formatCalendarDate(tashkentDate(new Date(next.paidUntil))) }),
      );
      onOpenChange(false);
    },
    onError: (e) => {
      toast.error(e.message);
    },
  });

  const amountError = touched && (amount === null || amount <= 0) ? t('smy.invalidAmount') : null;

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    setTouched(true);
    if (amount === null || amount <= 0) return;
    mutation.mutate();
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('smy.extendTitle')}
      description={t('smy.extendHint')}
    >
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold text-2">{t('smy.months')}</legend>
          <div className="flex flex-wrap gap-2">
            {MONTH_CHOICES.map((m) => (
              <Chip
                key={m}
                type="button"
                selected={months === m}
                onSelectedChange={() => {
                  pickMonths(m);
                }}
              >
                {t('license.monthsCount', { count: m })}
              </Chip>
            ))}
          </div>
        </fieldset>
        <MoneyInput
          label={t('smy.amount')}
          value={amount}
          onValueChange={setAmount}
          error={amountError}
          required
        />
        <Select
          label={t('smy.method')}
          value={method}
          onValueChange={(v) => {
            setMethod(v as SubscriptionPaymentMethod);
          }}
          options={SUBSCRIPTION_PAYMENT_METHODS.map((m) => ({
            value: m,
            label: t(`license.methods.${m}`),
          }))}
        />
        <Input
          type="date"
          label={t('smy.paidAt')}
          value={paidAt}
          max={todayYmd()}
          onChange={(e) => {
            setPaidAt(e.target.value);
          }}
          required
        />
        <Textarea
          label={t('smy.note')}
          value={note}
          maxLength={500}
          rows={2}
          onChange={(e) => {
            setNote(e.target.value);
          }}
        />
        <p
          className="rounded-md bg-primary-soft px-4 py-3 font-semibold text-primary"
          role="status"
        >
          {t('smy.newPaidUntil', { date: nextUntil })}
        </p>
        <Button type="submit" size="lg" fullWidth loading={mutation.isPending}>
          {t('smy.save')}
        </Button>
      </form>
    </Sheet>
  );
}
