import { ChevronsRight } from 'lucide-react';
import { animate, m, useMotionValue, useTransform } from 'motion/react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { haptic } from '../lib/haptic';
import { cn } from '../lib/cn';
import { SPRING } from '../lib/motion';
import { MotionScope } from '../lib/MotionScope';
import { Spinner } from './Spinner';
import type { StatusTone } from '@smy/shared';
import { accentTile, statusSolidClass, tileToneClass } from './tones';

export interface SwipeToConfirmProps {
  label: string;
  /** Kichik izoh ("Yandex Navigator ochiladi"). */
  hint?: string;
  icon?: ReactNode;
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  /** Jarayon rangi (qaysi holatga o'tadi). Yo'q bo'lsa — asosiy rang. */
  tone?: StatusTone;
  /** B86: yonib turgan, oqib turuvchi rangli fon; surilgan sari iz rangi almashadi. */
  vivid?: boolean;
}

const KNOB = 48;
const PAD = 6;
const THRESHOLD = 0.85;

/**
 * Surib tasdiqlash (kuryer "Qabul qilish", "Topshirdim") — tasodifiy bosishdan himoya.
 * Klaviaturada: tugmaga fokus + Enter.
 */
export function SwipeToConfirm({
  label,
  hint,
  icon = <ChevronsRight aria-hidden />,
  onConfirm,
  disabled = false,
  loading = false,
  className,
  tone,
  vivid = false,
}: SwipeToConfirmProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [max, setMax] = useState(0);
  const [done, setDone] = useState(false);
  const x = useMotionValue(0);
  const textOpacity = useTransform(x, [0, Math.max(max * 0.6, 1)], [1, 0]);
  // B68: surilgan sari iz (to'ldirish) kengayadi va trek rangi o'zgaradi.
  const fillWidth = useTransform(x, (v) => v + KNOB);
  const fillOpacity = useTransform(x, [0, 8], [0, 1]);
  const knobScale = useTransform(x, [0, Math.max(max, 1)], [1, 1.08]);
  // B86: surilgan sari iz ranglari aylanadi (oxirigacha har xil rang).
  const fillFilter = useTransform(
    x,
    (v) => `hue-rotate(${String(Math.round((v / Math.max(max, 1)) * 300))}deg) saturate(1.3)`,
  );

  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const measure = () => {
      setMax(Math.max(0, el.clientWidth - KNOB - PAD * 2));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  }, []);

  const busy = loading || done;

  const confirm = async () => {
    if (disabled || busy) return;
    setDone(true);
    haptic();
    void animate(x, max, SPRING);
    try {
      await onConfirm();
    } finally {
      setDone(false);
      void animate(x, 0, SPRING);
    }
  };

  return (
    <MotionScope>
      <div
        ref={trackRef}
        className={cn(
          'relative flex h-15 items-center rounded-xl p-1.5 select-none',
          vivid
            ? 'bg-grad-aurora text-on-tile animate-[barff-aurora_6s_linear_infinite,barff-aurora-glow_2.4s_ease-in-out_infinite]'
            : tone && accentTile[tone]
              ? cn(statusSolidClass[tone].split(' ')[0], tileToneClass[accentTile[tone]])
              : tone
                ? cn(statusSolidClass[tone], 'shadow-sm')
                : 'bg-primary text-on-primary shadow-primary',
          disabled && 'opacity-50',
          className,
        )}
      >
        <m.div
          aria-hidden
          style={
            vivid
              ? { width: fillWidth, opacity: fillOpacity, filter: fillFilter }
              : { width: fillWidth, opacity: fillOpacity }
          }
          className={cn(
            'pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 rounded-lg',
            vivid
              ? 'bg-grad-aurora-fill shadow-md animate-[barff-aurora_2.5s_linear_infinite]'
              : tone
                ? 'bg-on-primary/25'
                : 'bg-success shadow-md',
          )}
        />
        <m.div
          style={{ opacity: textOpacity }}
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pl-12 text-center"
        >
          <span className="text-md font-bold">{label}</span>
          {hint ? <span className="text-xs opacity-85">{hint}</span> : null}
        </m.div>
        <m.button
          type="button"
          aria-label={hint ? `${label}. ${hint}` : label}
          disabled={disabled || busy}
          drag={disabled || busy ? false : 'x'}
          dragConstraints={{ left: 0, right: max }}
          dragElastic={0}
          dragMomentum={false}
          style={{ x, scale: knobScale }}
          onDragEnd={() => {
            if (x.get() >= max * THRESHOLD) void confirm();
            else void animate(x, 0, SPRING);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              void confirm();
            }
          }}
          onClick={(e) => {
            e.preventDefault();
          }}
          className="relative z-1 grid size-12 cursor-grab touch-none place-items-center rounded-lg bg-surface text-fg shadow-md active:cursor-grabbing [&_svg]:size-6"
        >
          {busy ? (
            <Spinner size={24} />
          ) : disabled ? (
            icon
          ) : (
            <m.span
              className="grid place-items-center"
              animate={{ x: [0, 5, 0] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut', repeatDelay: 0.4 }}
            >
              {icon}
            </m.span>
          )}
        </m.button>
      </div>
    </MotionScope>
  );
}
