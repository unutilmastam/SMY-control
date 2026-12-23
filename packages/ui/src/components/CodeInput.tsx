import { useId, useRef, type Ref } from 'react';
import { cn } from '../lib/cn';

export interface CodeInputProps {
  value: string;
  onValueChange: (value: string) => void;
  /** Hamma raqam kiritilganda (avtomatik yuborish). */
  onComplete?: (value: string) => void;
  length?: number;
  label: string;
  error?: string | null | undefined;
  disabled?: boolean;
  autoFocus?: boolean;
  ref?: Ref<HTMLInputElement>;
}

/**
 * Raqamli kod (B25 maxfiy kod): bitta yashirin `<input>` + ko'rinadigan katakchalar.
 * Bitta input — iOS "kodni to'ldirish", nusxa qo'yish va ekran o'quvchi to'g'ri ishlaydi.
 * Shrift 16px+ (iOS kattalashtirmaydi), katakcha ≥ 44px.
 */
export function CodeInput({
  value,
  onValueChange,
  onComplete,
  length = 5,
  label,
  error,
  disabled = false,
  autoFocus = false,
  ref,
}: CodeInputProps) {
  const id = useId();
  const inner = useRef<HTMLInputElement | null>(null);
  const digits = value.padEnd(length, ' ').slice(0, length).split('');
  const active = Math.min(value.length, length - 1);

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-2">
        {label}
      </label>
      <div
        className="group relative"
        onClick={() => {
          inner.current?.focus();
        }}
      >
        <input
          id={id}
          ref={(el) => {
            inner.current = el;
            if (typeof ref === 'function') ref(el);
            else if (ref) ref.current = el;
          }}
          value={value}
          disabled={disabled}
          autoFocus={autoFocus}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={length}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          className="absolute inset-0 z-10 h-full w-full cursor-text text-base opacity-0"
          onChange={(e) => {
            const next = e.target.value.replace(/\D/g, '').slice(0, length);
            onValueChange(next);
            if (next.length === length) onComplete?.(next);
          }}
        />
        <div className="flex justify-between gap-2" aria-hidden>
          {digits.map((d, i) => (
            <span
              key={i}
              className={cn(
                'grid h-14 flex-1 place-items-center rounded-md border bg-surface-solid font-heading text-2xl font-semibold tabular-nums transition-colors',
                error ? 'border-danger' : 'border-border-strong',
                i === active && !disabled
                  ? 'group-focus-within:border-primary group-focus-within:ring-2 group-focus-within:ring-primary-ring'
                  : null,
                disabled ? 'opacity-60' : null,
              )}
            >
              {d.trim() ? '•' : ''}
            </span>
          ))}
        </div>
      </div>
      {error ? (
        <p id={`${id}-err`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
