/**
 * Qaysi loyihada qaysi boshqaruv bo'limi bor. BARFF — to'liq (dizaynlar, hudud, tozalash, menyu tugmasi).
 * Boshqa loyihalar (masalan Unutilmas Ta'm — PHP sayt) faqat obuna, "Ilova haqida" va qulflashni qo'llaydi:
 * ularga BARFF sozlamalari ko'rsatilmaydi, bir-biriga aralashmaydi.
 */
export interface ProjectFeatures {
  region: boolean;
  cleanup: boolean;
  nav: boolean;
  designs: boolean;
  /** Admin ilovasidagi SINO tugmasini yoqish/o'chirish (Unutilmas Ta'm). */
  sino: boolean;
  /** Admin ilovasining ikkinchi dizaynini yoqish/o'chirish (Unutilmas Ta'm). */
  adminDesign: boolean;
}

const FULL: ProjectFeatures = {
  region: true,
  cleanup: true,
  nav: true,
  designs: true,
  sino: false,
  adminDesign: false,
};
const BASIC: ProjectFeatures = {
  region: false,
  cleanup: false,
  nav: false,
  designs: false,
  sino: false,
  adminDesign: false,
};
const UT: ProjectFeatures = { ...BASIC, sino: true, adminDesign: true };

const FULL_SLUGS = new Set(['barff']);

export function projectFeatures(slug: string | null | undefined): ProjectFeatures {
  if (slug && FULL_SLUGS.has(slug)) return FULL;
  return slug === 'unutilmastam' ? UT : BASIC;
}
