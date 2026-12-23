import { Role } from './roles';

/** 5 ta PWA ilova (docs/00 §2). Har biri faqat o'z rollarini kiritadi. */
export const APP_IDS = ['admin', 'diler', 'ombor', 'kuryer', 'smy'] as const;
export type AppId = (typeof APP_IDS)[number];

export interface AppInfo {
  id: AppId;
  name: string;
  /** Ilova yo'li (`/diler/`). */
  base: string;
  roles: readonly Role[];
  /** Portal (`/`) ro'yxatida ko'rsatiladimi. SMY — yo'q (manzili faqat ITcoDe'ga ma'lum). */
  inPortal: boolean;
}

export const APPS: Readonly<Record<AppId, AppInfo>> = {
  admin: {
    id: 'admin',
    name: 'BARFF Admin',
    base: '/admin/',
    roles: [Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT, Role.OWNER],
    inPortal: true,
  },
  diler: { id: 'diler', name: 'BARFF Agent', base: '/diler/', roles: [Role.AGENT], inPortal: true },
  ombor: {
    id: 'ombor',
    name: 'BARFF Ombor',
    base: '/ombor/',
    roles: [Role.WAREHOUSE],
    inPortal: true,
  },
  kuryer: {
    id: 'kuryer',
    name: 'BARFF Kuryer',
    base: '/kuryer/',
    roles: [Role.COURIER],
    inPortal: true,
  },
  smy: { id: 'smy', name: 'SMY Control', base: '/', roles: [Role.VENDOR], inPortal: false },
};

/** Portalda ko'rinadigan ilovalar (SMY yo'q). */
export const PORTAL_APPS: readonly AppInfo[] = Object.values(APPS).filter((a) => a.inPortal);

/** Rol uchun to'g'ri ilova (boshqa ilovaga kirsa — shu yerga havola). */
export function appForRole(role: Role): AppInfo {
  const app = Object.values(APPS).find((a) => a.roles.includes(role));
  if (!app) throw new Error(`Rol uchun ilova yo'q: ${role}`);
  return app;
}

export function canUseApp(appId: AppId, role: Role): boolean {
  return APPS[appId].roles.includes(role);
}
