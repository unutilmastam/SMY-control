import { useSession } from '../auth/context';
import type { AuthSession } from '../auth/session';
import { ApiRequestError } from '../api/errors';
import { receiptSchema, type Receipt, type ReceiptWidth } from '@smy/shared';
import { Button, Card, Skeleton } from '@smy/ui';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { ChevronRight, FileText, ReceiptText, RotateCw } from 'lucide-react';
import { lazy, Suspense, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

// Og'ir qism (pdf.js, QR, ESC/POS, canvas) — faqat bosilganda (docs/15 §C).
const InvoiceSheet = lazy(() =>
  import('../receipt/index').then((m) => ({ default: m.InvoiceSheet })),
);
const ReceiptSheet = lazy(() =>
  import('../receipt/index').then((m) => ({ default: m.ReceiptSheet })),
);

export const orderReceiptsKey = (orderId: string) => ['order-receipts', orderId] as const;

function receiptsQuery(session: AuthSession, orderId: string) {
  return queryOptions({
    queryKey: orderReceiptsKey(orderId),
    queryFn: async ({ signal }) => {
      try {
        return await session.request(
          `/orders/${encodeURIComponent(orderId)}/receipts`,
          z.array(receiptSchema),
          { signal },
        );
      } catch (e) {
        // B63: oflayn — qurilmada saqlangan cheklar.
        if (!(e instanceof ApiRequestError) || !e.isNetwork) throw e;
        const saved = await import('../archive/store')
          .then((m) => m.archivedReceipts(orderId))
          .catch(() => null);
        if (saved) return saved;
        throw e;
      }
    },
    staleTime: 30_000,
  });
}

const timeFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * B45: buyurtma hujjatlari arxivi — nakladnoy va berilgan cheklar (buyurtma, yetkazish).
 * Hammasi serverda saqlanadi; istalgan vaqt qayta ochiladi: PDF, printer yoki rasm.
 * Ombor, kuryer, agent va admin ilovalarida bir xil.
 */
export function OrderDocuments({
  orderId,
  number,
  phone = '',
  receiptWidth = 58,
  invoice = true,
  invoiceNo = null,
}: {
  orderId: string;
  number: string;
  /** B77: nakladnoy tartib raqami — oynada va fayl nomida shu ko'rinadi. */
  invoiceNo?: number | null;
  /** Magazin egasi telefoni (chek oynasidagi WhatsApp havolasi). */
  phone?: string;
  receiptWidth?: ReceiptWidth;
  /** Nakladnoy qatori ko'rsatilsinmi. */
  invoice?: boolean;
}) {
  const { t } = useTranslation();
  const session = useSession();
  const list = useQuery(receiptsQuery(session, orderId));
  const [open, setOpen] = useState<'invoice' | Receipt | null>(null);
  const items = [...(list.data ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return (
    <Card className="flex flex-col gap-2">
      <div>
        <h2 className="font-heading text-md font-bold">{t('docs.title')}</h2>
        <p className="text-sm text-3">{t('docs.hint')}</p>
      </div>
      <ul className="-mx-2 flex flex-col">
        {invoice ? (
          <DocRow
            icon={<FileText aria-hidden />}
            title={t('docs.invoice')}
            subtitle={t('docs.invoiceHint')}
            onClick={() => {
              setOpen('invoice');
            }}
          />
        ) : null}
        {list.isPending ? (
          <li className="flex items-center gap-3 px-2 py-2" aria-label={t('docs.preparing')}>
            <Skeleton className="size-10 rounded-md" />
            <Skeleton className="h-4 w-40" />
          </li>
        ) : list.isError ? (
          <li className="flex items-center justify-between gap-2 px-2 py-2 text-sm text-danger">
            <span>{t('docs.loadError')}</span>
            <Button
              variant="ghost"
              size="sm"
              loading={list.isFetching}
              iconLeft={<RotateCw aria-hidden className="size-4" />}
              onClick={() => void list.refetch()}
            >
              {t('common.retry')}
            </Button>
          </li>
        ) : items.length === 0 ? (
          <li className="flex items-center gap-3 px-2 py-2 text-sm text-3">
            <span className="grid size-10 place-items-center rounded-md bg-surface-2 [&>svg]:size-5">
              <ReceiptText aria-hidden />
            </span>
            {t('docs.noReceipts')}
          </li>
        ) : (
          items.map((r) => (
            <DocRow
              key={r.id}
              icon={<ReceiptText aria-hidden />}
              title={t(`docs.${r.kind}`)}
              subtitle={timeFmt.format(new Date(r.createdAt)).replace(',', '')}
              onClick={() => {
                setOpen(r);
              }}
            />
          ))
        )}
      </ul>
      {open ? (
        <Suspense fallback={null}>
          {open === 'invoice' ? (
            <InvoiceSheet
              orderId={orderId}
              number={invoiceNo != null ? String(invoiceNo) : number}
              onClose={() => {
                setOpen(null);
              }}
            />
          ) : (
            <ReceiptSheet
              receipt={open}
              phone={phone}
              defaultWidth={receiptWidth}
              onClose={() => {
                setOpen(null);
              }}
            />
          )}
        </Suspense>
      ) : null}
    </Card>
  );
}

function DocRow({
  icon,
  title,
  subtitle,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-left transition-colors duration-(--dur-fast) hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none active:bg-surface-3"
      >
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary [&>svg]:size-5"
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-1">{title}</span>
          <span className="block truncate text-[13px] text-3 tabular-nums">{subtitle}</span>
        </span>
        <ChevronRight aria-hidden className="size-4.5 text-3" />
      </button>
    </li>
  );
}
