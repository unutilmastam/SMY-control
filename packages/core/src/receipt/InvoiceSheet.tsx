import { useSession } from '../auth/context';
import { errorMessage } from '../api/messages';
import { Button, ErrorState, Sheet, Skeleton, toast } from '@smy/ui';
import { useQuery } from '@tanstack/react-query';
import { FileText, ImageDown, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { printImages, shareOrDownload } from './share';

interface Pages {
  pdf: Blob;
  pngs: Blob[];
  urls: string[];
}

/**
 * Nakladnoy oynasi (B44/B45): serverdagi A4 PDF — oldindan ko'rish va 3 usul:
 * PDF (yangi oynada), printerdan (tizim chop etish oynasi), rasm sifatida (ulashish/saqlash).
 * Ombor, kuryer, agent va admin — hammasi shu bitta komponent.
 */
export function InvoiceSheet({
  orderId,
  number,
  onClose,
  bonus = false,
}: {
  orderId: string;
  number: string;
  onClose: () => void;
  /** B89: alohida bonus nakladnoyi (`bonus-invoice.pdf`). */
  bonus?: boolean;
}) {
  const { t } = useTranslation();
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const pages = useQuery({
    queryKey: ['invoice-pages', orderId, bonus],
    gcTime: 0,
    retry: 1,
    queryFn: async ({ signal }): Promise<Pages> => {
      const pdf = await session.download(
        `/orders/${encodeURIComponent(orderId)}/${bonus ? 'bonus-invoice' : 'invoice'}.pdf`,
        signal,
      );
      const { pdfToPngPages } = await import('./pdf-image');
      const pngs = await pdfToPngPages(await pdf.arrayBuffer());
      return { pdf, pngs, urls: pngs.map((p) => URL.createObjectURL(p)) };
    },
  });
  const data = pages.data;
  useEffect(
    () => () => {
      data?.urls.forEach((u) => {
        URL.revokeObjectURL(u);
      });
    },
    [data],
  );

  const openPdf = () => {
    if (!data) return;
    const url = URL.createObjectURL(data.pdf);
    const win = window.open(url, '_blank');
    if (!win) window.location.assign(url);
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 60_000);
  };

  const image = async () => {
    if (!data) return;
    setBusy(true);
    try {
      const { stackPng } = await import('./pdf-image');
      const png = await stackPng(data.pngs);
      const r = await shareOrDownload(
        png,
        `${bonus ? 'bonus-nakladnoy' : 'nakladnoy'}-${number}.png`,
        number,
      );
      if (r === 'downloaded') toast.success(t('docs.imageSaved'));
    } catch (e) {
      toast.error(errorMessage(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      side="bottom"
      title={bonus ? t('docs.bonusInvoice') : t('docs.invoice')}
      description={`№ ${number}`}
      className="max-h-[92dvh]"
    >
      <div className="flex flex-col gap-4 pb-4">
        {pages.isPending ? (
          <div role="status" aria-label={t('docs.preparing')} className="grid gap-2">
            <Skeleton className="mx-auto aspect-[210/297] w-full max-w-md" />
            <p className="text-center text-sm text-2">{t('docs.preparing')}</p>
          </div>
        ) : pages.isError ? (
          <ErrorState
            title={t('docs.error')}
            description={errorMessage(t, pages.error)}
            onRetry={() => void pages.refetch()}
            retrying={pages.isFetching}
          />
        ) : (
          <div className="grid max-h-[52dvh] gap-2 overflow-y-auto rounded-md bg-surface-2 p-3">
            {data?.urls.map((u, i) => (
              <img
                key={u}
                src={u}
                alt={`${t('docs.preview')} ${String(i + 1)}`}
                className="mx-auto w-full max-w-md rounded-sm bg-surface-solid shadow-sm"
              />
            ))}
          </div>
        )}
        <div className="grid gap-2 sm:grid-cols-3">
          <Button
            size="lg"
            disabled={!data}
            iconLeft={<Printer aria-hidden className="size-5" />}
            onClick={() => {
              if (data) printImages(data.urls);
            }}
          >
            {t('docs.print')}
          </Button>
          <Button
            variant="secondary"
            size="lg"
            disabled={!data}
            loading={busy}
            iconLeft={<ImageDown aria-hidden className="size-5" />}
            onClick={() => void image()}
          >
            {t('docs.image')}
          </Button>
          <Button
            variant="secondary"
            size="lg"
            disabled={!data}
            iconLeft={<FileText aria-hidden className="size-5" />}
            onClick={openPdf}
          >
            {t('docs.pdf')}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
