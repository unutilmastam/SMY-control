import type { SVGProps } from 'react';

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'width' | 'height'> {
  /** px: 16 matn ichida, 20 tugma, 24 tab bar, 28–32 KPI, 48–64 bo'sh holat (docs/05 §3). */
  size?: number | string;
  /** Berilsa — ikonka ekran o'quvchiga e'lon qilinadi, aks holda aria-hidden. */
  title?: string;
}
