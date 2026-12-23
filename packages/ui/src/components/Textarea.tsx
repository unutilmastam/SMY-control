import type { ReactNode, Ref, TextareaHTMLAttributes } from 'react';
import { cn } from '../lib/cn';
import { Field, controlBoxClass, controlInputClass, controlStateClass } from './Field';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  containerClassName?: string;
  ref?: Ref<HTMLTextAreaElement>;
}

export function Textarea({
  label,
  hint,
  error,
  required,
  disabled,
  className,
  containerClassName,
  rows = 3,
  ...props
}: TextareaProps) {
  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={containerClassName}
    >
      {({ id, describedBy, invalid }) => (
        <div className={cn(controlBoxClass, controlStateClass(invalid, disabled), 'py-3')}>
          <textarea
            id={id}
            rows={rows}
            required={required}
            disabled={disabled}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            className={cn(controlInputClass, 'resize-y leading-normal', className)}
            {...props}
          />
        </div>
      )}
    </Field>
  );
}
