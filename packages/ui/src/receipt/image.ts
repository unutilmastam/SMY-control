import type { ReceiptWidth } from '@smy/shared';
import { RECEIPT_COLS, type ReceiptLine } from './format';

/**
 * Chekni PNG rasmga aylantirish (docs/14 §3.1) — kutubxonasiz, canvas'da bir xil qatorlar.
 * 2× aniqlik; oq qog'oz, qora matn (tema'dan qat'i nazar — chek qog'oz kabi ko'rinadi).
 */
const SCALE = 2;
const CHAR_W = 8.4;
const LINE_H = 18;
const PAD = 16;
const MONO = '"JetBrains Mono", ui-monospace, monospace';

export interface ReceiptImageOptions {
  width: ReceiptWidth;
  qr?: boolean[][] | null;
  footer?: readonly ReceiptLine[];
}

export function receiptCanvas(
  lines: readonly ReceiptLine[],
  opts: ReceiptImageOptions,
): HTMLCanvasElement {
  const cols = RECEIPT_COLS[opts.width];
  const footer = opts.footer ?? [];
  const qrSize = opts.qr ? Math.min(180, cols * CHAR_W * 0.6) : 0;
  const w = Math.ceil(cols * CHAR_W + PAD * 2);
  const h = Math.ceil(
    PAD * 2 + (lines.length + footer.length) * LINE_H + (qrSize ? qrSize + LINE_H : 0) + 12,
  );
  const canvas = document.createElement('canvas');
  canvas.width = w * SCALE;
  canvas.height = h * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas yo‘q');
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#111111';
  ctx.textBaseline = 'top';
  let y = PAD;
  const draw = (l: ReceiptLine) => {
    const center = l.kind === 'center' || l.kind === 'title';
    ctx.font =
      l.kind === 'title'
        ? `800 18px Manrope, ${MONO}`
        : `${l.kind === 'total' ? '700' : '400'} ${l.kind === 'small' ? '11px' : '13px'} ${MONO}`;
    ctx.textAlign = center ? 'center' : 'left';
    ctx.fillText(l.text, center ? w / 2 : PAD, y);
    y += LINE_H;
  };
  lines.forEach(draw);
  if (opts.qr && qrSize) {
    const n = opts.qr.length;
    const cell = qrSize / n;
    const x0 = (w - qrSize) / 2;
    y += 6;
    opts.qr.forEach((row, r) => {
      row.forEach((on, c) => {
        if (on) ctx.fillRect(x0 + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
      });
    });
    y += qrSize + LINE_H - 6;
  }
  footer.forEach(draw);
  return canvas;
}

export function receiptPng(
  lines: readonly ReceiptLine[],
  opts: ReceiptImageOptions,
): Promise<Blob> {
  const canvas = receiptCanvas(lines, opts);
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('PNG yaratilmadi'));
    }, 'image/png');
  });
}
