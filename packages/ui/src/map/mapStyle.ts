import type { CustomizationConfig } from '@yandex/ymaps3-types';
import type { ResolvedTheme } from '../theme/theme';

/**
 * Xarita stili — ranglar kodda yozilmaydi, `design/tokens.css` o'zgaruvchilaridan
 * ish vaqtida o'qiladi (CLAUDE.md §9). B24 (R13): xarita har doim yorug' — tokenlar xarita
 * konteyneridan (`data-theme="light"`) o'qiladi, ilova qorong'i bo'lsa ham.
 */
function reader(host?: Element | null): (name: string) => string | null {
  return (name) => {
    if (typeof document === 'undefined') return null;
    const value = getComputedStyle(host ?? document.documentElement)
      .getPropertyValue(name)
      .trim();
    return value === '' ? null : value;
  };
}

export function mapCustomization(theme: ResolvedTheme, host?: Element | null): CustomizationConfig {
  const token = reader(host);
  const land = token(theme === 'dark' ? '--bg' : '--surface-2');
  const water = token('--info-soft');
  const park = token(theme === 'dark' ? '--surface-3' : '--brf-100');
  const road = token(theme === 'dark' ? '--surface-3' : '--surface');
  const label = token('--text-2');
  const items: CustomizationConfig = [];
  if (land)
    items.push({
      tags: { any: ['landscape', 'admin'] },
      elements: 'geometry',
      stylers: [{ color: land }],
    });
  if (water && theme === 'light')
    items.push({ tags: { any: ['water'] }, elements: 'geometry', stylers: [{ color: water }] });
  if (park)
    items.push({
      tags: { any: ['park', 'national_park', 'vegetation'] },
      elements: 'geometry',
      stylers: [{ color: park }],
    });
  if (road)
    items.push({ tags: { any: ['road'] }, elements: 'geometry.fill', stylers: [{ color: road }] });
  if (label) items.push({ elements: 'label.text.fill', stylers: [{ color: label }] });
  // Keraksiz POI'lar — magazin markerlari ko'rinib tursin.
  items.push({ tags: { any: ['poi'] }, elements: 'label.icon', stylers: [{ visibility: 'off' }] });
  return items;
}

/**
 * Gibrid (R14): sxema qatlamidan faqat yo'llar (sariq) va nomlar — ko'chalar, uy raqamlari —
 * qoladi (yer, suv, bino — shaffof), ostida sputnik surati ko'rinadi. Elementlar nomlari
 * `@yandex/ymaps3-types` `CustomizationElements` dan (taxmin emas).
 */
export function hybridCustomization(host?: Element | null): CustomizationConfig {
  const token = reader(host);
  const road = token('--map-hybrid-road');
  const label = token('--map-hybrid-label');
  const halo = token('--map-hybrid-halo');
  const items: CustomizationConfig = [
    {
      tags: {
        any: [
          'landscape',
          'land',
          'water',
          'park',
          'national_park',
          'vegetation',
          'urban_area',
          'terrain',
          'structure',
          'building',
          'admin',
        ],
      },
      elements: 'geometry',
      stylers: [{ visibility: 'off' }],
    },
    {
      tags: { any: ['road'] },
      elements: 'geometry',
      stylers: road ? [{ color: road, opacity: 0.85 }] : [{ opacity: 0.6 }],
    },
    { tags: { any: ['poi'] }, elements: 'label.icon', stylers: [{ visibility: 'off' }] },
  ];
  // Ko'cha nomlari va uy raqamlari sputnik suratida o'qilsin: oq matn + to'q kontur.
  if (label) items.push({ elements: 'label.text.fill', stylers: [{ color: label }] });
  if (halo)
    items.push({ elements: 'label.text.outline', stylers: [{ color: halo, opacity: 0.85 }] });
  return items;
}
