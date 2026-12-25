import { useId, type ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface FieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  className?: string;
  /** id va aria-describedby ni boshqaruvchi elementga uzatadi. */
  children: (ids: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode;
}

/** Yorliq + yordamchi matn + xato matni — barcha forma elementlari uchun umumiy. */
export function Field({ label, hint, error, required, className, children }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const invalid = Boolean(error);
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ');

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label ? (
        <label htmlFor={id} className="text-[13px] font-medium text-2">
          {label}
          {required ? (
            <span className="text-danger" aria-hidden>
              {' *'}
            </span>
          ) : null}
        </label>
      ) : null}
      {children({ id, describedBy: describedBy || undefined, invalid })}
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-sm text-3">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const controlBoxClass =
  // v5: oq maydon, 1px #E3E9F2 chegara, radius 10; fokus — ko'k chegara + yumshoq halqa.
  'ui-field flex w-full items-center gap-2.5 rounded-sm border bg-surface px-3.5 text-1 ' +
  'transition-[border-color,box-shadow] duration-(--dur) ease-out ' +
  'focus-within:border-primary focus-within:shadow-ring';

export function controlStateClass(invalid: boolean, disabled?: boolean): string {
  return cn(
    invalid ? 'border-danger' : 'border-input-border hover:border-border-strong',
    disabled && 'opacity-60 pointer-events-none',
  );
}

export const controlInputClass =
  'min-w-0 flex-1 bg-transparent text-md outline-none placeholder:text-3 focus-visible:outline-none';
