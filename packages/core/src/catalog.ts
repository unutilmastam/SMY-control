import {
  fromBaseAmount,
  isJuiceFlavor,
  splitUnits,
  type AmountUnit,
  type LocalizedName,
  type MeasureUnit,
} from '@smy/shared';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

/** Joriy tilga mos nom (uz / uz-Cyrl / ru). */
export function pickName(name: LocalizedName, lang: string): string {
  if (lang === 'ru') return name.ru;
  if (lang === 'uz-Cyrl') return name.uzCyrl;
  return name.uz;
}

/** 350 → "350 ml", 1000 → "1 L", 1500 → "1,5 L"; og'irlik (B30): 500 g, 1,25 kg. */
export function volumeParts(
  amount: number,
  measureUnit: MeasureUnit = 'ml',
): { unit: AmountUnit; value: string } {
  return fromBaseAmount(amount, measureUnit);
}

/** Katalog matnlari: nom, hajm, ta'm — joriy tilda. */
export function useCatalogFormat() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  return useMemo(
    () => ({
      lang,
      name: (n: LocalizedName) => pickName(n, lang),
      /** Miqdor: ml/L yoki g/kg (`measureUnit`, B30). */
      volume: (amount: number, measureUnit: MeasureUnit = 'ml') => {
        const { unit, value } = volumeParts(amount, measureUnit);
        return t(`units.${unit}`, { value });
      },
      flavor: (f: string) => (isJuiceFlavor(f) ? t(`flavors.${f}`) : f),
      /** Blok + dona: "2 blok + 3 dona", "5 dona", "3 blok" (joriy tilda). */
      qty: (packs: number, loose = 0) => {
        const parts: string[] = [];
        if (packs > 0 || loose === 0) parts.push(t('units.packs', { count: packs }));
        if (loose > 0) parts.push(t('units.pcs', { count: loose }));
        return parts.join(' + ');
      },
      /** Jami donani blok + dona ko'rinishida. */
      units: (units: number, packSize: number) => {
        const sign = units < 0 ? '−' : '';
        const { packs, loose } = splitUnits(Math.abs(units), packSize);
        const parts: string[] = [];
        if (packs > 0 || loose === 0) parts.push(t('units.packs', { count: packs }));
        if (loose > 0) parts.push(t('units.pcs', { count: loose }));
        return sign + parts.join(' + ');
      },
    }),
    [t, lang],
  );
}

/** Ombor/qoldiq qatorlari: faqat `uz` va `ru` nomlari keladi (kirillda — lotin nomi). */
export function pickUzRuName(name: { uz: string; ru: string }, lang: string): string {
  return lang === 'ru' ? name.ru : name.uz;
}
