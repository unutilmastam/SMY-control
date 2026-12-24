import { cn } from '../lib/cn';
import { SmyMark } from './SmyMark';

export interface LogoProps {
  /** auto — temaga qarab; onDark — doim oq yozuv (to'q fon ustida). */
  variant?: 'auto' | 'onDark' | 'onLight';
  className?: string;
}

/** SMY Control logotipi: olti burchakli "S" belgisi + nomi (SVG, rang tokenlardan). */
export function Logo({ variant = 'auto', className }: LogoProps) {
  return (
    <span
      role="img"
      aria-label="SMY Control"
      className={cn('inline-flex h-8 items-center gap-2 select-none', className)}
    >
      <SmyMark className="h-full w-auto shrink-0" />
      <span
        aria-hidden
        className={cn(
          'font-heading text-[0.55em] leading-none font-extrabold tracking-tight',
          variant === 'onDark' ? 'text-fg-inverse' : 'text-1',
        )}
      >
        SMY <span className="text-primary">Control</span>
      </span>
    </span>
  );
}
