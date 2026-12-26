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
}

const FULL: ProjectFeatures = { region: true, cleanup: true, nav: true, designs: true };
const BASIC: ProjectFeatures = { region: false, cleanup: false, nav: false, designs: false };

const FULL_SLUGS = new Set(['barff']);

export function projectFeatures(slug: string | null | undefined): ProjectFeatures {
  return slug && FULL_SLUGS.has(slug) ? FULL : BASIC;
}
