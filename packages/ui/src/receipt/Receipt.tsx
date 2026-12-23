import type { ReceiptSnapshot, ReceiptWidth } from '@smy/shared';
import { useMemo } from 'react';
import { cn } from '../lib/cn';
import { RECEIPT_COLS, receiptFooter, receiptLines, type ReceiptLine } from './format';
import { qrMatrix, qrPath } from './qr';

export interface ReceiptProps {
  snapshot: ReceiptSnapshot;
  width?: ReceiptWidth;
  /** Onlayn nusxa havolasi — QR sifatida. */
  url?: string | null;
  className?: string;
}

function Line({ l }: { l: ReceiptLine }) {
  return (
    <div
      className={cn(
        'whitespace-pre',
        (l.kind === 'center' || l.kind === 'title') && 'text-center',
        l.kind === 'title' && 'font-heading text-lg font-bold',
        l.kind === 'total' && 'font-bold',
        l.kind === 'small' && 'text-[0.85em] opacity-70',
      )}
    >
      {l.text || ' '}
    </div>
  );
}

export function QrCode({
  value,
  className,
  label,
}: {
  value: string;
  className?: string;
  label?: string;
}) {
  const m = useMemo(() => qrMatrix(value), [value]);
  return (
    <svg
      viewBox={`0 0 ${String(m.length)} ${String(m.length)}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label ?? value}
      className={className}
    >
      <rect width="100%" height="100%" fill="#fff" />
      <path d={qrPath(m)} fill="#000" />
    </svg>
  );
}

/**
 * Chek — ekran ko'rinishi (docs/14 §6): qog'oz karta, pastki qirrasi "tishli", mono shrift.
 * Mazmun PNG/ESC-POS bilan bir xil (`receiptLines`).
 */
export function Receipt({ snapshot, width = 58, url, className }: ReceiptProps) {
  const lines = receiptLines(snapshot, width);
  const footer = receiptFooter(snapshot, width);
  return (
    <div
      className={cn(
        'receipt-paper relative mx-auto w-fit max-w-full overflow-x-auto bg-white px-4 pt-4 pb-6 font-mono text-[12px] leading-[1.45] text-black shadow-md',
        className,
      )}
      style={{ minWidth: `${String(Math.min(RECEIPT_COLS[width], 40))}ch` }}
    >
      {lines.map((l, i) => (
        <Line key={i} l={l} />
      ))}
      {url ? <QrCode value={url} className="mx-auto my-2 size-28" /> : null}
      {footer.map((l, i) => (
        <Line key={`f${String(i)}`} l={l} />
      ))}
    </div>
  );
}

/** PDF/chop etish uchun HTML (sof matn, QR SVG). */
export function receiptPrintHtml(
  snapshot: ReceiptSnapshot,
  width: ReceiptWidth,
  url: string | null,
): string {
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${String(c.charCodeAt(0))};`);
  const cols = RECEIPT_COLS[width];
  const center = (t: string) => ' '.repeat(Math.max(0, Math.floor((cols - t.length) / 2))) + t;
  const fmt = (ls: ReceiptLine[]) =>
    ls
      .map((l) => esc(l.kind === 'center' || l.kind === 'title' ? center(l.text) : l.text))
      .join('\n');
  const qr = url
    ? (() => {
        const m = qrMatrix(url);
        return `<svg viewBox="0 0 ${String(m.length)} ${String(m.length)}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${qrPath(m)}" fill="#000"/></svg>`;
      })()
    : '';
  return `<pre>${fmt(receiptLines(snapshot, width))}</pre>${qr}<pre>${fmt(receiptFooter(snapshot, width))}</pre>`;
}
