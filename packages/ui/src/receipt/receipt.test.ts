import type { ReceiptSnapshot } from '@smy/shared';
import { describe, expect, it } from 'vitest';
import { encodeEscPos } from './escpos';
import {
  RECEIPT_COLS,
  receiptFooter,
  receiptLines,
  receiptPlainText,
  spread,
  wrap,
} from './format';
import { toCp866 } from './escpos';
import { qrMatrix } from './qr';

const snap: ReceiptSnapshot = {
  kind: 'ORDER',
  orderNumber: 'BRF-261208-0042',
  issuedAt: '2026-12-08T09:32:00.000Z',
  company: { name: 'BARFF', phone: '+998 90 000 00 00' },
  shop: {
    name: 'Mehrob market',
    ownerFullName: 'Alisher Karimov',
    addressText: "Denov, Amir Temur ko'chasi, 11-uy",
  },
  lines: [
    {
      name: 'Anor sharbati 1000 ml',
      qtyPacks: 6,
      qtyLoose: 0,
      packSize: 12,
      unitPrice: 52_000,
      lineTotal: 312_000,
    },
    {
      name: 'Apelsin sharbati 1000 ml',
      qtyPacks: 4,
      qtyLoose: 0,
      packSize: 12,
      unitPrice: 48_000,
      lineTotal: 192_000,
    },
  ],
  totalPacks: 10,
  totalPieces: 120,
  total: 504_000,
  paymentMethod: 'CASH',
  deliveryDate: '2026-12-09',
  deliverySlot: '09:00-12:00',
  agentName: 'Jasur T.',
  courierName: null,
  cashCollected: null,
  debtAfter: null,
  receivedBy: null,
  footerText: 'Rahmat!',
};

describe('chek matni (docs/14 §2)', () => {
  it('58 mm: hech bir qator 32 belgidan oshmaydi, asosiy maydonlar bor', () => {
    const text = receiptPlainText(snap, 58);
    for (const line of text.split('\n')) expect(line.length).toBeLessThanOrEqual(RECEIPT_COLS[58]);
    expect(text).toContain('BUYURTMA CHEKI');
    expect(text).toContain('BRF-261208-0042');
    expect(text).toContain('08.12.2026  14:32');
    expect(text).toContain('6 blok x 52 000');
    expect(text).toContain('312 000');
    expect(text).toContain('(72 dona)');
    expect(text).toContain('JAMI: 10 blok / 120 dona');
    expect(text).toContain("504 000 so'm");
    expect(text).toContain("To'lov: Naqd (kuryerga)");
    // B43: to'liq sana va hafta kuni.
    expect(text).toContain('Yetkazish kuni: 09.12.2026,');
    expect(text).toContain('chorshanba');
    expect(text).toContain('Vaqti: 09:00–12:00');
    expect(text).toContain('Fiskal chek emas');
    expect(text).toContain('Rahmat!');
  });

  it('80 mm keng: bir qatorga sig‘adi', () => {
    const lines = receiptLines(snap, 80).map((l) => l.text);
    expect(lines).toContain(spread('BUYURTMA CHEKI', 'BRF-261208-0042', 48));
  });

  it('yordamchilar', () => {
    expect(spread('a', 'b', 5)).toBe('a   b');
    expect(wrap('bir ikki uch', 7)).toEqual(['bir', 'ikki', 'uch']);
    expect(receiptFooter({ ...snap, footerText: '' }, 80)).toHaveLength(1);
  });

  it('ESC/POS: init, CP866, QR, kesish', () => {
    expect(toCp866('Аб я')).toEqual([0x80, 0xa1, 0x20, 0xef]);
    expect(toCp866('o‘zbek')).toEqual([0x6f, 0x27, 0x7a, 0x62, 0x65, 0x6b]);
    const bytes = encodeEscPos(receiptLines(snap), {
      width: 58,
      qrUrl: 'https://diler.barff.uz/c/ABCDEFGHJK',
      footer: receiptFooter(snap),
    });
    expect([...bytes.slice(0, 5)]).toEqual([0x1b, 0x40, 0x1b, 0x74, 17]);
    expect([...bytes.slice(-4)]).toEqual([0x1d, 0x56, 0x42, 0x00]);
    const asText = String.fromCharCode(...bytes);
    expect(asText).toContain('diler.barff.uz/c/ABCDEFGHJK');
    expect(asText).toContain('BRF-261208-0042');
  });

  it('QR matritsa kvadrat', () => {
    const m = qrMatrix('https://diler.barff.uz/c/ABCDEFGHJK');
    expect(m.length).toBeGreaterThan(20);
    expect(m.every((r) => r.length === m.length)).toBe(true);
  });
});
