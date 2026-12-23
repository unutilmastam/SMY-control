import type { ReactNode } from 'react';
import type { IconProps } from './types';

/**
 * Barcha BARFF ikonkalari uchun umumiy `<svg>` qobig'i (24×24, chiziq 1.75). Har ikonka faqat
 * ichki shakllarni beradi — asosiy bundle'da atributlar takrorlanmaydi (docs/15 §C).
 */
export function SvgIcon({
  size = 24,
  title,
  children,
  ...props
}: IconProps & { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.75}
      viewBox="0 0 24 24"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
      {...props}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}
