import type { InputHTMLAttributes, ReactNode, Ref } from 'react';
import { cn } from '../lib/cn';
import { Field, controlBoxClass, controlInputClass, controlStateClass } from './Field';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
  /** Kiritish maydoni ichida o'ngdagi matn (masalan "so'm"). */
  suffix?: ReactNode;
  containerClassName?: string;
  ref?: Ref<HTMLInputElement>;
}

export function Input({
  label,
  hint,
  error,
  iconLeft,
  iconRight,
  suffix,
  required,
  disabled,
  className,
  containerClassName,
  ...props
}: InputProps) {
  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={containerClassName}
    >
      {({ id, describedBy, invalid }) => (
        <div
          className={cn(controlBoxClass, controlStateClass(invalid, disabled), 'h-11', className)}
        >
          {iconLeft ? <span className="flex text-3 [&_svg]:size-5">{iconLeft}</span> : null}
          <input
            id={id}
            required={required}
            disabled={disabled}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            className={cn(controlInputClass, 'h-full')}
            {...props}
          />
          {suffix ? <span className="text-sm font-medium text-3">{suffix}</span> : null}
          {iconRight ? <span className="flex text-3 [&_svg]:size-5">{iconRight}</span> : null}
        </div>
      )}
    </Field>
  );
}
