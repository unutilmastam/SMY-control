import type { OrderFailure } from '@smy/shared';
import { Button, Card, Chip, Dialog, Input } from '@smy/ui';
import {
  Ban,
  CalendarCheck,
  CalendarClock,
  MessageSquareText,
  Truck,
  TriangleAlert,
  Warehouse,
} from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDay, formatFailAt, tashkentDayPlus } from './api';

/** Sabab matni: tanlangan sabab yoki "ko'rsatilmagan". */
export function useFailReasonLabel() {
  const { t } = useTranslation();
  return useCallback(
    (f: Pick<OrderFailure, 'reason'>) =>
      f.reason ? t(`failed.reasons.${f.reason}`) : t('failed.reasonUnknown'),
    [t],
  );
}

/**
 * B100: buyurtma sahifasidagi "Yetkazilmadi" kartasi — aniq sabab, kuryer izohi, kim va qachon,
 * yuk qayerda; "Qayta yuborish" (sana tanlab) va admin uchun "Bekor qilish".
 */
export function FailureCard({
  failure,
  canResend,
  canCancel,
  busy,
  onResend,
  onCancel,
}: {
  failure: OrderFailure;
  canResend: boolean;
  canCancel: boolean;
  busy: boolean;
  onResend: (date: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const { t } = useTranslation();
  const label = useFailReasonLabel();
  const [open, setOpen] = useState(false);
  return (
    <Card
      role="region"
      aria-labelledby="failure-title"
      className="flex flex-col gap-3 border-danger/40 bg-danger-soft"
    >
      <div className="flex items-start gap-3">
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-danger text-on-primary">
          <TriangleAlert aria-hidden className="size-5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 id="failure-title" className="font-heading text-md font-bold text-danger">
            {t('failed.title')}
          </h2>
          <p className="text-xs text-2">
            {[failure.courierName, formatFailAt(failure.at)].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>

      <div className="rounded-md bg-surface px-3 py-2.5">
        <p className="text-xs text-3">{t('failed.reason')}</p>
        <p className="font-heading text-lg font-bold text-1">{label(failure)}</p>
        {failure.note ? (
          <p className="mt-1.5 flex gap-2 text-sm text-2">
            <MessageSquareText aria-hidden className="mt-0.5 size-4 shrink-0 text-3" />
            <span>
              <span className="text-3">{t('failed.courierNote')}: </span>
              {failure.note}
            </span>
          </p>
        ) : null}
      </div>

      <ul className="flex flex-col gap-1.5 text-sm text-2">
        <li className="flex items-start gap-2">
          <Warehouse aria-hidden className="mt-0.5 size-4 shrink-0 text-3" />
          {t('failed.stockHeld')}
        </li>
        {failure.rescheduledTo === null ? (
          <li className="flex items-start gap-2">
            <Truck aria-hidden className="mt-0.5 size-4 shrink-0 text-3" />
            {t('failed.waitResend')}
          </li>
        ) : null}
      </ul>

      {failure.rescheduledTo !== null ? (
        <div
          data-testid="rescheduled"
          className="flex items-start gap-2.5 rounded-md bg-surface px-3 py-2.5"
        >
          <CalendarCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
          <div className="flex flex-col gap-0.5">
            <p className="font-semibold text-success">
              {t('failed.rescheduled', { date: formatDay(failure.rescheduledTo) })}
            </p>
            <p className="text-sm text-2">
              {t('failed.rescheduledBy', { by: failure.rescheduledBy ?? '—' })}
            </p>
          </div>
        </div>
      ) : null}

      {canResend || canCancel ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          {canResend ? (
            <Button
              fullWidth
              variant={failure.rescheduledTo === null ? 'primary' : 'secondary'}
              iconLeft={<CalendarClock aria-hidden />}
              onClick={() => {
                setOpen(true);
              }}
            >
              {failure.rescheduledTo === null ? t('failed.resend') : t('failed.changeDay')}
            </Button>
          ) : null}
          {canCancel && onCancel ? (
            <Button variant="danger" fullWidth iconLeft={<Ban aria-hidden />} onClick={onCancel}>
              {t('failed.cancel')}
            </Button>
          ) : null}
        </div>
      ) : null}
      {canResend && !canCancel ? <p className="text-xs text-3">{t('failed.onlyAdmin')}</p> : null}

      <ResendDialog
        open={open}
        onOpenChange={setOpen}
        busy={busy}
        initial={failure.rescheduledTo}
        onConfirm={async (date) => {
          await onResend(date);
          setOpen(false);
        }}
      />
    </Card>
  );
}

/** Qayta yuborish sanasi: Bugun · Ertaga · Indinga yoki boshqa kun (30 kungacha). */
export function ResendDialog({
  open,
  onOpenChange,
  busy,
  initial = null,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  busy: boolean;
  initial?: string | null;
  onConfirm: (date: string) => Promise<void>;
}) {
  const { t } = useTranslation();
  const today = tashkentDayPlus(0);
  const max = tashkentDayPlus(30);
  const [date, setDate] = useState(() => initial ?? tashkentDayPlus(1));
  const quick = [
    { d: today, label: t('failed.today') },
    { d: tashkentDayPlus(1), label: t('failed.tomorrow') },
    { d: tashkentDayPlus(2), label: t('failed.afterTomorrow') },
  ];
  const valid = date >= today && date <= max;
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('failed.resendTitle')}
      description={t('failed.resendText')}
      footer={
        <>
          <Button
            variant="ghost"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            {t('common.back')}
          </Button>
          <Button
            disabled={!valid}
            loading={busy}
            onClick={() => {
              void onConfirm(date);
            }}
          >
            {t('failed.resendConfirm', { date: formatDay(date) })}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {quick.map((q) => (
            <Chip
              key={q.d}
              selected={date === q.d}
              onSelectedChange={() => {
                setDate(q.d);
              }}
            >
              {q.label}
            </Chip>
          ))}
        </div>
        <Input
          type="date"
          label={t('failed.otherDay')}
          value={date}
          min={today}
          max={max}
          onChange={(e) => {
            setDate(e.target.value);
          }}
        />
      </div>
    </Dialog>
  );
}
