import { Check, ChevronDown } from 'lucide-react';
import { Select as RSelect } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Field, controlBoxClass, controlStateClass } from './Field';
import { useUiStrings } from '../lib/ui-strings';

export interface SelectOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

export interface SelectProps {
  options: readonly SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  disabled?: boolean;
  name?: string;
  className?: string;
}

export const popoverPanelClass =
  'z-50 overflow-hidden rounded-md border border-border bg-bg-elevated text-1 shadow-lg ' +
  'data-[state=open]:animate-pop-in';

export function Select({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  label,
  hint,
  error,
  required,
  disabled,
  name,
  className,
}: SelectProps) {
  const ui = useUiStrings();
  placeholder ??= ui.choose;
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {({ id, describedBy, invalid }) => (
        <RSelect.Root
          value={value}
          defaultValue={defaultValue}
          onValueChange={onValueChange}
          disabled={disabled}
          required={required}
          name={name}
        >
          <RSelect.Trigger
            id={id}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            className={cn(
              controlBoxClass,
              controlStateClass(invalid, disabled),
              'h-11 cursor-pointer justify-between text-left text-md data-[placeholder]:text-3',
              'focus-visible:border-primary focus-visible:shadow-ring focus-visible:outline-none',
            )}
          >
            <RSelect.Value placeholder={placeholder} />
            <RSelect.Icon className="text-3">
              <ChevronDown size={20} aria-hidden />
            </RSelect.Icon>
          </RSelect.Trigger>
          <RSelect.Portal>
            <RSelect.Content
              position="popper"
              sideOffset={6}
              className={cn(
                popoverPanelClass,
                'max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width)',
              )}
            >
              <RSelect.Viewport className="p-1">
                {options.map((o) => (
                  <RSelect.Item
                    key={o.value}
                    value={o.value}
                    disabled={o.disabled}
                    className="relative flex min-h-11 cursor-pointer select-none items-center rounded-sm py-2 pr-3 pl-9 text-md outline-none data-[disabled]:opacity-50 data-[highlighted]:bg-surface-2"
                  >
                    <RSelect.ItemIndicator className="absolute left-2.5 flex text-primary">
                      <Check size={18} aria-hidden />
                    </RSelect.ItemIndicator>
                    <RSelect.ItemText>{o.label}</RSelect.ItemText>
                  </RSelect.Item>
                ))}
              </RSelect.Viewport>
            </RSelect.Content>
          </RSelect.Portal>
        </RSelect.Root>
      )}
    </Field>
  );
}
