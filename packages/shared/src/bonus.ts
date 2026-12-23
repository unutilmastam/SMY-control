import { z } from 'zod';

/**
 * B75: bonus — "N blok olgan magazinga M blok bepul". Admin qoidani belgilaydi va yoqadi;
 * agent o'z Sozlamalarida yoqadi, rasmiylashtirishda har magazin uchun o'zi hal qiladi.
 * Bonus miqdorini faqat server hisoblaydi (mijoz faqat "berilsinmi" deydi).
 *
 * B82: ikki mustaqil qoida — har biri alohida yoqiladi va sozlanadi, birga ham ishlaydi:
 * - `product` — har mahsulot o'zidan (10 blok Olma → +1 blok Olma);
 * - `order` — buyurtmadagi barcha mahsulot bloklari birga (6 Olma + 4 Anor = 10 → +1 blok;
 *   bonus mahsuloti — agent tanlagani yoki eng ko'p olingani).
 */
export const BONUS_SCOPES = ['product', 'order'] as const;
export type BonusScope = (typeof BONUS_SCOPES)[number];

export const bonusPartSchema = z.object({
  enabled: z.boolean(),
  /** Har shuncha blokka… */
  everyPacks: z.number().int().min(1).max(1000),
  /** …shuncha blok bonus. */
  bonusPacks: z.number().int().min(1).max(100),
});
export type BonusPart = z.infer<typeof bonusPartSchema>;

const PART_DEFAULT: BonusPart = { enabled: false, everyPacks: 10, bonusPacks: 1 };

/** B75/B81 eski ko'rinish (`{enabled, everyPacks, bonusPacks, scope}`) → B82. */
function upgrade(v: unknown): unknown {
  if (typeof v !== 'object' || v === null || 'product' in v || !('everyPacks' in v)) return v;
  const o = v as { enabled?: unknown; everyPacks?: unknown; bonusPacks?: unknown; scope?: unknown };
  const on = o.enabled === true;
  const part = { everyPacks: o.everyPacks, bonusPacks: o.bonusPacks };
  return {
    product: { ...part, enabled: on && o.scope !== 'order' },
    order: { ...part, enabled: on && o.scope === 'order' },
  };
}

/** Javob/so'rov sxemasi (bir yo'nalishli transform yo'q — javob serializatsiyasi uchun). */
export const bonusRuleSchema = z.object({ product: bonusPartSchema, order: bonusPartSchema });
export type BonusRule = z.infer<typeof bonusRuleSchema>;

export const BONUS_RULE_DEFAULT: BonusRule = { product: PART_DEFAULT, order: PART_DEFAULT };

/** Kamida bitta qoida yoqilgan — agentda bonus tugmasi ko'rinadi. */
export function bonusEnabled(rule: BonusRule): boolean {
  return rule.product.enabled || rule.order.enabled;
}

/** Bloklar soni bo'yicha bonus (faqat butun bloklar, ortiqcha dona — yo'q). */
export function bonusPacksFor(qtyPacks: number, part: BonusPart): number {
  if (!part.enabled || qtyPacks <= 0) return 0;
  return Math.floor(qtyPacks / part.everyPacks) * part.bonusPacks;
}

/**
 * Savat bo'yicha bonus qatorlari (0 lari tashlanadi).
 * `product` — har mahsulotga o'zidan; `order` — jami bloklar bo'yicha `pick` mahsulotiga
 * (savatda bo'lsa), aks holda eng ko'p olingan mahsulotga.
 * B84: ikkalasi yoqilsa — qo'shilmaydi, jami bonusi kattasi beriladi (teng bo'lsa — `product`).
 * B89: agent mahsulot tanlasa (`pick`, savatda bo'lsa) — butun bonus o'sha mahsulotdan, bitta qator.
 */
export function computeBonus(
  items: readonly { productId: string; qtyPacks: number }[],
  rule: BonusRule,
  pick?: string,
): { productId: string; packs: number }[] {
  const perProduct: { productId: string; packs: number }[] = [];
  for (const i of items) {
    const packs = bonusPacksFor(i.qtyPacks, rule.product);
    if (packs > 0) perProduct.push({ productId: i.productId, packs });
  }
  const total = items.reduce((a, i) => a + Math.max(i.qtyPacks, 0), 0);
  const together = bonusPacksFor(total, rule.order);
  const chosen = items.find((i) => i.productId === pick && i.qtyPacks > 0);
  const top = items.reduce<{ productId: string; qtyPacks: number } | undefined>(
    (best, i) => (best === undefined || i.qtyPacks > best.qtyPacks ? i : best),
    undefined,
  );
  const target = chosen ?? top;
  const orderLines =
    together > 0 && target ? [{ productId: target.productId, packs: together }] : [];
  const sum = (l: { packs: number }[]) => l.reduce((a, x) => a + x.packs, 0);
  const best = sum(orderLines) > sum(perProduct) ? orderLines : perProduct;
  const packs = sum(best);
  return chosen && packs > 0 ? [{ productId: chosen.productId, packs }] : best;
}

/** JSON (settings jadvali, eski ko'rinish ham) → qoida; buzuq bo'lsa standart. */
export function parseBonusRule(v: unknown): BonusRule {
  const r = bonusRuleSchema.safeParse(upgrade(v));
  return r.success ? r.data : BONUS_RULE_DEFAULT;
}
