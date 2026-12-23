import { z } from 'zod';

// B102: alohida kirish nuqtasi (`@smy/shared/agent-cash`) — boshqa ilovalar bundle'iga tushmaydi.

/**
 * Agent "Naqd" kartasi davri: bugun, kecha (B107), oxirgi 7 kun, oxirgi 30 kun, hammasi,
 * tanlangan sana (B107, `date` bilan).
 */
export const CASH_PERIODS = ['day', 'yesterday', 'week', 'month', 'all', 'date'] as const;
export type CashPeriod = (typeof CASH_PERIODS)[number];

/** YYYY-MM-DD (Toshkent kuni). */
export const cashDateSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);

export const agentCashQuerySchema = z.object({
  period: z.enum(CASH_PERIODS).default('day'),
  /** B107: `period=date` uchun kun; berilmasa — bugun. */
  date: cashDateSchema.optional(),
});

/**
 * GET /agent/cash — agent sotuvlaridan olingan pul (barcha magazinlar bo'yicha, xuddi
 * "Qarzlar" kabi): naqd va o'tkazma alohida. Storno qilingan to'lovlar kirmaydi.
 */
export const agentCashSchema = z.object({
  period: z.enum(CASH_PERIODS),
  /** B107: `period=date` — ko'rsatilgan kun. */
  date: cashDateSchema.optional(),
  /** Naqd (so'm). */
  cash: z.number().int(),
  /** O'tkazma / onlayn (so'm). */
  transfer: z.number().int(),
  /** To'lovlar soni. */
  count: z.number().int().nonnegative(),
});
export type AgentCash = z.infer<typeof agentCashSchema>;
