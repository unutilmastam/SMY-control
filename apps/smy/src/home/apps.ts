import { APPS, type AppId, type Role, type SubscriptionState } from '@smy/shared';

/** Loyihadagi boshqariladigan ilovalar (SMY o'zi kirmaydi). */
export const MANAGED_APPS = [
  'admin',
  'diler',
  'ombor',
  'kuryer',
] as const satisfies readonly AppId[];
export type ManagedApp = (typeof MANAGED_APPS)[number];

export const isManagedApp = (v: unknown): v is ManagedApp =>
  typeof v === 'string' && (MANAGED_APPS as readonly string[]).includes(v);

/** Ilova xodimlari soni (rol bo'yicha statistikadan). */
export function appUsers(app: ManagedApp, byRole: Record<string, number>): number {
  return APPS[app].roles.reduce((n, r: Role) => n + (byRole[r] ?? 0), 0);
}

/** Obuna to'xtasa — barcha ilovalar to'xtaydi (docs/09). */
export const appsRunning = (state: SubscriptionState) => state !== 'SUSPENDED';

/** "3 k 4 s" uchun kun/soat. */
export function uptimeParts(sec: number) {
  const d = Math.floor(sec / 86_400);
  const h = Math.floor((sec % 86_400) / 3600);
  return { d, h };
}

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;
/** 1536 → "1.5 KB" (1024 asosida). */
export function formatBytes(n: number): string {
  let v = n;
  let i = 0;
  while (v >= 1024 && i < UNITS.length - 1) {
    v /= 1024;
    i += 1;
  }
  const digits = v >= 100 || i === 0 ? 0 : 1;
  return `${v.toFixed(digits)} ${UNITS[i] ?? 'B'}`;
}
