import { z } from 'zod';

/**
 * B113 / S6: SMY Control loyiha ilovalarida qaysi dizaynlar yoqilganini boshqaradi.
 * Har ilova uchun: `classic` (Klassik), `soft` (Yumshoq) va `softClassic` (Klassik silliq —
 * yumshoq shakl, ilovaning klassik ranglari; B114, hozircha faqat Agent). Kamida bittasi yoqilgan.
 * Bir nechtasi yoqilgan — foydalanuvchi Sozlamalar → Dizayn da tanlaydi; bittasi — shu
 * dizayn majburiy, tanlov qatori yashiriladi. (Fayl SMY Control bilan bir xil.)
 */
export const DESIGN_POLICY_APPS = ['admin', 'diler', 'ombor', 'kuryer'] as const;
export type DesignPolicyApp = (typeof DESIGN_POLICY_APPS)[number];

/** B114: "Klassik silliq" dizayni bor ilovalar. */
export const SOFT_CLASSIC_APPS: readonly DesignPolicyApp[] = ['diler'];

export const designAccessSchema = z
  .object({ classic: z.boolean(), soft: z.boolean(), softClassic: z.boolean().default(false) })
  .refine((a) => a.classic || a.soft || a.softClassic, {
    error: 'Kamida bitta dizayn yoqilgan bo‘lishi kerak',
  });
export type DesignAccess = z.infer<typeof designAccessSchema>;

export const DESIGN_ACCESS_ALL: DesignAccess = { classic: true, soft: true, softClassic: false };
/** Agent: uchala dizayn yoqilgan. */
const DILER_ACCESS_ALL: DesignAccess = { classic: true, soft: true, softClassic: true };

export const designPolicySchema = z.object({
  admin: designAccessSchema.default(DESIGN_ACCESS_ALL),
  diler: designAccessSchema.default(DILER_ACCESS_ALL),
  ombor: designAccessSchema.default(DESIGN_ACCESS_ALL),
  kuryer: designAccessSchema.default(DESIGN_ACCESS_ALL),
});
export type DesignPolicy = z.infer<typeof designPolicySchema>;

export const DESIGN_POLICY_DEFAULTS: DesignPolicy = {
  admin: DESIGN_ACCESS_ALL,
  diler: DILER_ACCESS_ALL,
  ombor: DESIGN_ACCESS_ALL,
  kuryer: DESIGN_ACCESS_ALL,
};

/** Saqlangan qiymat → siyosat (buzilgan yoki yo'q bo'lsa — hammasi yoqilgan). */
export function parseDesignPolicy(value: unknown): DesignPolicy {
  const p = designPolicySchema.safeParse(value ?? {});
  return p.success ? p.data : DESIGN_POLICY_DEFAULTS;
}
