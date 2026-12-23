import type { AppId, LicenseStatus, Role } from '@smy/shared';
import { createContext, use, type ComponentType, type ReactNode } from 'react';
import type { Messages } from '../i18n/uz';

export type NavLabelKey = `nav.${Extract<keyof Messages['nav'], string>}`;

export interface AppNavItem {
  key: string;
  /** Ilova ichidagi yo'l: `/`, `/orders` ... */
  to: string;
  label: NavLabelKey;
  icon: ReactNode;
  /** Berilmasa — ilovaning barcha rollari ko'radi. Server baribir tekshiradi (CLAUDE.md §4). */
  roles?: readonly Role[];
  /** Sahifa komponenti; berilmasa — "Tez orada". */
  component?: ComponentType;
  /** Menyuda ko'rsatilmaydi (faqat marshrut). */
  hidden?: boolean;
  /** B41: pastki panelda o'rtadagi ko'tarilgan dumaloq tugma. */
  primary?: boolean;
  /** B64: obuna holatiga ko'ra menyudan yashirish (SMY Control: "Obuna" tugmasi). */
  hideWhen?: (license: LicenseStatus | undefined) => boolean;
}

/** Menyuda yo'q qo'shimcha sahifa (mahsulot tafsiloti, forma ...). */
export interface AppExtraRoute {
  /** TanStack yo'li: `/product/$id`. */
  path: string;
  component: ComponentType;
  /** Menyuda qaysi band faol ko'rinsin (masalan `catalog`). */
  navKey?: string;
  roles?: readonly Role[];
}

/** `/product/$id` → `/product` (faol menyu bandini aniqlash uchun). */
export function staticPrefix(path: string): string {
  const i = path.indexOf('$');
  const head = i === -1 ? path : path.slice(0, i);
  return head.length > 1 ? head.replace(/\/$/, '') : head;
}

export interface AppNavGroup {
  title?: NavLabelKey;
  items: readonly AppNavItem[];
}

export interface AppDefinition {
  id: AppId;
  /** Ilova belgisi (login sahifasi, sidebar). */
  icon: ReactNode;
  /** Login sahifasidagi qisqa shior. */
  tagline: string;
  groups: readonly AppNavGroup[];
  /** Telefon pastki paneli (kalitlar). Berilmasa — birinchi 4 ta + "Ko'proq". */
  tabs?: readonly string[];
  /** Menyudan tashqari sahifalar. */
  routes?: readonly AppExtraRoute[];
  /** Profil sahifasidagi qo'shimcha havolalar (Diler: statistika, yuborilmaganlar). */
  profileLinks?: readonly AppProfileLink[];
  /** Har sahifa ustida (banner, fon sinxronlash) — ilovaga xos, masalan Diler offline banneri. */
  layoutExtra?: ComponentType;
  /**
   * Sahifa mazmuni kaliti (hook): o'zgarsa sahifa qayta quriladi — masalan SMY'da boshqa loyiha
   * tanlanganda barcha so'rovlar yangi loyiha uchun.
   */
  useContentKey?: () => string;
  /** B26 (R21): faqat telefon ko'rinishi (Kuryer). */
  phoneOnly?: boolean;
  /**
   * B31: sarlavhadagi qo'shimcha elementlar — `headerStart` qo'ng'iroqcha oldida (Kuryer: «Ish / Dam»),
   * `headerEnd` undan keyin (Kuryer: avatar). `themeButton: false` — mavzu tugmasi sarlavhada yo'q.
   */
  headerStart?: ComponentType;
  headerEnd?: ComponentType;
  themeButton?: boolean;
  /** B54: sarlavha oxirida aylana rasm (Sozlamalarga) — `headerEnd` bo'lmasa (Ombor). */
  headerAvatar?: boolean;
  /** B31: Sozlamalar sahifasidagi ilovaga xos bo'lim (Kuryer: ovoz, kunlik maqsad). */
  settingsExtra?: ComponentType;
  /** B33: pastki panel ko'rinishi — `accent` (Kuryer): to'liq rangli faol kapsula. */
  tabBar?: 'plain' | 'accent';
  /** B41: planshetda ham pastki panel (rail o'rniga) — Agent. */
  tabletTabs?: boolean;
  /** B98: ilovaning o'z kirish sahifasi (SMY Control — Face ID bilan, BARFF ko'rinishidan farqli). */
  loginPage?: ComponentType;
  /**
   * B108: kompyuter yon menyusi tepasidagi brend (standart — BARFF logosi + ilova nomi) va
   * foydalanuvchi kartasi ustidagi qo'shimcha blok (SMY Control: logo, "Premium" paneli).
   */
  sidebarBrand?: ComponentType;
  sidebarNote?: ComponentType;
}

export interface AppProfileLink {
  to: string;
  label: NavLabelKey;
  icon: ReactNode;
  /** Havola yonidagi son (masalan, yuborilmaganlar) — komponent. */
  badge?: ComponentType;
}

const DefinitionContext = createContext<AppDefinition | null>(null);
export const DefinitionProvider = DefinitionContext.Provider;

export function useAppDefinition(): AppDefinition {
  const def = use(DefinitionContext);
  if (!def) throw new Error('AppDefinition');
  return def;
}

/** Rol bo'yicha ko'rinadigan menyu. */
export function visibleGroups(
  def: AppDefinition,
  role: Role | undefined,
  license?: LicenseStatus,
): AppNavGroup[] {
  return def.groups
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (it) =>
          !it.hidden && !it.hideWhen?.(license) && (!it.roles || (role && it.roles.includes(role))),
      ),
    }))
    .filter((g) => g.items.length > 0);
}

export function allNavItems(def: AppDefinition): AppNavItem[] {
  return def.groups.flatMap((g) => g.items);
}
