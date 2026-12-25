import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../lib/cn';

export interface SwitchProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'onChange' | 'value'
> {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Ekranda ko'rinadigan yorliq bo'lmasa — majburiy. */
  'aria-label'?: string;
}

/** iOS uslubidagi o'chirgich (yoqilgan/o'chirilgan). Bosish maydoni ≥ 44px. */
export function Switch({ checked, onCheckedChange, className, disabled, ...props }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => {
        onCheckedChange(!checked);
      }}
      className={cn(
        'ui-switch relative inline-flex h-7.5 w-12.5 shrink-0 cursor-pointer items-center rounded-full p-0.5',
        'transition-colors duration-(--dur) ease-out disabled:cursor-not-allowed disabled:opacity-50',
        'after:absolute after:-inset-2 after:content-[""]',
        'focus-visible:shadow-ring focus-visible:outline-none',
        checked ? 'bg-primary' : 'bg-surface-3',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          'ui-switch-k size-6.5 rounded-full bg-surface shadow-sm ring-1 ring-border transition-transform duration-(--dur) ease-out dark:bg-fg',
          checked ? 'translate-x-5' : 'translate-x-0',
        )}
      />
    </button>
  );
}
