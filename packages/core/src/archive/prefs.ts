/**
 * B63: "Hujjatlarni qurilmada saqlash" sozlamasi. Standart: kompyuterda (sichqoncha, keng ekran)
 * yoqilgan, telefonda o'chirilgan (xotira va trafik). Bu fayl asosiy bundle'da — kichik.
 */
const KEY = 'barff.docs.auto';

export function docsAutoDefault(): boolean {
  try {
    return window.matchMedia('(pointer: fine)').matches && window.innerWidth >= 1024;
  } catch {
    return false;
  }
}

export function docsAutoEnabled(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    return v === null ? docsAutoDefault() : v === '1';
  } catch {
    return false;
  }
}

export function setDocsAuto(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    // private rejim
  }
}

/** Buyurtma hujjatlarini ko'ra oladigan rollar (server: ORDER_VIEW). */
const DOC_ARCHIVE_ROLES: readonly string[] = [
  'AGENT',
  'ADMIN',
  'MANAGER',
  'ACCOUNTANT',
  'OWNER',
  'WAREHOUSE',
  'COURIER',
];

export function canArchiveDocs(role: string | undefined): boolean {
  return role !== undefined && DOC_ARCHIVE_ROLES.includes(role);
}
