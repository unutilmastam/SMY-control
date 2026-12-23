import type { ReceiptWidth } from '@smy/shared';
import { RECEIPT_COLS, type ReceiptLine } from './format';

/**
 * Matnli ESC/POS (docs/14 §3.3): 58/80 mm termo-printer. Kirill — CP866 (`ESC t 17`),
 * lotin apostroflari ASCII ga. QR — printerning o'z buyrug'i (GS ( k).
 */
const ESC = 0x1b;
const GS = 0x1d;

/** Unicode → CP866 (kirill) yoki ASCII; noma'lum belgi — '?'. */
export function toCp866(text: string): number[] {
  const out: number[] = [];
  for (const ch of text.normalize('NFC')) {
    const c = ch.codePointAt(0) ?? 63;
    if (c < 0x80) out.push(c);
    else if (c >= 0x410 && c <= 0x42f)
      out.push(c - 0x410 + 0x80); // А-Я
    else if (c >= 0x430 && c <= 0x43f)
      out.push(c - 0x430 + 0xa0); // а-п
    else if (c >= 0x440 && c <= 0x44f)
      out.push(c - 0x440 + 0xe0); // р-я
    else if (c === 0x401)
      out.push(0xf0); // Ё
    else if (c === 0x451)
      out.push(0xf1); // ё
    else if ('ʻʼ‘’`´'.includes(ch)) out.push(0x27);
    else if ('–—'.includes(ch)) out.push(0x2d);
    else if (ch === '·') out.push(0xfa);
    else if (ch === '×') out.push(0x78);
    else if (c === 0xa0 || c === 0x202f) out.push(0x20);
    // O'zbek kirill harflari CP866 da yo'q — yaqin ruscha harf.
    else if (ch === 'Ў') out.push(0xf6);
    else if (ch === 'ў') out.push(0xf7);
    else if (ch === 'Қ' || ch === 'қ') out.push(ch === 'Қ' ? 0x8a : 0xaa);
    else if (ch === 'Ғ' || ch === 'ғ') out.push(ch === 'Ғ' ? 0x83 : 0xa3);
    else if (ch === 'Ҳ' || ch === 'ҳ') out.push(ch === 'Ҳ' ? 0x95 : 0xe5);
    else out.push(0x3f);
  }
  return out;
}

function qrCommands(data: string): number[] {
  const bytes = [...new TextEncoder().encode(data)];
  const len = bytes.length + 3;
  return [
    // model 2, modul o'lchami 6, xato tuzatish M
    GS,
    0x28,
    0x6b,
    0x04,
    0x00,
    0x31,
    0x41,
    0x32,
    0x00,
    GS,
    0x28,
    0x6b,
    0x03,
    0x00,
    0x31,
    0x43,
    0x06,
    GS,
    0x28,
    0x6b,
    0x03,
    0x00,
    0x31,
    0x45,
    0x31,
    GS,
    0x28,
    0x6b,
    len & 0xff,
    len >> 8,
    0x31,
    0x50,
    0x30,
    ...bytes,
    GS,
    0x28,
    0x6b,
    0x03,
    0x00,
    0x31,
    0x51,
    0x30,
  ];
}

export interface EscPosOptions {
  width: ReceiptWidth;
  /** QR ichidagi havola (onlayn nusxa). */
  qrUrl?: string | null;
  footer?: readonly ReceiptLine[];
}

export function encodeEscPos(lines: readonly ReceiptLine[], opts: EscPosOptions): Uint8Array {
  const cols = RECEIPT_COLS[opts.width];
  const out: number[] = [ESC, 0x40, ESC, 0x74, 17];
  const align = (n: 0 | 1) => out.push(ESC, 0x61, n);
  const bold = (on: boolean) => out.push(ESC, 0x45, on ? 1 : 0);
  const size = (n: number) => out.push(GS, 0x21, n);
  const line = (l: ReceiptLine) => {
    switch (l.kind) {
      case 'title':
        align(1);
        bold(true);
        size(0x11);
        out.push(...toCp866(l.text), 0x0a);
        size(0);
        bold(false);
        align(0);
        return;
      case 'center':
        align(1);
        out.push(...toCp866(l.text.slice(0, cols)), 0x0a);
        align(0);
        return;
      case 'total':
        bold(true);
        out.push(...toCp866(l.text), 0x0a);
        bold(false);
        return;
      default:
        out.push(...toCp866(l.text), 0x0a);
    }
  };
  lines.forEach(line);
  if (opts.qrUrl) {
    align(1);
    out.push(...qrCommands(opts.qrUrl), 0x0a);
    align(0);
  }
  (opts.footer ?? []).forEach(line);
  // qog'ozni chiqarish va kesish
  out.push(ESC, 0x64, 4, GS, 0x56, 0x42, 0x00);
  return new Uint8Array(out);
}
