import {
  DEBT_EDIT_ROLES,
  RECEIVE_METHODS,
  addIsoDays,
  formatMoney,
  formatUzPhone,
  isDebtCashier,
  tashkentIsoDay,
  type DebtDetail,
  type DebtHistoryItem,
  type OpenDebt,
} from '@smy/shared';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Input,
  Money,
  MoneyInput,
  PageBody,
  PageHeader,
  Select,
  Sheet,
  Skeleton,
  Textarea,
  buttonClass,
  cn,
  toast,
} from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import {
  ArrowLeft,
  CalendarClock,
  CalendarPlus,
  FileText,
  HandCoins,
  History,
  Phone,
  ReceiptText,
  Undo2,
  Wallet,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { isApiError } from '../api/errors';
import { errorMessage } from '../api/messages';
import { useAuth } from '../auth/context';
import { DueChip } from './DebtsPage';
import { DEBTS_KEY, debtDetailQuery, extendDebt, fmtDateTime, fmtDay, payDebt } from './api';

/** Qaysi qarz bo'yicha amal: bitta buyurtma yoki hammasi (`null`). */
type Target = OpenDebt | null;

/** B57: qarzdor magazin — ochiq qarzlar, to'lov, muddatni uzaytirish, o'zgarishlar tarixi. */
export function DebtPage() {
  const { t } = useTranslation();
  const { session, user } = useAuth();
  const params: unknown = useParams({ strict: false });
  const shopId =
    params && typeof params === 'object' && 'shopId' in params && typeof params.shopId === 'string'
      ? params.shopId
      : '';
  const q = useQuery(debtDetailQuery(session, shopId));
  const canEdit = user ? (DEBT_EDIT_ROLES as readonly string[]).includes(user.role) : false;
  const [pay, setPay] = useState<{ target: Target } | null>(null);
  const [extend, setExtend] = useState<{ target: Target } | null>(null);

  const back = (
    <Link to="/debts" aria-label={t('debts.back')} className={buttonClass('ghost', 'sm')}>
      <ArrowLeft aria-hidden className="size-5" />
    </Link>
  );

  let body;
  if (q.isPending) {
    body = (
      <div className="grid gap-3" aria-busy="true">
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  } else if (q.isError) {
    body = isApiError(q.error, 'NOT_FOUND') ? (
      <EmptyState icon={<HandCoins aria-hidden />} title={t('debts.notFound')} />
    ) : (
      <ErrorState
        title={t('debts.loadError')}
        description={errorMessage(t, q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
      />
    );
  } else {
    const d = q.data;
    body = (
      <>
        <ShopCard
          detail={d}
          actions={
            canEdit && d.debt > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  iconLeft={<Wallet aria-hidden className="size-4" />}
                  onClick={() => {
                    setPay({ target: null });
                  }}
                >
                  {t('debts.pay')}
                </Button>
                <Button
                  variant="secondary"
                  iconLeft={<CalendarPlus aria-hidden className="size-4" />}
                  onClick={() => {
                    setExtend({ target: null });
                  }}
                >
                  {t('debts.extend')}
                </Button>
              </div>
            ) : null
          }
        />
        <OpenDebts
          detail={d}
          canEdit={canEdit}
          onPay={(o) => {
            setPay({ target: o });
          }}
          onExtend={(o) => {
            setExtend({ target: o });
          }}
        />
        <HistoryCard items={d.history} />
        <Sheet
          open={pay !== null}
          onOpenChange={(o) => {
            if (!o) setPay(null);
          }}
          title={t('debts.payTitle')}
          description={pay?.target ? pay.target.number : d.shopName}
        >
          {pay ? (
            <PayForm
              detail={d}
              target={pay.target}
              onDone={() => {
                setPay(null);
              }}
            />
          ) : null}
        </Sheet>
        <Sheet
          open={extend !== null}
          onOpenChange={(o) => {
            if (!o) setExtend(null);
          }}
          title={t('debts.extendTitle')}
          description={extend?.target ? extend.target.number : d.shopName}
        >
          {extend ? (
            <ExtendForm
              detail={d}
              target={extend.target}
              onDone={() => {
                setExtend(null);
              }}
            />
          ) : null}
        </Sheet>
      </>
    );
  }

  return (
    <>
      <PageHeader title={q.data?.shopName ?? t('debts.title')} leading={back} />
      <PageBody className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-4">{body}</PageBody>
    </>
  );
}

/* ------------------------------------------------------------------ magazin */

function ShopCard({ detail: d, actions }: { detail: DebtDetail; actions: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-bold text-1">{d.shopName}</p>
          <p className="truncate text-sm text-2">{d.ownerName}</p>
          {d.address ? <p className="text-sm text-3">{d.address}</p> : null}
          {d.agentName ? (
            <p className="mt-0.5 text-xs text-3">
              {t('debts.agent')}: {d.agentName}
            </p>
          ) : null}
        </div>
        {d.phone ? (
          <a
            href={`tel:${d.phone}`}
            aria-label={t('debts.call', { phone: formatUzPhone(d.phone) })}
            className="grid size-12 shrink-0 place-items-center rounded-full bg-success-soft text-success focus-visible:shadow-ring focus-visible:outline-none"
          >
            <Phone aria-hidden className="size-5" />
          </a>
        ) : null}
      </div>
      <div
        className={cn(
          'flex flex-wrap items-end justify-between gap-2 rounded-lg p-3',
          d.debt > 0 ? 'bg-danger-soft' : 'bg-success-soft',
        )}
      >
        <div>
          <p className="text-xs text-2">{t('debts.debt')}</p>
          <Money
            value={d.debt}
            className={cn(
              'block text-[22px] font-bold',
              d.debt > 0 ? 'text-danger' : 'text-success',
            )}
          />
        </div>
        {d.dueOn ? (
          <div className="text-right">
            <p className="text-xs text-2">{t('debts.dueOn')}</p>
            <p className={cn('font-semibold', d.overdue ? 'text-danger' : 'text-1')}>
              {fmtDay(d.dueOn)}
            </p>
          </div>
        ) : null}
      </div>
      {d.advance > 0 ? (
        <p className="text-sm text-2">
          {t('debts.advance')}: <Money value={d.advance} className="font-semibold text-success" />
        </p>
      ) : null}
      {actions}
    </Card>
  );
}

/* ------------------------------------------------------------------ ochiq qarzlar */

function OpenDebts({
  detail,
  canEdit,
  onPay,
  onExtend,
}: {
  detail: DebtDetail;
  canEdit: boolean;
  onPay: (o: OpenDebt) => void;
  onExtend: (o: OpenDebt) => void;
}) {
  const { t } = useTranslation();
  return (
    <Card>
      <h2 className="mb-3 flex items-center gap-2 font-heading text-md font-bold">
        <ReceiptText aria-hidden className="size-5 text-primary" />
        {t('debts.openTitle')}
      </h2>
      {detail.open.length === 0 ? (
        <p className="text-sm text-2">{t('debts.noOpen')}</p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label={t('debts.openTitle')}>
          {detail.open.map((o) => (
            <li
              key={o.orderId}
              data-open-debt={o.number}
              className={cn(
                'rounded-lg border border-border p-3',
                o.overdue && 'border-danger/40 bg-danger-soft/30',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-1">{o.number}</p>
                  <p className="text-xs text-3">
                    {t('debts.deliveredAt')}: {fmtDateTime(o.deliveredAt ?? o.createdAt)}
                  </p>
                </div>
                <Money value={o.due} className="shrink-0 font-bold text-danger" />
              </div>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                {o.createdBy ? (
                  <>
                    <dt className="text-3">{t('debts.writtenBy')}</dt>
                    <dd className="text-2">
                      {o.createdBy.name} · {t(`roles.${o.createdBy.role}`)}
                    </dd>
                  </>
                ) : null}
                {o.courier ? (
                  <>
                    <dt className="text-3">{t('debts.courier')}</dt>
                    <dd className="text-2">{o.courier.name}</dd>
                  </>
                ) : null}
                <dt className="text-3">{t('debts.orderTotal')}</dt>
                <dd className="text-2">
                  {formatMoney(o.total)}
                  {o.paid > 0 ? ` · ${t('debts.paid')}: ${formatMoney(o.paid)}` : ''}
                </dd>
              </dl>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <DueChip dueOn={o.dueOn} daysLeft={o.daysLeft} overdue={o.overdue} />
                {o.extended ? <span className="text-xs text-3">{t('debts.extended')}</span> : null}
              </div>
              {canEdit ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    iconLeft={<Wallet aria-hidden className="size-4" />}
                    onClick={() => {
                      onPay(o);
                    }}
                  >
                    {t('debts.payOrder')}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    iconLeft={<CalendarPlus aria-hidden className="size-4" />}
                    onClick={() => {
                      onExtend(o);
                    }}
                  >
                    {t('debts.extendOrder')}
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ tarix */

const KIND_ICON: Record<DebtHistoryItem['kind'], ReactNode> = {
  DEBT: <FileText aria-hidden />,
  PAYMENT: <Wallet aria-hidden />,
  REVERSAL: <Undo2 aria-hidden />,
  ADJUSTMENT: <HandCoins aria-hidden />,
  EXTEND: <CalendarClock aria-hidden />,
};

const KIND_TONE: Record<DebtHistoryItem['kind'], string> = {
  DEBT: 'bg-danger-soft text-danger',
  PAYMENT: 'bg-success-soft text-success',
  REVERSAL: 'bg-surface-2 text-2',
  ADJUSTMENT: 'bg-surface-2 text-2',
  EXTEND: 'bg-primary-soft text-primary',
};

function HistoryCard({ items }: { items: readonly DebtHistoryItem[] }) {
  const { t } = useTranslation();
  return (
    <Card>
      <h2 className="mb-3 flex items-center gap-2 font-heading text-md font-bold">
        <History aria-hidden className="size-5 text-primary" />
        {t('debts.historyTitle')}
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-2">{t('debts.noHistory')}</p>
      ) : (
        <ol className="flex flex-col gap-3" aria-label={t('debts.historyTitle')}>
          {items.map((h) => (
            <HistoryRow key={h.id} item={h} />
          ))}
        </ol>
      )}
    </Card>
  );
}

function methodText(t: TFunction, method: string | null): string | null {
  if (!method) return null;
  const [raw, account] = method.split(':');
  const m = RECEIVE_METHODS.find((x) => x === raw) ?? 'CASH';
  const base = t(`debts.methods.${m}`);
  return account ? `${base} → ${account}` : `${base} · ${t('debts.inHand')}`;
}

function HistoryRow({ item: h }: { item: DebtHistoryItem }) {
  const { t } = useTranslation();
  const method = methodText(t, h.method);
  return (
    <li data-history={h.kind} className="flex gap-3">
      <span
        aria-hidden
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-full [&_svg]:size-4',
          KIND_TONE[h.kind],
        )}
      >
        {KIND_ICON[h.kind]}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-semibold text-1">
            {t(`debts.kinds.${h.kind}`)}
            {h.orderNumber ? <span className="font-normal text-2"> · {h.orderNumber}</span> : null}
          </p>
          {h.amount !== null ? (
            <Money
              value={h.amount}
              className={cn(
                'shrink-0 text-sm font-bold',
                h.kind === 'PAYMENT'
                  ? 'text-success'
                  : h.kind === 'DEBT'
                    ? 'text-danger'
                    : 'text-1',
              )}
            />
          ) : null}
        </div>
        {h.kind === 'EXTEND' && h.dueTo ? (
          <p className="text-sm text-2">
            {h.dueFrom ? `${fmtDay(h.dueFrom)} → ` : ''}
            {fmtDay(h.dueTo)}
          </p>
        ) : null}
        {method ? <p className="text-xs text-2">{method}</p> : null}
        <p className="text-xs text-3">
          {h.by ? `${h.by.name} · ${t(`roles.${h.by.role}`)} · ` : ''}
          {fmtDateTime(h.at)}
        </p>
        {h.note ? <p className="mt-0.5 text-xs text-2 italic">{h.note}</p> : null}
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ to'lov */

function useRefresh(shopId: string) {
  const qc = useQueryClient();
  return (data: DebtDetail) => {
    qc.setQueryData([...DEBTS_KEY, 'detail', shopId], data);
    void qc.invalidateQueries({ queryKey: [...DEBTS_KEY, 'list'] });
  };
}

function PayForm({
  detail,
  target,
  onDone,
}: {
  detail: DebtDetail;
  target: Target;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { session, user } = useAuth();
  const cashier = user ? isDebtCashier(user.role) : false;
  const max = target ? target.due : detail.debt;
  const [amount, setAmount] = useState<number | null>(max);
  const [method, setMethod] = useState<(typeof RECEIVE_METHODS)[number]>('CASH');
  const [accountId, setAccountId] = useState(detail.accounts[0]?.id.toString() ?? '');
  const [note, setNote] = useState('');
  const refresh = useRefresh(detail.shopId);

  const tooMuch = amount !== null && amount > max;
  const left = amount !== null && !tooMuch ? max - amount : null;
  const m = useMutation({
    mutationFn: () =>
      payDebt(session, detail.shopId, {
        amount: amount ?? 0,
        method,
        ...(target ? { orderId: target.orderId } : {}),
        ...(cashier && accountId ? { accountId: Number(accountId) } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      }),
    onSuccess: (data) => {
      refresh(data);
      toast.success(
        data.debt > 0
          ? t('debts.paidLeft', { amount: formatMoney(data.debt) })
          : t('debts.paidClosed'),
      );
      onDone();
    },
    onError: (e) => {
      toast.error(errorMessage(t, e));
    },
  });
  const invalid = !amount || tooMuch || (cashier && !accountId);

  return (
    <form
      className="flex flex-col gap-4 pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!invalid) m.mutate();
      }}
    >
      <p className="text-sm text-2">
        {target ? t('debts.orderDebt') : t('debts.allDebt')}:{' '}
        <Money value={max} className="font-semibold text-1" />
      </p>
      <MoneyInput
        label={t('debts.amount')}
        value={amount}
        onValueChange={setAmount}
        error={tooMuch ? t('debts.tooMuch', { amount: formatMoney(max) }) : undefined}
      />
      <div className="flex flex-wrap gap-2">
        <Chip
          selected={amount === max}
          onSelectedChange={() => {
            setAmount(max);
          }}
        >
          {t('debts.full')}
        </Chip>
        {max >= 2 ? (
          <Chip
            selected={amount === Math.floor(max / 2)}
            onSelectedChange={() => {
              setAmount(Math.floor(max / 2));
            }}
          >
            {t('debts.half')}
          </Chip>
        ) : null}
      </div>
      <div role="group" aria-label={t('debts.method')} className="flex flex-col gap-2">
        <p className="text-sm font-medium text-1">{t('debts.method')}</p>
        <div className="flex flex-wrap gap-2">
          {RECEIVE_METHODS.map((x) => (
            <Chip
              key={x}
              selected={method === x}
              onSelectedChange={() => {
                setMethod(x);
              }}
            >
              {t(`debts.methods.${x}`)}
            </Chip>
          ))}
        </div>
      </div>
      {cashier ? (
        detail.accounts.length > 0 ? (
          <Select
            label={t('debts.account')}
            value={accountId}
            onValueChange={setAccountId}
            options={detail.accounts.map((a) => ({ value: a.id.toString(), label: a.name }))}
          />
        ) : (
          <p className="text-sm text-danger">{t('debts.noAccounts')}</p>
        )
      ) : (
        <p className="rounded-md bg-surface-2 p-2 text-xs text-2">{t('debts.inHandHint')}</p>
      )}
      <Textarea
        label={t('debts.note')}
        value={note}
        maxLength={255}
        rows={2}
        onChange={(e) => {
          setNote(e.target.value);
        }}
      />
      {left !== null ? (
        <p className="text-sm text-2" aria-live="polite">
          {left > 0 ? t('debts.willRemain', { amount: formatMoney(left) }) : t('debts.willClose')}
        </p>
      ) : null}
      <Button type="submit" loading={m.isPending} disabled={invalid} fullWidth>
        {t('debts.payConfirm')}
      </Button>
    </form>
  );
}

/* ------------------------------------------------------------------ muddat */

function ExtendForm({
  detail,
  target,
  onDone,
}: {
  detail: DebtDetail;
  target: Target;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { session } = useAuth();
  const today = tashkentIsoDay(new Date());
  const current = target ? target.dueOn : (detail.dueOn ?? today);
  const base = current < today ? today : current;
  const [dueOn, setDueOn] = useState(addIsoDays(base, 7));
  const [note, setNote] = useState('');
  const refresh = useRefresh(detail.shopId);
  const m = useMutation({
    mutationFn: () =>
      extendDebt(session, detail.shopId, {
        dueOn,
        ...(target ? { orderId: target.orderId } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      }),
    onSuccess: (data) => {
      refresh(data);
      toast.success(t('debts.extendDone', { date: fmtDay(dueOn) }));
      onDone();
    },
    onError: (e) => {
      toast.error(errorMessage(t, e));
    },
  });
  const invalid = !/^\d{4}-\d{2}-\d{2}$/.test(dueOn) || dueOn < today;
  return (
    <form
      className="flex flex-col gap-4 pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!invalid) m.mutate();
      }}
    >
      <p className="text-sm text-2">
        {t('debts.currentDue')}: <span className="font-semibold text-1">{fmtDay(current)}</span>
        {target ? null : <span className="block text-xs text-3">{t('debts.extendAllHint')}</span>}
      </p>
      <Input
        type="date"
        label={t('debts.newDue')}
        value={dueOn}
        min={today}
        onChange={(e) => {
          setDueOn(e.target.value);
        }}
        error={dueOn && dueOn < today ? t('debts.pastDate') : undefined}
      />
      <div className="flex flex-wrap gap-2">
        {[3, 7, 14].map((n) => (
          <Chip
            key={n}
            selected={dueOn === addIsoDays(base, n)}
            onSelectedChange={() => {
              setDueOn(addIsoDays(base, n));
            }}
          >
            {t('debts.plusDays', { count: n })}
          </Chip>
        ))}
      </div>
      <Textarea
        label={t('debts.note')}
        value={note}
        maxLength={255}
        rows={2}
        onChange={(e) => {
          setNote(e.target.value);
        }}
      />
      <Button type="submit" loading={m.isPending} disabled={invalid} fullWidth>
        {t('debts.extendConfirm')}
      </Button>
    </form>
  );
}
