import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';
import { THEME_COLORS, THEME_FONT_SIZES, THEME_RADII, THEME_SHADOWS } from './tw-theme';

const shadowNames: readonly string[] = THEME_SHADOWS;
// `shadow-primary` — --shadow-primary (rangli soya), shadow rangi emas.
const isShadowColor = (v: string) => THEME_COLORS.includes(v) && !shadowNames.includes(v);

const twMerge = extendTailwindMerge({
  override: {
    classGroups: {
      'shadow-color': [{ shadow: [isShadowColor] }],
    },
    theme: {
      color: [...THEME_COLORS],
      text: [...THEME_FONT_SIZES],
      shadow: [...THEME_SHADOWS],
      radius: [...THEME_RADII],
      font: ['display', 'body', 'mono'],
    },
  },
  extend: {
    classGroups: {
      // styles/theme.css dagi maxsus utility'lar
      'text-color': ['text-1', 'text-2', 'text-3'],
    },
  },
});

/** Klasslarni birlashtiradi; ziddiyatda keyingisi ustun (className orqali override ishlaydi). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
