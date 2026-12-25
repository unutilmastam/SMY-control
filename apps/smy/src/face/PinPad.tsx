import { useTheme } from '@smy/ui';
import { cn } from '@smy/ui';
import { Delete, Moon, ShieldCheck, Sun, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PIN_LENGTH } from './pin';
import '../smy.css';

export type UnlockState = 'idle' | 'busy' | 'ok' | 'bad';

/** S5: Face ID belgisi (lucide ScanFace'dan ingichkaroq, qulf ekrani uchun). */
export function FaceGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M4 10V7a3 3 0 0 1 3-3h3M22 4h3a3 3 0 0 1 3 3v3M28 22v3a3 3 0 0 1-3 3h-3M10 28H7a3 3 0 0 1-3-3v-3" />
      <path d="M11.5 12v2.5M20.5 12v2.5M16 13v6h-1.5M12 21.5c2.2 2 5.8 2 8 0" />
    </svg>
  );
}

/** Markaziy halqa: kutish — qalqon va nur; tasdiq — yashil belgi; xato — qizil, silkinadi. */
export function UnlockRing({ state, icon }: { state: UnlockState; icon?: ReactNode }) {
  return (
    <div data-state={state} className={cn('u-ring', state === 'bad' && 'smy-shake')} aria-hidden>
      <div className="u-ring-in">
        {state === 'ok' ? (
          <svg viewBox="0 0 64 64" className="size-14">
            <path
              d="M16 33l11 11 22-24"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="smy-draw"
            />
          </svg>
        ) : state === 'bad' ? (
          <X className="size-12" strokeWidth={2.4} />
        ) : (
          (icon ?? (
            <ShieldCheck
              className={cn('size-12', state === 'busy' && 'smy-pulse')}
              strokeWidth={1.8}
            />
          ))
        )}
      </div>
    </div>
  );
}

export function PinDots({ filled, state }: { filled: number; state: UnlockState }) {
  const { t } = useTranslation();
  return (
    <div
      className={cn(
        'u-dots flex items-center justify-center gap-4',
        state === 'bad' && 'smy-shake',
      )}
      data-state={state}
      role="status"
      aria-label={t('smy.s5.pinEntered', { n: filled, total: PIN_LENGTH })}
    >
      {Array.from({ length: PIN_LENGTH }, (_, i) => (
        <span key={i} className="u-dot" data-on={i < filled} />
      ))}
    </div>
  );
}

/** 3×4 raqam paneli: 1–9, chapda pastda — ixtiyoriy tugma (Face ID), 0, o'chirish. */
export function Keypad({
  onDigit,
  onBack,
  left,
  disabled,
}: {
  onDigit: (d: string) => void;
  onBack: () => void;
  left?: ReactNode;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  return (
    <div className="grid grid-cols-3 place-items-center gap-x-6 gap-y-4">
      {keys.map((k) => (
        <button
          key={k}
          type="button"
          className="u-key"
          disabled={disabled}
          onClick={() => {
            onDigit(k);
          }}
        >
          {k}
        </button>
      ))}
      {left ?? <span className="size-18" aria-hidden />}
      <button
        type="button"
        className="u-key"
        disabled={disabled}
        onClick={() => {
          onDigit('0');
        }}
      >
        0
      </button>
      <button
        type="button"
        className="u-key u-key-flat"
        aria-label={t('smy.s5.backspace')}
        disabled={disabled}
        onClick={onBack}
      >
        <Delete className="size-7" strokeWidth={1.8} />
      </button>
    </div>
  );
}

/** Videodagidek: o'ng yuqorida quyosh/oy almashtirgich. */
export function ThemePill() {
  const { t } = useTranslation();
  const { resolved, setMode } = useTheme();
  const dark = resolved === 'dark';
  return (
    <button
      type="button"
      onClick={() => {
        setMode(dark ? 'light' : 'dark');
      }}
      aria-label={t('settings.theme')}
      aria-pressed={dark}
      className="u-key relative !h-11 !w-20 !rounded-full !text-base"
    >
      <span className="flex w-full items-center justify-between px-3 text-(--text-3)">
        <Sun className={cn('size-4.5', !dark && 'text-(--primary)')} />
        <Moon className={cn('size-4.5', dark && 'text-(--primary)')} />
      </span>
    </button>
  );
}
