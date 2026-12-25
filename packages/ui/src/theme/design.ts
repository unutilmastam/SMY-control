import { applyTheme, readStoredTheme, resolveTheme } from './theme';

/**
 * S4: ilova dizayni. `classic` — asosiy (oq kartalar, qizil urg'u); `soft` — yumshoq
 * (neumorfizm: bo'rtib chiqqan va ichiga botgan sirtlar, binafsha urg'u). Har ikkalasida
 * kunduzgi va tungi rejim ishlaydi. `<html data-design="soft">` — tokens.css va soft.css.
 */
export type DesignMode = 'classic' | 'soft';

export const DESIGN_STORAGE_KEY = 'smy-design';

export function isDesignMode(value: unknown): value is DesignMode {
  return value === 'classic' || value === 'soft';
}

export function readStoredDesign(): DesignMode {
  try {
    const v = localStorage.getItem(DESIGN_STORAGE_KEY);
    return isDesignMode(v) ? v : 'classic';
  } catch {
    return 'classic';
  }
}

export function applyDesign(mode: DesignMode): void {
  const root = document.documentElement;
  if (mode === 'soft') root.dataset.design = 'soft';
  else delete root.dataset.design;
  // Holat qatori rangi (theme-color) yangi sarlavha foniga moslanadi.
  applyTheme(resolveTheme(readStoredTheme()));
}

export function storeDesign(mode: DesignMode): void {
  try {
    if (mode === 'classic') localStorage.removeItem(DESIGN_STORAGE_KEY);
    else localStorage.setItem(DESIGN_STORAGE_KEY, mode);
  } catch {
    // xususiy rejim — saqlab bo'lmasa ham shu seansda ishlaydi
  }
}

/** Birinchi chizishdan oldin (main.tsx) — dizayn "sakrab" almashmasligi uchun. */
export function initDesign(): void {
  applyDesign(readStoredDesign());
}
