import { z } from 'zod';
import { localizedNameSchema, measureUnitSchema, moneySchema } from './catalog';

/**
 * B80: Analitika — agent (o'z savdosi) va rahbariyat (butun savdo) uchun bitta javob:
 * moliya ko'rsatkichlari, kunlik dinamika, eng ko'p sotilgan mahsulotlar, eng faol magazinlar.
 */
export const ANALYTICS_PERIODS = ['day', 'week', 'month', 'quarter'] as const;
export type AnalyticsPeriod = (typeof ANALYTICS_PERIODS)[number];

/** Davr uzunligi (kun). */
export const ANALYTICS_PERIOD_DAYS: Record<AnalyticsPeriod, number> = {
  day: 1,
  week: 7,
  month: 30,
  quarter: 90,
};

/** Top ro'yxatlar uzunligi. */
export const ANALYTICS_TOP = 10;

export const analyticsQuerySchema = z.object({
  period: z.enum(ANALYTICS_PERIODS).default('week'),
});
export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;

export const analyticsSchema = z.object({
  period: z.enum(ANALYTICS_PERIODS),
  from: z.string(),
  to: z.string(),
  /** Savdo (bekor/rad qilinganlarsiz, yaratilgan sana bo'yicha). */
  sales: z.object({
    orders: z.number().int(),
    /** To'lanadigan summa (chegirmadan keyin). */
    amount: moneySchema,
    subtotal: moneySchema,
    discount: moneySchema,
    avgOrder: moneySchema,
    packs: z.number().int(),
    bonusPacks: z.number().int(),
    shops: z.number().int(),
    /** Oldingi shunday davr summasi (o'sish foizi uchun). */
    prevAmount: moneySchema,
  }),
  /** Pul oqimi. */
  money: z.object({
    /** Davrda yetkazilgan buyurtmalar summasi. */
    delivered: moneySchema,
    /** Davr buyurtmalari bo'yicha to'langan. */
    collected: moneySchema,
    /** Hozirgi ochiq qarz (barcha vaqt, yetkazilgan va to'liq to'lanmagan). */
    outstanding: moneySchema,
    cancelled: z.number().int(),
  }),
  days: z.array(z.object({ date: z.string(), orders: z.number().int(), amount: moneySchema })),
  products: z.array(
    z.object({
      id: z.string(),
      name: localizedNameSchema,
      imageUrl: z.string(),
      flavor: z.string(),
      volumeMl: z.number().int(),
      measureUnit: measureUnitSchema,
      packs: z.number().int(),
      amount: moneySchema,
    }),
  ),
  shops: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      orders: z.number().int(),
      amount: moneySchema,
      lastAt: z.string().nullable(),
    }),
  ),
  /** Faqat rahbariyat uchun (agentda bo'sh). */
  agents: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      orders: z.number().int(),
      amount: moneySchema,
    }),
  ),
});
export type Analytics = z.infer<typeof analyticsSchema>;
