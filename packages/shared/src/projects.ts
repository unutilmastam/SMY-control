import { z } from 'zod';
import { SUBSCRIPTION_REASONS, SUBSCRIPTION_STATES } from './subscription';

const isoDate = z.iso.datetime({ offset: true });
const PROJECT_SLUG = /^[a-z][a-z0-9-]{1,38}[a-z0-9]$/;

/** Loyiha so'nggi 15 daqiqada bog'langan bo'lsa — "onlayn". */
export const PROJECT_ONLINE_MS = 15 * 60_000;

/** GET /vendor/projects — ro'yxatdagi bitta loyiha. */
export const projectSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  url: z.string().nullable(),
  isActive: z.boolean(),
  clientName: z.string(),
  plan: z.string(),
  monthlyFee: z.number().int(),
  state: z.enum(SUBSCRIPTION_STATES),
  reason: z.enum(SUBSCRIPTION_REASONS),
  paidUntil: isoDate,
  daysLeft: z.number().int(),
  lastSyncAt: isoDate.nullable(),
  appVersion: z.string().nullable(),
  online: z.boolean(),
});
export type ProjectSummary = z.infer<typeof projectSummarySchema>;

export const projectListSchema = z.object({ items: z.array(projectSummarySchema) });

/**
 * Domen oxiri (uz, com, ...) faqat harflardan — "diler.barff.uz01" kabi xatolarni ushlaydi.
 * `localhost` sinov uchun ruxsat.
 */
export function isPublicSiteUrl(v: string): boolean {
  const host = /^https?:\/\/(?:[^@/]*@)?([^/:?#]+)/i.exec(v)?.[1]?.toLowerCase() ?? '';
  if (host === 'localhost') return true;
  const tld = host.split('.').pop() ?? '';
  return host.includes('.') && /^(?:[a-z]{2,}|xn--[a-z0-9-]+)$/.test(tld);
}

export const createProjectSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(PROJECT_SLUG, 'lotin kichik harf, raqam va "-" (3–40 belgi)'),
  name: z.string().trim().min(2).max(120),
  url: z
    .url()
    .max(255)
    .startsWith('https://')
    .refine(isPublicSiteUrl, { error: 'manzil noto‘g‘ri (masalan https://dokon.uz)' })
    .nullable(),
  clientName: z.string().trim().min(2).max(160),
  plan: z.string().trim().min(1).max(40),
  monthlyFee: z.number().int().nonnegative().max(1_000_000_000_000),
  /** Sinov muddati (kun) — keyin to'lov qayd etiladi. */
  trialDays: z.number().int().min(0).max(365),
});
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const updateProjectSchema = z
  .object({
    name: createProjectSchema.shape.name.optional(),
    url: createProjectSchema.shape.url.optional(),
    clientName: createProjectSchema.shape.clientName.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { error: 'kamida bitta maydon' });
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

/** Loyihani ulash ma'lumoti. `connectKey` faqat yaratilganda/yangilanganda bir marta beriladi. */
export const projectConnectSchema = z.object({
  slug: z.string(),
  /** Loyiha `.env` iga yoziladigan SMY manzili. */
  smyUrl: z.string(),
  /** Ochiq imzo kaliti (base64url) — loyiha litsenziyani shu bilan tekshiradi. */
  publicKey: z.string(),
  connectKey: z.string().nullable(),
  lastSyncAt: isoDate.nullable(),
  lastSyncIp: z.string().nullable(),
  appVersion: z.string().nullable(),
  online: z.boolean(),
});
export type ProjectConnect = z.infer<typeof projectConnectSchema>;
