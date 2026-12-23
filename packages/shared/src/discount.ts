import { z } from 'zod';

/**
 * B76: chegirma. Admin yoqadi va sozlaydi:
 *  - mahsulot bo'yicha foiz (masalan Olma 1L — 5%) — o'sha mahsulot qatoriga;
 *  - blok soni bo'yicha bosqichlar (masalan 50 blokdan — 3%, 100 dan — 5%) — buyurtmadagi jami
 *    pullik blok bo'yicha eng katta mos bosqich, mahsulot chegirmasidan qolgan summaga.
 * Chegirmani faqat server hisoblaydi; pul — butun so'm (yaxlitlanadi).
 */
const pctSchema = z.number().int().min(1).max(90);

export const discountRuleSchema = z.object({
  enabled: z.boolean(),
  products: z
    .array(z.object({ productId: z.string().min(1).max(40), pct: pctSchema }))
    .max(300)
    .refine((a) => new Set(a.map((p) => p.productId)).size === a.length, {
      error: 'mahsulot takrorlangan',
    }),
  tiers: z
    .array(z.object({ minPacks: z.number().int().min(1).max(100_000), pct: pctSchema }))
    .max(10)
    .refine((a) => new Set(a.map((p) => p.minPacks)).size === a.length, {
      error: 'bosqich takrorlangan',
    }),
});
export type DiscountRule = z.infer<typeof discountRuleSchema>;

export const DISCOUNT_RULE_DEFAULT: DiscountRule = { enabled: false, products: [], tiers: [] };

export function parseDiscountRule(v: unknown): DiscountRule {
  const r = discountRuleSchema.safeParse(v);
  return r.success ? r.data : DISCOUNT_RULE_DEFAULT;
}

export interface DiscountLine {
  productId: string;
  qtyPacks: number;
  /** Qator summasi (chegirmasiz). */
  lineTotal: number;
}

export interface DiscountResult {
  /** Mahsulot chegirmalari (faqat 0 dan katta). */
  products: { productId: string; pct: number; amount: number }[];
  /** Blok bosqichi (mos kelgan bo'lsa). */
  tier: { minPacks: number; pct: number; amount: number } | null;
  /** Jami chegirma. */
  total: number;
}

/** Hisob: avval mahsulot foizi, keyin qolgan summaga blok bosqichi. */
export function computeDiscount(
  lines: readonly DiscountLine[],
  rule: DiscountRule,
): DiscountResult {
  if (!rule.enabled) return { products: [], tier: null, total: 0 };
  const pctOf = new Map(rule.products.map((p) => [p.productId, p.pct]));
  const products: DiscountResult['products'] = [];
  let subtotal = 0;
  let packs = 0;
  let productAmount = 0;
  for (const l of lines) {
    subtotal += l.lineTotal;
    packs += l.qtyPacks;
    const pct = pctOf.get(l.productId);
    if (pct === undefined) continue;
    const amount = Math.round((l.lineTotal * pct) / 100);
    if (amount <= 0) continue;
    productAmount += amount;
    const prev = products.find((p) => p.productId === l.productId);
    if (prev) prev.amount += amount;
    else products.push({ productId: l.productId, pct, amount });
  }
  let tier: DiscountResult['tier'] = null;
  const best = [...rule.tiers]
    .filter((t) => packs >= t.minPacks)
    .sort((a, b) => b.minPacks - a.minPacks)[0];
  if (best) {
    const amount = Math.round(((subtotal - productAmount) * best.pct) / 100);
    if (amount > 0) tier = { minPacks: best.minPacks, pct: best.pct, amount };
  }
  const total = Math.min(productAmount + (tier?.amount ?? 0), subtotal);
  return { products, tier, total };
}

/** Qisman yig'ish/topshirishda: chegirma yangi summaga mutanosib kamayadi. */
export function scaleDiscount(discount: number, oldSubtotal: number, newSubtotal: number): number {
  if (discount <= 0 || oldSubtotal <= 0) return 0;
  return Math.min(Math.round((discount * newSubtotal) / oldSubtotal), newSubtotal);
}
