import { useSession } from '../auth/context';
import { RECEIPT_WIDTHS, type Receipt, type ReceiptWidth } from '@smy/shared';
import { Button, SegmentedControl, Sheet, toast } from '@smy/ui';
import {
  Receipt as ReceiptView,
  bluetoothPrintSupported,
  encodeEscPos,
  printReceiptHtml,
  printViaBluetooth,
  receiptFooter,
  receiptLines,
  receiptPng,
  receiptPrintHtml,
  qrMatrix,
} from '@smy/ui/receipt';
import { Bluetooth, Copy, Printer, Share2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { markPrinted, publicReceiptUrl } from './api';
import { shareOrDownload } from './share';

const WIDTH_KEY = 'barff-receipt-width';

/** Qurilmada tanlangan kenglik (printer), aks holda admin standarti. */
function storedWidth(fallback: ReceiptWidth): ReceiptWidth {
  const v = Number(localStorage.getItem(WIDTH_KEY));
  return RECEIPT_WIDTHS.find((w) => w === v) ?? fallback;
}

/** Chek oynasi (docs/14 §3): oldindan ko'rish + 4 usul. */
export function ReceiptSheet({
  receipt,
  phone,
  defaultWidth,
  onClose,
}: {
  receipt: Receipt;
  phone: string;
  defaultWidth: ReceiptWidth;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const session = useSession();
  const [width, setWidth] = useState<ReceiptWidth>(() => storedWidth(defaultWidth));
  const [busy, setBusy] = useState<string | null>(null);
  const url = publicReceiptUrl(receipt.path);
  const snap = receipt.snapshot;
  const lines = () => receiptLines(snap, width);
  const footer = () => receiptFooter(snap, width);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  };

  const shareImage = () =>
    run('share', async () => {
      const blob = await receiptPng(lines(), { width, qr: qrMatrix(url), footer: footer() });
      // B45: ulashib bo'lmasa (kompyuter) — rasm yuklab olinadi.
      const r = await shareOrDownload(blob, `${snap.orderNumber}.png`, snap.orderNumber);
      if (r === 'cancelled') return;
      void markPrinted(session, receipt.id, 'SHARE_IMAGE');
      toast.success(t(r === 'shared' ? 'receipt.shared' : 'docs.imageSaved'));
    });

  const copyLink = () =>
    run('link', async () => {
      try {
        if (typeof navigator.share === 'function') {
          await navigator.share({ title: snap.orderNumber, url });
        } else {
          await navigator.clipboard.writeText(url);
          toast.success(t('receipt.copied'));
        }
        void markPrinted(session, receipt.id, 'LINK');
      } catch {
        // bekor qilindi
      }
    });

  const btPrint = () =>
    run('bt', async () => {
      try {
        await printViaBluetooth(encodeEscPos(lines(), { width, qrUrl: url, footer: footer() }));
        void markPrinted(session, receipt.id, 'BT_PRINTER');
        toast.success(t('receipt.printed'));
      } catch {
        toast.error(t('receipt.printerError'));
      }
    });

  const pdf = () => {
    printReceiptHtml(receiptPrintHtml(snap, width, url), width);
    void markPrinted(session, receipt.id, 'PDF');
  };

  const waPhone = phone.replace(/\D/g, '');

  return (
    <Sheet
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      side="bottom"
      title={t('receipt.title')}
      description={snap.orderNumber}
      className="max-h-[92dvh]"
    >
      <div className="flex flex-col gap-4 pb-4">
        <SegmentedControl
          aria-label={t('receipt.width')}
          value={String(width)}
          onValueChange={(v) => {
            const w = RECEIPT_WIDTHS.find((x) => String(x) === v);
            if (w) {
              setWidth(w);
              localStorage.setItem(WIDTH_KEY, String(w));
            }
          }}
          items={RECEIPT_WIDTHS.map((w) => ({ value: String(w), label: `${String(w)} mm` }))}
        />
        <div className="overflow-x-auto rounded-md bg-surface-2 p-3">
          <ReceiptView snapshot={snap} width={width} url={url} />
        </div>
        <p className="text-center text-sm text-2">{t('receipt.qrHint')}</p>
        <div className="flex flex-col gap-2">
          <Button
            size="lg"
            loading={busy === 'share'}
            iconLeft={<Share2 aria-hidden className="size-5" />}
            onClick={() => void shareImage()}
          >
            {t('receipt.share')}
          </Button>
          <Button
            variant="secondary"
            loading={busy === 'link'}
            iconLeft={<Copy aria-hidden className="size-5" />}
            onClick={() => void copyLink()}
          >
            {t('receipt.link')}
          </Button>
          {waPhone ? (
            <a
              href={`https://wa.me/${waPhone}?text=${encodeURIComponent(url)}`}
              target="_blank"
              rel="noreferrer"
              className="text-center text-sm font-semibold text-primary"
              onClick={() => void markPrinted(session, receipt.id, 'LINK')}
            >
              WhatsApp: +{waPhone}
            </a>
          ) : null}
          {bluetoothPrintSupported() ? (
            <Button
              variant="secondary"
              loading={busy === 'bt'}
              iconLeft={<Bluetooth aria-hidden className="size-5" />}
              onClick={() => void btPrint()}
            >
              {t('receipt.printer')}
            </Button>
          ) : null}
          <Button
            variant="ghost"
            iconLeft={<Printer aria-hidden className="size-5" />}
            onClick={pdf}
          >
            {t('receipt.print')}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
