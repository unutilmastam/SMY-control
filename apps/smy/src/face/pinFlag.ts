/** S5: PIN-kod o'rnatilganmi — boshlang'ich JS uchun yengil tekshiruv (hisoblash `pin.ts` da, lazy). */
export const PIN_KEY = 'smy.pin';

export function hasPin(): boolean {
  try {
    const v = JSON.parse(localStorage.getItem(PIN_KEY) ?? 'null') as {
      s?: unknown;
      h?: unknown;
    } | null;
    return typeof v?.s === 'string' && typeof v.h === 'string';
  } catch {
    return false;
  }
}
