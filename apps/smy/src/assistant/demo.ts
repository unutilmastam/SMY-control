import type { AssistantCall } from '@smy/shared/assistant';

/**
 * S13: sinov oynasida amal "bajarilgandek" ko'rsatiladi — natija MOCK (haqiqiy ma'lumot emas).
 * Haqiqiy ilovada shu yerda loyiha serveri amalni bajaradi va haqiqiy natijani qaytaradi.
 */
const som = (n: number) => `${n.toLocaleString('ru-RU').replace(/\u00a0|,/g, ' ')} so‘m`;

/** Nomdan barqaror "namuna" son (har safar bir xil chiqsin). */
function mockNumber(seed: string, min: number, max: number, step: number): number {
  let h = 7;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 1_000_003;
  return min + (h % Math.floor((max - min) / step)) * step;
}

const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

const PERIOD: Record<string, string> = {
  today: 'Bugun',
  yesterday: 'Kecha',
  week: 'Shu hafta',
  month: 'Shu oy',
};
const PAGE: Record<string, string> = {
  home: 'Bosh sahifa',
  orders: 'Buyurtmalar',
  shops: 'Magazinlar',
  debts: 'Qarzlar',
  map: 'Xarita',
  products: 'Mahsulotlar',
  reports: 'Hisobotlar',
  settings: 'Sozlamalar',
};

export function runDemo(call: AssistantCall): string {
  const a = call.args;
  switch (call.name) {
    case 'shop_debt': {
      const shop = str(a.shop);
      return `${shop} qarzi: ${som(mockNumber(shop, 200_000, 4_000_000, 50_000))}.`;
    }
    case 'show_orders': {
      const p = PERIOD[str(a.period)] ?? 'Bugun';
      return `${p} ${String(mockNumber(p, 4, 30, 1))} ta buyurtma.`;
    }
    case 'create_order': {
      const items = Array.isArray(a.items) ? a.items.length : 0;
      return `${str(a.shop)} uchun ${String(items)} xil mahsulotli buyurtma tayyor. Tasdiqlaysizmi?`;
    }
    case 'record_payment':
      return `${str(a.shop)} dan ${som(Number(a.amount) || 0)} to‘lov yozildi.`;
    case 'open_page':
      return `${PAGE[str(a.page)] ?? 'Bo‘lim'} ochildi.`;
    case 'sales_report': {
      const p = PERIOD[str(a.period)] ?? 'Bugun';
      return `${p} savdo: ${som(mockNumber(p, 1_000_000, 20_000_000, 50_000))}.`;
    }
    default:
      return 'Bajarildi.';
  }
}
