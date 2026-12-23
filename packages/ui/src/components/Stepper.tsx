import { Minus, Plus } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { cn } from '../lib/cn';
import { useUiStrings } from '../lib/ui-strings';

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Ekran o'quvchi uchun (masalan "Anor sharbati, blok"). */
  label: string;
  /** Miqdor yonidagi birlik ("blok"). */
  unit?: string;
  /** `sm` — mahsulot kartasi (36px ko'rinish, bosish maydoni ≥ 44px). */
  size?: 'sm' | 'md' | 'lg';
  /** `solid` — to'liq yashil (katalog kartasi, preview.html). */
  tone?: 'default' | 'solid';
  disabled?: boolean;
  className?: string;
  decreaseLabel?: string;
  increaseLabel?: string;
  /** Raqam bosilganda (masalan katta raqamli klaviatura Sheet'ini ochish, docs/13 §3). */
  onValueClick?: () => void;
  /** Raqam tugmasining ekran o'quvchi nomi ("Miqdorni kiritish"). */
  valueClickLabel?: string;
}

const HOLD_DELAY = 400;
const HOLD_INTERVAL = 80;

function useHoldRepeat(
  value: number,
  onChange: (v: number) => void,
  min: number,
  max: number,
  step: number,
) {
  const latest = useRef({ value, onChange, min, max, step });
  useLayoutEffect(() => {
    latest.current = { value, onChange, min, max, step };
  });
  const timers = useRef<{ delay?: number; repeat?: number }>({});

  const stop = () => {
    window.clearTimeout(timers.current.delay);
    window.clearInterval(timers.current.repeat);
    timers.current = {};
  };
  useEffect(() => stop, []);

  const bump = (dir: 1 | -1) => {
    const l = latest.current;
    const next = Math.min(l.max, Math.max(l.min, l.value + dir * l.step));
    if (next !== l.value) {
      l.value = next;
      l.onChange(next);
    }
  };

  const start = (dir: 1 | -1) => {
    bump(dir);
    timers.current.delay = window.setTimeout(() => {
      timers.current.repeat = window.setInterval(() => {
        bump(dir);
      }, HOLD_INTERVAL);
    }, HOLD_DELAY);
  };

  return { start, stop, bump };
}

/** Miqdor tanlash: −/+; uzoq bosilsa tez o'zgaradi. */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  step = 1,
  label,
  unit,
  size = 'md',
  tone = 'default',
  disabled = false,
  className,
  decreaseLabel,
  increaseLabel,
  onValueClick,
  valueClickLabel,
}: StepperProps) {
  const ui = useUiStrings();
  decreaseLabel ??= ui.decrease;
  increaseLabel ??= ui.increase;
  valueClickLabel ??= ui.enterQty;
  const { start, stop, bump } = useHoldRepeat(value, onChange, min, max, step);

  const solid = tone === 'solid';
  const btn = cn(
    'relative grid place-items-center rounded-full transition-colors duration-(--dur-fast) cursor-pointer [&_svg]:stroke-[2.6]',
    'active:scale-95 disabled:pointer-events-none disabled:opacity-40',
    solid ? 'text-on-primary hover:bg-on-primary/15' : 'text-primary hover:bg-primary-soft',
    size === 'sm' && 'size-9 after:absolute after:-inset-1 after:content-[""]',
    size === 'md' && 'size-11',
    size === 'lg' && 'size-14',
  );
  const iconSize = size === 'sm' ? 16 : size === 'md' ? 20 : 24;

  const onDown = (dir: 1 | -1) => (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    start(dir);
  };
  const onKey = (dir: 1 | -1) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      bump(dir);
    }
  };

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex items-center rounded-full',
        solid
          ? 'bg-primary text-on-primary shadow-primary'
          : 'border border-border/70 bg-surface-2',
        disabled && 'opacity-60',
        className,
      )}
    >
      <button
        type="button"
        aria-label={decreaseLabel}
        disabled={disabled || value <= min}
        onPointerDown={onDown(-1)}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={onKey(-1)}
        className={btn}
      >
        <Minus size={iconSize} aria-hidden />
      </button>
      {onValueClick ? (
        <button
          type="button"
          onClick={onValueClick}
          disabled={disabled}
          aria-label={`${valueClickLabel}: ${String(value)}${unit ? ` ${unit}` : ''}`}
          className={cn(
            'relative cursor-pointer rounded-sm px-1 text-center font-display font-bold tabular-nums',
            'underline decoration-current/30 decoration-dotted underline-offset-4',
            'focus-visible:shadow-ring focus-visible:outline-none',
            size === 'sm' && 'h-9 min-w-7 text-sm',
            size === 'md' && 'h-11 min-w-12 text-lg',
            size === 'lg' && 'h-14 min-w-12 text-2xl',
          )}
        >
          <span aria-live="polite">{value}</span>
        </button>
      ) : (
        <output
          aria-live="polite"
          className={cn(
            'px-1 text-center font-display font-bold tabular-nums',
            size === 'sm' && 'min-w-7 text-sm',
            size === 'md' && 'min-w-12 text-lg',
            size === 'lg' && 'min-w-12 text-2xl',
          )}
        >
          {value}
          {unit ? <span className="sr-only"> {unit}</span> : null}
        </output>
      )}
      <button
        type="button"
        aria-label={increaseLabel}
        disabled={disabled || value >= max}
        onPointerDown={onDown(1)}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={onKey(1)}
        className={btn}
      >
        <Plus size={iconSize} aria-hidden />
      </button>
    </div>
  );
}
