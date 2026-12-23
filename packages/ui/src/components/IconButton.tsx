import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { cn } from '../lib/cn';
import { buttonBaseClass, buttonVariantClass, type ButtonVariant } from './Button';
import { Spinner } from './Spinner';

export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'aria-label' | 'children'
> {
  /** Majburiy: ekran o'quvchi uchun nom (aria-label). */
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant;
  size?: 'md' | 'lg';
  loading?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function IconButton({
  label,
  icon,
  variant = 'secondary',
  size = 'md',
  loading = false,
  disabled,
  className,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      disabled={disabled ?? loading}
      aria-busy={loading || undefined}
      className={cn(
        buttonBaseClass,
        buttonVariantClass[variant],
        size === 'md' ? 'size-11 pointer-fine:size-10 rounded-md' : 'size-13 rounded-md',
        className,
      )}
      {...props}
    >
      {loading ? <Spinner /> : icon}
    </button>
  );
}
