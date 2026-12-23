import {
  formatPlateNumber,
  joinPlate,
  normalizePlateRegion,
  parsePlate,
  type ParsedPlate,
} from '@smy/shared';
import { useRef, useState, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Field } from './Field';

/** O'zbekiston bayrog'i (ko'k, oq, yashil; qizil chiziqlar) — SVG. */
function FlagUz({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 18" aria-hidden className={className}>
      <rect width="30" height="6" fill="var(--flag-uz-blue)" />
      <rect y="6" width="30" height="6" fill="var(--plate-bg)" />
      <rect y="12" width="30" height="6" fill="var(--flag-uz-green)" />
      <rect y="5.6" width="30" height="0.8" fill="var(--flag-uz-red)" />
      <rect y="11.6" width="30" height="0.8" fill="var(--flag-uz-red)" />
    </svg>
  );
}

const FRAME =
  'relative flex items-stretch rounded-[0.55em] border-[0.14em] border-plate-fg bg-plate-bg text-plate-fg';
const TEXT = 'font-heading font-black tracking-wide uppercase tabular-nums leading-none';

function Holes() {
  return (
    <>
      <span
        aria-hidden
        className="absolute top-1/2 left-[0.22em] size-[0.18em] -translate-y-1/2 rounded-full bg-plate-fg"
      />
      <span
        aria-hidden
        className="absolute top-1/2 right-[0.22em] size-[0.18em] -translate-y-1/2 rounded-full bg-plate-fg"
      />
    </>
  );
}

function Side() {
  return (
    <span className="flex shrink-0 flex-col items-center justify-center gap-[0.08em] pr-[0.7em] pl-[0.25em]">
      <FlagUz className="h-[0.42em] w-[0.7em] rounded-[0.05em]" />
      <span className="text-[0.4em] font-bold leading-none text-flag-uz-text">UZ</span>
    </span>
  );
}

/** Raqamni ko'rsatish (ro'yxat, karta). Erkin matn (eski yozuv) bo'lsa — oddiy matn. */
export function PlateBadge({
  value,
  className,
}: {
  value: string | null | undefined;
  className?: string;
}) {
  const p = parsePlate(value);
  if (!p) return value ? <span className={className}>{value}</span> : null;
  return (
    <span
      role="img"
      aria-label={`${p.region} ${p.number}`}
      className={cn(FRAME, 'inline-flex h-[1.9em] text-[13px] select-none', className)}
    >
      <Holes />
      <span
        className={cn(
          TEXT,
          'flex items-center border-r-[0.12em] border-plate-fg pr-[0.35em] pl-[0.85em] text-[1em]',
        )}
      >
        {p.region}
      </span>
      <span className={cn(TEXT, 'flex items-center px-[0.4em] text-[1em]')}>{p.number}</span>
      <Side />
    </span>
  );
}

export interface PlateInputProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Saqlangan qiymat ("01 A 123 EA") yoki bo'sh. */
  value: string;
  onValueChange: (value: string, parts: ParsedPlate) => void;
  className?: string;
  /** Hudud kodi maydonining ekran o'quvchi nomi. */
  regionLabel?: string;
}

/**
 * B49: avtomobil raqami maydoni — haqiqiy O'zbekiston raqami ko'rinishida: hudud kodi | raqam,
 * o'ngda bayroq va "UZ". Bo'sh joylar kulrang namuna ("01", "A 123 EA"), terilgani qora qalin.
 */
export function PlateInput({
  label,
  hint,
  error,
  value,
  onValueChange,
  className,
  regionLabel = 'Hudud kodi',
}: PlateInputProps) {
  const numberRef = useRef<HTMLInputElement>(null);
  const [parts, setParts] = useState<ParsedPlate>(
    () => parsePlate(value) ?? { region: '', number: '' },
  );
  const update = (next: ParsedPlate) => {
    setParts(next);
    onValueChange(joinPlate(next.region, next.number), next);
  };
  const input =
    'min-w-0 bg-transparent text-center outline-none placeholder:text-plate-muted ' + TEXT;
  return (
    <Field label={label} hint={hint} error={error} {...(className ? { className } : {})}>
      {({ id, describedBy, invalid }) => (
        <div
          className={cn(
            FRAME,
            'h-16 w-full max-w-sm text-[34px] transition-shadow duration-(--dur-fast) focus-within:shadow-ring sm:h-[4.5rem] sm:text-[38px]',
            invalid && 'border-danger',
          )}
        >
          <Holes />
          <input
            aria-label={regionLabel}
            inputMode="numeric"
            autoComplete="off"
            placeholder="01"
            value={parts.region}
            onChange={(e) => {
              const region = normalizePlateRegion(e.target.value);
              update({ ...parts, region });
              // 2 raqam terilgach — asosiy qismga o'tadi.
              if (region.length === 2 && parts.region.length < 2) numberRef.current?.focus();
            }}
            className={cn(input, 'w-[2.3em] shrink-0 pl-[0.45em]')}
          />
          <span aria-hidden className="my-0 w-[0.1em] shrink-0 bg-plate-fg" />
          <input
            ref={numberRef}
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="A 123 EA"
            value={parts.number}
            onChange={(e) => {
              update({ ...parts, number: formatPlateNumber(e.target.value) });
            }}
            className={cn(input, 'flex-1 px-[0.2em]')}
          />
          <Side />
        </div>
      )}
    </Field>
  );
}
