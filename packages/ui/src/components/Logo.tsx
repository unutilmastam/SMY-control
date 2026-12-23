import logoOnDark from '../../../../assets/brand/barff-logo-white.webp';
import logoOnLight from '../../../../assets/brand/barff-logo-dark.webp';
import { cn } from '../lib/cn';
import { useTheme } from '../theme/ThemeProvider';

export interface LogoProps {
  /** auto — temaga qarab; onDark — doim oq logo (yashil/to'q fon ustida). */
  variant?: 'auto' | 'onDark' | 'onLight';
  className?: string;
}

/** BARFF logotipi. Vektor (SVG) versiya kelguncha PNG (docs/SAVOLLAR.md #8). */
export function Logo({ variant = 'auto', className }: LogoProps) {
  const { resolved } = useTheme();
  const onDark = variant === 'onDark' || (variant === 'auto' && resolved === 'dark');
  return (
    <img
      src={onDark ? logoOnDark : logoOnLight}
      alt="BARFF"
      draggable={false}
      className={cn('h-8 w-auto select-none', className)}
    />
  );
}
