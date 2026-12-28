import type { AssistantTool } from '@smy/shared/assistant';

/**
 * S13: SMY Control'dagi "Sinab ko'rish" uchun namuna funksiyalar va nomlar. Hammasi MOCK —
 * haqiqiy magazin yoki mahsulot emas; faqat yordamchi gapni qanday tushunishini ko'rsatadi.
 * Hech narsa bajarilmaydi.
 */
export const DEMO_ABOUT =
  'Savdo agenti ilovasi (namuna): magazinlardan buyurtma olish, qarz va to‘lovlar';

/** MOCK nomlar — o'xshash ismlar ataylab qo'shilgan (yordamchi qayta so'rashini ko'rish uchun). */
export const DEMO_CONTEXT = [
  'Magazinlar (MOCK): Nur market (egasi Alisher Karimov); Baraka do‘koni (egasi Dilshod Toshmatov);',
  'Oila savdo (egasi Alisher Rahimov); Mega mini market (egasi Sardor Yusupov); Yulduz oziq-ovqat (egasi Gulnora Aliyeva).',
  'Mahsulotlar (MOCK): Cola 1.5L; Cola 0.5L; Fanta 1L; Sprite 0.5L; Qulupnay sharbat 1L; Mineral suv 1.5L.',
  'Birliklar: blok, dona.',
].join('\n');

const period = {
  type: 'string' as const,
  enum: ['today', 'yesterday', 'week', 'month'],
  description: 'Davr: bugun, kecha, shu hafta, shu oy',
};

export const DEMO_TOOLS: AssistantTool[] = [
  {
    name: 'show_orders',
    description: 'Buyurtmalar ro‘yxatini ko‘rsatish (davr va holat bo‘yicha)',
    parameters: {
      type: 'object',
      properties: {
        period,
        status: {
          type: 'string',
          enum: ['all', 'new', 'on_the_way', 'delivered', 'cancelled'],
          description: 'Holat',
        },
      },
    },
  },
  {
    name: 'shop_debt',
    description: 'Magazinning qarzi qancha ekanini ko‘rsatish',
    parameters: {
      type: 'object',
      properties: { shop: { type: 'string', description: 'Magazin nomi (ro‘yxatdagidek)' } },
      required: ['shop'],
    },
  },
  {
    name: 'create_order',
    description: 'Magazinga yangi buyurtma tuzish (tasdiqlashdan oldin ko‘rsatiladi)',
    parameters: {
      type: 'object',
      properties: {
        shop: { type: 'string', description: 'Magazin nomi (ro‘yxatdagidek)' },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              product: { type: 'string', description: 'Mahsulot nomi (ro‘yxatdagidek)' },
              qty: { type: 'integer', description: 'Miqdor' },
              unit: { type: 'string', enum: ['blok', 'dona'] },
            },
            required: ['product', 'qty', 'unit'],
          },
        },
      },
      required: ['shop', 'items'],
    },
  },
  {
    name: 'record_payment',
    description: 'Magazindan olingan pulni (to‘lovni) yozish',
    parameters: {
      type: 'object',
      properties: {
        shop: { type: 'string', description: 'Magazin nomi (ro‘yxatdagidek)' },
        amount: { type: 'integer', description: 'Summa, so‘mda' },
        method: { type: 'string', enum: ['cash', 'card', 'transfer'] },
      },
      required: ['shop', 'amount'],
    },
  },
  {
    name: 'open_page',
    description: 'Ilovaning bo‘limini ochish',
    parameters: {
      type: 'object',
      properties: {
        page: {
          type: 'string',
          enum: ['home', 'orders', 'shops', 'debts', 'map', 'products', 'reports', 'settings'],
        },
      },
      required: ['page'],
    },
  },
  {
    name: 'sales_report',
    description: 'Savdo hisobotini ko‘rsatish (davr bo‘yicha)',
    parameters: { type: 'object', properties: { period } },
  },
];
