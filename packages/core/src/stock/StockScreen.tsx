import {
  MANUAL_STOCK_TYPES,
  Role,
  STOCK_MOVEMENT_TYPES,
  splitUnits,
  type ManualStockType,
  type StockRow,
} from '@smy/shared';
import {
  Button,
  Card,
  Chip,
  Dialog,
  EmptyState,
  ErrorState,
  Icon,
  Input,
  PageBody,
  PageHeader,
  ProductArt,
  SegmentedControl,
  Sheet,
  Skeleton,
  Textarea,
  cn,
  toast,
} from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, PackagePlus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/messages';
import { useAuth } from '../auth/context';
import { pickUzRuName, useCatalogFormat } from '../catalog';
import {
  STOCK_KEY,
  addStockMovement,
  stockMovementsQuery,
  stockQuery,
  type StockFilter,
} from './api';
import { ShortageButton } from './ShortageSheet';

/** Qo'lda kirim/tuzatish — ombor xodimi va admin (server ham tekshiradi). */
const EDIT_ROLES: readonly string[] = [Role.WAREHOUSE, Role.ADMIN];

/**
 * Qoldiq (docs/06 Ombor, B12): javon joyi, bor / band / bo'sh / minimum, kamlar qizil.
 * Ombor ilovasida va Admin → Ombor bo'limida bir xil.
 */
export function StockScreen() {
  const { t } = useTranslation();
  const { session, user } = useAuth();
  const [filter, setFilter] = useState<StockFilter>({ q: '', low: false });
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<StockRow | null>(null);
  const [history, setHistory] = useState<StockRow | null>(null);
  const canEdit = user ? EDIT_ROLES.includes(user.role) : false;

  useEffect(() => {
    const h = setTimeout(() => {
      setFilter((f) => (f.q === search ? f : { ...f, q: search }));
    }, 300);
    return () => {
      clearTimeout(h);
    };
  }, [search]);

  const list = useQuery(stockQuery(session, filter));
  const items = list.data?.items ?? [];
  const lowCount = items.filter((r) => r.low).length;

  let body;
  if (list.isPending) {
    body = (
      <div className="grid gap-2" aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    );
  } else if (list.isError) {
    body = (
      <ErrorState
        title={t('stock.loadError')}
        description={errorMessage(t, list.error)}
        onRetry={() => void list.refetch()}
        retrying={list.isFetching}
      />
    );
  } else if (items.length === 0) {
    body = (
      <EmptyState
        icon={<Icon.StockLevel aria-hidden />}
        title={filter.low ? t('stock.emptyLowTitle') : t('stock.emptyTitle')}
        description={filter.low ? t('stock.emptyLowText') : t('stock.emptyText')}
      />
    );
  } else {
    body = (
      <ul className="grid gap-2 lg:grid-cols-2" aria-label={t('stock.title')}>
        {items.map((row) => (
          <StockRowCard
            key={row.productId}
            row={row}
            canEdit={canEdit}
            onEdit={() => {
              setEditing(row);
            }}
            onHistory={() => {
              setHistory(row);
            }}
          />
        ))}
      </ul>
    );
  }

  return (
    <>
      <PageHeader
        title={t('stock.title')}
        subtitle={list.data ? t('stock.subtitle', { count: items.length, low: lowCount }) : null}
        actions={<ShortageButton />}
      />
      <PageBody className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
            }}
            placeholder={t('stock.search')}
            aria-label={t('stock.search')}
            iconLeft={<Search aria-hidden />}
            containerClassName="min-w-0 flex-1 basis-56"
          />
          <Chip
            selected={filter.low}
            onSelectedChange={(low) => {
              setFilter((f) => ({ ...f, low }));
            }}
            icon={<Icon.StockLevel aria-hidden />}
          >
            {t('stock.lowOnly')}
          </Chip>
        </div>
        {body}
      </PageBody>
      {editing && (
        <MovementDialog
          row={editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
      <HistorySheet
        row={history}
        onClose={() => {
          setHistory(null);
        }}
      />
    </>
  );
}

function StockRowCard({
  row,
  canEdit,
  onEdit,
  onHistory,
}: {
  row: StockRow;
  canEdit: boolean;
  onEdit: () => void;
  onHistory: () => void;
}) {
  const { t, i18n } = useTranslation();
  const fmt = useCatalogFormat();
  const short = (units: number) => shortQty(units, row.packSize);
  const name = pickUzRuName(row.name, i18n.language);
  return (
    <li>
      <Card
        className={cn(
          'flex items-center gap-3 p-3',
          row.low && 'border-danger/60 bg-danger-soft/40',
          !row.isActive && 'opacity-70',
        )}
        data-low={row.low || undefined}
      >
        <ProductArt src={row.imageUrl} alt="" flavor={row.flavor} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate font-semibold">{name}</span>
            {row.location && (
              <span className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-xs font-semibold text-2">
                {row.location}
              </span>
            )}
            {!row.isActive && <span className="text-xs text-3">{t('stock.inactive')}</span>}
          </div>
          <p className="text-xs text-3">
            {fmt.volume(row.volumeMl, row.measureUnit)} ·{' '}
            {t('stock.perPack', { count: row.packSize })}
          </p>
          <dl className="mt-1.5 grid grid-cols-4 gap-1 text-center text-xs">
            <Num label={t('stock.onHand')} value={short(row.onHand)} />
            <Num label={t('stock.reserved')} value={short(row.reserved)} />
            <Num
              label={t('stock.available')}
              value={short(row.available)}
              strong
              danger={row.low}
            />
            <Num label={t('stock.min')} value={short(row.minLevel)} />
          </dl>
        </div>
        <div className="flex shrink-0 flex-col gap-1">
          {canEdit && (
            <Button
              variant="secondary"
              size="sm"
              className="min-h-11"
              onClick={onEdit}
              aria-label={t('stock.moveFor', { name })}
            >
              <PackagePlus aria-hidden className="size-4" />
              <span className="hidden sm:inline">{t('stock.move')}</span>
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="min-h-11"
            onClick={onHistory}
            aria-label={t('stock.historyFor', { name })}
          >
            <History aria-hidden className="size-4" />
            <span className="hidden sm:inline">{t('stock.history')}</span>
          </Button>
        </div>
      </Card>
    </li>
  );
}

/** Qoldiq DONADA — ixcham "12+5" (blok + dona) ko'rinishi; to'liq matn `title` da. */
function shortQty(units: number, packSize: number): string {
  const sign = units < 0 ? '−' : '';
  const { packs, loose } = splitUnits(Math.abs(units), Math.max(packSize, 1));
  return `${sign}${String(packs)}${loose > 0 ? `+${String(loose)}` : ''}`;
}

function Num({
  label,
  value,
  strong,
  danger,
}: {
  label: string;
  value: string;
  strong?: boolean;
  danger?: boolean;
}) {
  return (
    <div className="rounded-md bg-surface-2 px-1 py-1">
      <dt className="truncate text-[11px] text-3">{label}</dt>
      <dd
        className={cn(
          'tabular-nums',
          strong ? 'font-heading text-base font-bold' : 'font-semibold',
          danger && 'text-danger',
        )}
      >
        {value}
      </dd>
    </div>
  );
}

/** Kirim (ishlab chiqarishdan) yoki tuzatish (inventarizatsiya, sabab majburiy). */
function MovementDialog({ row, onClose }: { row: StockRow; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const { session } = useAuth();
  const qc = useQueryClient();
  const [type, setType] = useState<ManualStockType>('IN');
  const [qtyText, setQtyText] = useState('');
  // Kiritish birligi: blok (× blokdagi dona) yoki dona. Qoldiq serverda DONADA (SAVOLLAR #128).
  const [inUnit, setInUnit] = useState<'PACK' | 'PIECE'>('PACK');
  const fmt = useCatalogFormat();
  const size = Math.max(row.packSize, 1);
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState(false);

  const entered = Number.parseInt(qtyText, 10);
  const qty = Number.isInteger(entered) ? entered * (inUnit === 'PACK' ? size : 1) : Number.NaN;
  const qtyValid =
    Number.isInteger(qty) && qty !== 0 && (type === 'ADJUST' || qty > 0) && row.onHand + qty >= 0;
  const noteValid = type === 'IN' || note.trim().length > 0;

  const save = useMutation({
    mutationFn: () =>
      addStockMovement(session, {
        productId: row.productId,
        type,
        qty,
        ...(note.trim() ? { note: note.trim() } : {}),
      }),
    onSuccess: () => {
      toast.success(t('stock.saved'));
      void qc.invalidateQueries({ queryKey: STOCK_KEY });
      onClose();
    },
    onError: (e) => {
      toast.error(errorMessage(t, e));
    },
  });

  const submit = () => {
    setTouched(true);
    if (qtyValid && noteValid) save.mutate();
  };

  let qtyError: string | null = null;
  if (touched && !qtyValid) {
    qtyError =
      row.onHand + (Number.isInteger(qty) ? qty : 0) < 0
        ? t('stock.negative')
        : t('stock.qtyInvalid');
  }

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={t('stock.moveTitle', { name: pickUzRuName(row.name, i18n.language) })}
      description={t('stock.moveNow', { onHand: fmt.units(row.onHand, size) })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} loading={save.isPending}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <SegmentedControl
          aria-label={t('stock.type')}
          fullWidth
          value={type}
          onValueChange={(v) => {
            setType(v === 'ADJUST' ? 'ADJUST' : 'IN');
          }}
          items={MANUAL_STOCK_TYPES.map((k) => ({ value: k, label: t(`stock.types.${k}`) }))}
        />
        <Input
          label={type === 'IN' ? t('stock.qtyIn') : t('stock.qtyAdjust')}
          hint={type === 'ADJUST' ? t('stock.adjustHint') : undefined}
          inputMode={type === 'IN' ? 'numeric' : 'text'}
          value={qtyText}
          onChange={(e) => {
            setQtyText(e.target.value.replace(/[^\d-]/g, '').slice(0, 7));
          }}
          suffix={inUnit === 'PACK' ? t('stock.packs') : t('stock.pieces')}
          error={qtyError}
          autoFocus
        />
        {size > 1 ? (
          <SegmentedControl
            aria-label={t('stock.unit')}
            fullWidth
            value={inUnit}
            onValueChange={(v) => {
              setInUnit(v === 'PIECE' ? 'PIECE' : 'PACK');
            }}
            items={[
              { value: 'PACK', label: t('stock.packs') },
              { value: 'PIECE', label: t('stock.pieces') },
            ]}
          />
        ) : null}
        {Number.isInteger(qty) && qty !== 0 ? (
          <p className="text-sm text-2">
            {qty > 0 ? '+' : ''}
            {fmt.units(qty, size)} → {fmt.units(row.onHand + qty, size)}
          </p>
        ) : null}
        <Textarea
          label={type === 'ADJUST' ? t('stock.noteRequired') : t('stock.note')}
          value={note}
          maxLength={255}
          rows={2}
          onChange={(e) => {
            setNote(e.target.value);
          }}
          error={touched && !noteValid ? t('stock.noteMissing') : undefined}
        />
      </form>
    </Dialog>
  );
}

function HistorySheet({ row, onClose }: { row: StockRow | null; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  return (
    <Sheet
      open={row !== null}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={row ? t('stock.historyTitle', { name: pickUzRuName(row.name, i18n.language) }) : ''}
    >
      {row && <HistoryList productId={row.productId} packSize={row.packSize} />}
    </Sheet>
  );
}

const TIME_FMT = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

function HistoryList({ productId, packSize }: { productId: string; packSize: number }) {
  const { t } = useTranslation();
  const fmt = useCatalogFormat();
  const { session } = useAuth();
  const q = useQuery(stockMovementsQuery(session, productId));
  const typeLabel = (type: string) => {
    const known = STOCK_MOVEMENT_TYPES.find((k) => k === type);
    return known ? t(`stock.types.${known}`) : type;
  };

  if (q.isPending) {
    return (
      <div className="grid gap-2" aria-busy="true">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }
  if (q.isError) {
    return (
      <ErrorState
        title={t('stock.historyError')}
        description={errorMessage(t, q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
      />
    );
  }
  if (q.data.items.length === 0) {
    return <EmptyState icon={<History aria-hidden />} title={t('stock.historyEmpty')} />;
  }
  return (
    <ul className="divide-y divide-border">
      {q.data.items.map((m) => (
        <li key={m.id} className="flex items-start gap-3 py-2.5">
          <span
            className={cn(
              'min-w-20 text-right font-heading text-sm font-bold tabular-nums',
              m.qty > 0 ? 'text-success' : 'text-danger',
            )}
          >
            {m.qty > 0 ? '+' : ''}
            {fmt.units(m.qty, packSize)}
          </span>
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">
              {typeLabel(m.type)}
              {m.orderNumber && (
                <span className="ml-1 font-mono text-xs text-2">{m.orderNumber}</span>
              )}
            </p>
            {m.note && <p className="text-2">{m.note}</p>}
            <p className="text-xs text-3">
              {TIME_FMT.format(new Date(m.at))}
              {m.userName && ` · ${m.userName}`}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
