import { z } from 'zod';

/**
 * S3: SMY Control — monitoring, faoliyat jurnali, sessiyalar. Alohida kirish nuqtasi
 * (`@smy/shared/control`) — faqat kerakli sahifalar lazy yuklaydi.
 */

export const monitorProjectSchema = z.object({
  slug: z.string(),
  up: z.boolean().nullable(),
  checkedAt: z.string().nullable(),
  ms: z.number().nullable(),
  error: z.string().nullable(),
  /** Oxirgi 24 soatdagi ishlash foizi. */
  uptime: z.number().nullable(),
  /** Oxirgi tekshiruvlar: javob vaqti (ms) yoki null (xato). */
  history: z.array(z.number().nullable()),
});
export type MonitorProject = z.infer<typeof monitorProjectSchema>;

export const monitorSchema = z.object({
  lastRunAt: z.string().nullable(),
  items: z.array(monitorProjectSchema),
});
export type MonitorStatus = z.infer<typeof monitorSchema>;

export const activityItemSchema = z.object({
  id: z.number().int(),
  action: z.string(),
  entity: z.string(),
  project: z.string().nullable(),
  user: z.string().nullable(),
  ip: z.string().nullable(),
  details: z.unknown(),
  createdAt: z.string(),
});
export type ActivityItem = z.infer<typeof activityItemSchema>;
export const activityListSchema = z.object({ items: z.array(activityItemSchema) });

export const sessionItemSchema = z.object({
  id: z.number().int(),
  userAgent: z.string().nullable(),
  ip: z.string().nullable(),
  createdAt: z.string(),
});
export type SessionItem = z.infer<typeof sessionItemSchema>;
export const sessionListSchema = z.object({ items: z.array(sessionItemSchema) });

export const pushTestResultSchema = z.object({ devices: z.number().int() });

/** `Mozilla/5.0 (iPhone; ...) Safari` → "iPhone · Safari" (server va ilova bir xil). */
export function describeDevice(ua: string | null | undefined): string {
  if (!ua) return 'Noma’lum qurilma';
  const has = (...xs: string[]) => xs.some((x) => ua.includes(x));
  const os = has('iPhone')
    ? 'iPhone'
    : has('iPad')
      ? 'iPad'
      : has('Android')
        ? 'Android'
        : has('Windows')
          ? 'Windows'
          : has('Mac OS X', 'Macintosh')
            ? 'Mac'
            : has('Linux')
              ? 'Linux'
              : 'Qurilma';
  const browser = has('Edg/')
    ? 'Edge'
    : has('OPR/', 'Opera')
      ? 'Opera'
      : has('YaBrowser')
        ? 'Yandex'
        : has('Firefox/')
          ? 'Firefox'
          : has('Chrome/')
            ? 'Chrome'
            : has('Safari/')
              ? 'Safari'
              : 'brauzer';
  return `${os} · ${browser}`;
}
