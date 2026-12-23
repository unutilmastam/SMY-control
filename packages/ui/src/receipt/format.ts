import {
  RECEIPT_NOT_FISCAL,
  groupDigits,
  type ReceiptSnapshot,
  type ReceiptWidth,
} from '@smy/shared';

/**
 * Chek matni (docs/14 §2) — ekran, PNG, ESC/POS va PDF uchun bitta manba. Chek hujjat
 * sifatida o'zbek (lotin) tilida: magazin egasiga beriladi, snapshot o'zgarmaydi.
 */
export const RECEIPT_COLS: Record<ReceiptWidth, number> = { 58: 32, 80: 48 };

export const RECEIPT_PAYMENT_LABEL: Record<ReceiptSnapshot['paymentMethod'], string> = {
  CASH: 'Naqd (kuryerga)',
  CREDIT: 'Qarzga',
  TRANSFER: "O'tkazma",
  ONLINE: 'Onlayn',
};

export type ReceiptLineKind = 'center' | 'title' | 'text' | 'rule' | 'total' | 'small';

export interface ReceiptLine {
  kind: ReceiptLineKind;
  text: string;
}

const money = (n: number) => groupDigits(n).replace(/\s/g, ' ');

/** Chap va o'ng matnni bitta qatorga (o'rtasi bo'sh joy bilan). */
export function spread(left: string, right: string, cols: number): string {
  const space = cols - left.length - right.length;
  if (space >= 1) return `${left}${' '.repeat(space)}${right}`;
  return `${left}\n${' '.repeat(Math.max(0, cols - right.length))}${right}`;
}

/** Uzun matnni so'zlar bo'yicha bo'lish. */
export function wrap(text: string, cols: number, indent = ''): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= cols) cur = next;
    else {
      if (cur) out.push(cur);
      cur = `${indent}${w}`.slice(0, cols);
    }
  }
  if (cur) out.push(cur);
  return out.length > 0 ? out : [''];
}

function dateTime(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 5 * 3_600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)}.${String(d.getUTCFullYear())}  ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

const WEEKDAYS = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];

/** "2026-12-09" → "09.12.2026, chorshanba" (B43: magazin egasi yetkazish kunini aniq bilsin). */
function deliveryDay(ymd: string): string {
  const [y, m, d] = ymd.split('-');
  const wd = WEEKDAYS[new Date(`${ymd}T12:00:00Z`).getUTCDay()];
  return `${d ?? ''}.${m ?? ''}.${y ?? ''}${wd ? `, ${wd}` : ''}`;
}

/** Chek qatorlari. `url` — QR ostidagi onlayn nusxa havolasi. */
export function receiptLines(s: ReceiptSnapshot, width: ReceiptWidth = 58): ReceiptLine[] {
  const cols = RECEIPT_COLS[width];
  const rule: ReceiptLine = { kind: 'rule', text: '-'.repeat(cols) };
  const text = (t: string): ReceiptLine[] => t.split('\n').map((x) => ({ kind: 'text', text: x }));
  const labelled = (label: string, value: string): ReceiptLine[] =>
    wrap(`${label} ${value}`, cols, ' '.repeat(label.length + 1)).map((x) => ({
      kind: 'text',
      text: x,
    }));
  const lines: ReceiptLine[] = [
    { kind: 'title', text: s.company.name },
    { kind: 'center', text: 'sok mevali sharbatlar' },
  ];
  if (s.company.phone) {
    lines.push(
      ...wrap(`Tel: ${s.company.phone}`, cols).map<ReceiptLine>((x) => ({
        kind: 'center',
        text: x,
      })),
    );
  }
  lines.push(rule);
  lines.push(
    ...text(spread(s.kind === 'ORDER' ? 'BUYURTMA CHEKI' : 'YETKAZISH CHEKI', s.orderNumber, cols)),
  );
  lines.push({ kind: 'text', text: dateTime(s.issuedAt) });
  lines.push(...labelled('Magazin:', s.shop.name));
  lines.push(...labelled('Egasi:  ', s.shop.ownerFullName));
  lines.push(...labelled('Manzil: ', s.shop.addressText));
  lines.push(rule);
  for (const l of s.lines) {
    lines.push(...wrap(l.name, cols).map<ReceiptLine>((x) => ({ kind: 'text', text: x })));
    lines.push(
      ...text(
        spread(`  ${String(l.qtyPacks)} blok x ${money(l.unitPrice)}`, money(l.lineTotal), cols),
      ),
    );
    // Ortiqcha dona (SAVOLLAR #128) — dona narxi blok narxidan (blok ÷ blokdagi dona).
    const loose = l.qtyLoose;
    lines.push({
      kind: 'small',
      text:
        loose > 0
          ? `  + ${String(loose)} dona (jami ${String(l.qtyPacks * l.packSize + loose)} dona)`
          : `  (${String(l.qtyPacks * l.packSize)} dona)`,
    });
  }
  lines.push(rule);
  lines.push({
    kind: 'text',
    text: `JAMI: ${String(s.totalPacks)} blok / ${String(s.totalPieces)} dona`,
  });
  lines.push(
    ...text(spread('SUMMA:', `${money(s.total)} so'm`, cols)).map<ReceiptLine>((l) => ({
      ...l,
      kind: 'total',
    })),
  );
  lines.push({ kind: 'text', text: `To'lov: ${RECEIPT_PAYMENT_LABEL[s.paymentMethod]}` });
  lines.push(...labelled('Yetkazish kuni:', deliveryDay(s.deliveryDate)));
  lines.push(...labelled('Vaqti:', s.deliverySlot.replace('-', '–')));
  if (s.kind === 'DELIVERY') {
    lines.push(rule);
    if (s.cashCollected !== null) {
      lines.push(...text(spread('Olingan naqd:', `${money(s.cashCollected)} so'm`, cols)));
    }
    if (s.debtAfter !== null) {
      lines.push(...text(spread("Qarz qoldig'i:", `${money(s.debtAfter)} so'm`, cols)));
    }
    if (s.receivedBy) lines.push(...labelled('Qabul qildi:', s.receivedBy));
  }
  lines.push(rule);
  const people = [
    s.agentName ? `Diler: ${s.agentName}` : null,
    s.courierName ? `Kuryer: ${s.courierName}` : null,
  ].filter((x): x is string => x !== null);
  if (people.length > 0) {
    lines.push(
      ...wrap(people.join(' / '), cols).map<ReceiptLine>((x) => ({ kind: 'text', text: x })),
    );
  }
  return lines;
}

/** QR ostidagi pastki qatorlar. */
export function receiptFooter(s: ReceiptSnapshot, width: ReceiptWidth = 58): ReceiptLine[] {
  const cols = RECEIPT_COLS[width];
  return [RECEIPT_NOT_FISCAL.replace('‘', "'"), s.footerText]
    .filter(Boolean)
    .flatMap((x) => wrap(x, cols).map<ReceiptLine>((text) => ({ kind: 'center', text })));
}

/** Oddiy matn (testlar, PDF). */
export function receiptPlainText(s: ReceiptSnapshot, width: ReceiptWidth = 58): string {
  const cols = RECEIPT_COLS[width];
  const center = (t: string) => ' '.repeat(Math.max(0, Math.floor((cols - t.length) / 2))) + t;
  return [...receiptLines(s, width), ...receiptFooter(s, width)]
    .map((l) => (l.kind === 'center' || l.kind === 'title' ? center(l.text) : l.text))
    .join('\n');
}
