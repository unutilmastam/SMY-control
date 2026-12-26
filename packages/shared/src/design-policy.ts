import { z } from 'zod';

/**
 * B113 / S6: SMY Control loyiha ilovalarida qaysi dizaynlar yoqilganini boshqaradi.
 * Har ilova uchun: `classic` (Klassik) va `soft` (Yumshoq). Kamida bittasi yoqilgan.
 * Ikkalasi yoqilgan — foydalanuvchi Sozlamalar → Dizayn da tanlaydi; bittasi — shu
 * dizayn majburiy, tanlov qatori yashiriladi. (Fayl SMY Control bilan bir xil.)
 */
export const DESIGN_POLICY_APPS = ['admin', 'diler', 'ombor', 'kuryer'] as const;
export type DesignPolicyApp = (typeof DESIGN_POLICY_APPS)[number];

export const designAccessSchema = z
  .object({ classic: z.boolean(), soft: z.boolean() })
  .refine((a) => a.classic || a.soft, { error: 'Kamida bitta dizayn yoqilgan bo‘lishi kerak' });
export type DesignAccess = z.infer<typeof designAccessSchema>;

export const DESIGN_ACCESS_ALL: DesignAccess = { classic: true, soft: true };

export const designPolicySchema = z.object({
  admin: designAccessSchema.default(DESIGN_ACCESS_ALL),
  diler: designAccessSchema.default(DESIGN_ACCESS_ALL),
  ombor: designAccessSchema.default(DESIGN_ACCESS_ALL),
  kuryer: designAccessSchema.default(DESIGN_ACCESS_ALL),
});
export type DesignPolicy = z.infer<typeof designPolicySchema>;

export const DESIGN_POLICY_DEFAULTS: DesignPolicy = {
  admin: DESIGN_ACCESS_ALL,
  diler: DESIGN_ACCESS_ALL,
  ombor: DESIGN_ACCESS_ALL,
  kuryer: DESIGN_ACCESS_ALL,
};

/** Saqlangan qiymat → siyosat (buzilgan yoki yo'q bo'lsa — hammasi yoqilgan). */
export function parseDesignPolicy(value: unknown): DesignPolicy {
  const p = designPolicySchema.safeParse(value ?? {});
  return p.success ? p.data : DESIGN_POLICY_DEFAULTS;
}
