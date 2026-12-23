import { buttonClass, cn, toast } from '@smy/ui';
import type { TFunction } from 'i18next';
import { BadgeCheck, Check, Cog, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';

/**
 * B72: yangi versiya oynasi — ekran o'rtasida. "Yangilash" bosilganda shesterna aylanadi,
 * chiziq 3 soniyada to'ladi, OK belgisi chiqadi, oyna mayda zarrachalarga bo'linib sochiladi,
 * keyin yangi versiya yuklanadi. "Keyinroq" — oyna yopiladi, kichik eslatma qoladi.
 * `prefers-reduced-motion`: aylanish va zarrachalarsiz, oddiy so'nish.
 */
export const UPDATE_FILL_MS = 3000;
const CHECK_MS = 900;
export const BURST_MS = 1200;

/** Zarracha ranglari — tokenlar (sharbat palitrasi + ilova rangi). */
const PARTICLE_COLORS = [
  'var(--primary)',
  'var(--info)',
  'var(--success)',
  'var(--juice-apelsin)',
  'var(--juice-granat)',
  'var(--juice-multifrukt)',
  'var(--juice-qulupnay)',
  'var(--juice-olma)',
];

type Phase = 'idle' | 'updating' | 'done' | 'burst';

const reducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function animate(
  el: Element | null,
  frames: Keyframe[],
  opts: KeyframeAnimationOptions,
): Animation | null {
  if (!el || typeof el.animate !== 'function') return null;
  return el.animate(frames, opts);
}

/** Oyna maydonidan zarrachalar: har biri tashqariga uchib, aylanib, so'nadi. */
function burst(layer: HTMLElement, card: HTMLElement): void {
  const r = card.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const count = 80;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    const size = 7 + Math.random() * 11;
    const x = r.left + Math.random() * r.width;
    const y = r.top + Math.random() * r.height;
    const color = PARTICLE_COLORS[i % PARTICLE_COLORS.length] ?? 'var(--primary)';
    p.setAttribute('aria-hidden', 'true');
    p.style.cssText = `position:fixed;left:${String(x)}px;top:${String(y)}px;width:${String(size)}px;height:${String(size)}px;background:${color};border-radius:${i % 3 === 0 ? '9999px' : '2px'};pointer-events:none;`;
    layer.appendChild(p);
    const dx = (x - cx) * (0.6 + Math.random() * 1.2) + (Math.random() - 0.5) * 120;
    const dy = (y - cy) * (0.6 + Math.random() * 1.2) + (Math.random() - 0.5) * 120 - 40;
    const rot = (Math.random() - 0.5) * 720;
    animate(
      p,
      [
        { transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 },
        {
          transform: `translate(${String(dx * 0.55)}px, ${String(dy * 0.55)}px) rotate(${String(rot * 0.5)}deg) scale(0.9)`,
          opacity: 1,
          offset: 0.5,
        },
        {
          transform: `translate(${String(dx)}px, ${String(dy)}px) rotate(${String(rot)}deg) scale(0.2)`,
          opacity: 0,
        },
      ],
      {
        duration: BURST_MS * (0.6 + Math.random() * 0.4),
        delay: Math.random() * 120,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards',
      },
    );
  }
}

export function UpdateDialog({
  t,
  onApply,
  onLater,
}: {
  t: TFunction;
  onApply: () => void;
  onLater: () => void;
}) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [filled, setFilled] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const check = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    primary.current?.focus();
    animate(
      card.current,
      [
        { transform: 'translateY(16px) scale(0.92)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: reducedMotion() ? 0 : 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    );
  }, []);

  useEffect(() => {
    if (phase === 'updating') {
      // Chiziq 0 → 100% (keyingi kadrda — CSS o'tish boshlanishi uchun).
      const raf = window.requestAnimationFrame(() => {
        setFilled(true);
      });
      const id = window.setTimeout(() => {
        setPhase('done');
      }, UPDATE_FILL_MS);
      return () => {
        window.cancelAnimationFrame(raf);
        window.clearTimeout(id);
      };
    }
    if (phase === 'done') {
      animate(
        check.current,
        [
          { transform: 'scale(0) rotate(-45deg)', opacity: 0 },
          { transform: 'scale(1.18) rotate(0)', opacity: 1, offset: 0.6 },
          { transform: 'scale(1)', opacity: 1 },
        ],
        { duration: reducedMotion() ? 0 : 520, easing: 'ease-out', fill: 'forwards' },
      );
      const id = window.setTimeout(() => {
        setPhase('burst');
      }, CHECK_MS);
      return () => {
        window.clearTimeout(id);
      };
    }
    if (phase === 'burst') {
      const still = reducedMotion();
      if (!still && layer.current && card.current) burst(layer.current, card.current);
      animate(
        card.current,
        [
          { opacity: 1, transform: 'scale(1)', filter: 'blur(0)' },
          { opacity: 0, transform: 'scale(1.06)', filter: 'blur(6px)' },
        ],
        { duration: still ? 200 : 260, easing: 'ease-in', fill: 'forwards' },
      );
      const id = window.setTimeout(onApply, still ? 250 : BURST_MS);
      return () => {
        window.clearTimeout(id);
      };
    }
    return undefined;
  }, [phase, onApply]);

  const busy = phase !== 'idle';
  return (
    <div
      ref={layer}
      className={cn(
        'fixed inset-0 z-50 grid place-items-center bg-overlay p-6 transition-opacity duration-(--dur-slow)',
        phase === 'burst' && 'bg-transparent',
      )}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !busy) onLater();
      }}
    >
      <div
        ref={card}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="pwa-update-title"
        aria-describedby="pwa-update-text"
        aria-busy={busy}
        className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl border border-border bg-surface p-6 text-center shadow-lg"
      >
        <div className="relative grid size-24 place-items-center">
          {phase === 'done' || phase === 'burst' ? (
            <div
              ref={check}
              className="grid size-24 place-items-center rounded-full bg-success text-on-primary shadow-md"
            >
              <Check aria-hidden strokeWidth={3} className="size-12" />
            </div>
          ) : (
            <div className="relative grid size-24 place-items-center overflow-hidden rounded-xl bg-linear-to-br from-juice-apelsin via-juice-qulupnay to-primary text-on-primary shadow-md">
              <Cog
                aria-hidden
                strokeWidth={1.75}
                className={cn(
                  'size-14 drop-shadow-sm',
                  busy && 'motion-safe:animate-spin motion-safe:[animation-duration:1.4s]',
                )}
              />
              <Cog
                aria-hidden
                strokeWidth={2}
                className={cn(
                  'absolute right-2.5 bottom-2.5 size-7 text-juice-multifrukt',
                  busy &&
                    'motion-safe:animate-spin motion-safe:[animation-direction:reverse] motion-safe:[animation-duration:0.9s]',
                )}
              />
            </div>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <h2 id="pwa-update-title" className="font-heading text-xl font-bold text-1">
            {phase === 'done' || phase === 'burst' ? t('pwa.updated') : t('pwa.updateTitle')}
          </h2>
          <p id="pwa-update-text" className="text-sm text-2">
            {t('pwa.updateText')}
          </p>
        </div>
        {busy ? (
          <div className="flex w-full flex-col gap-2" aria-live="polite">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2">
              <div
                data-testid="pwa-update-bar"
                className="h-full rounded-full bg-linear-to-r from-juice-apelsin via-juice-qulupnay to-primary transition-[width] ease-linear"
                style={{
                  width: filled || phase !== 'updating' ? '100%' : '0%',
                  transitionDuration: `${String(UPDATE_FILL_MS)}ms`,
                }}
              />
            </div>
            <p className="text-xs font-semibold text-3">
              {phase === 'updating' ? t('pwa.updating') : t('pwa.updated')}
            </p>
          </div>
        ) : (
          <div className="flex w-full flex-col gap-2">
            <button
              ref={primary}
              type="button"
              className={buttonClass('primary', 'lg', true)}
              onClick={() => {
                setPhase('updating');
              }}
            >
              {t('pwa.update')}
            </button>
            <button type="button" className={buttonClass('ghost', 'md', true)} onClick={onLater}>
              {t('pwa.later')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

let root: Root | null = null;

/** Oynani ochadi (bir marta). "Keyinroq" — kichik eslatma, undan qayta ochiladi. */
export function mountUpdateDialog(t: TFunction, apply: () => void): void {
  if (root) return;
  toast.dismiss('pwa-update');
  const host = document.createElement('div');
  host.id = 'pwa-update-dialog';
  document.body.appendChild(host);
  const r = createRoot(host);
  root = r;
  const close = () => {
    r.unmount();
    host.remove();
    root = null;
  };
  r.render(
    <UpdateDialog
      t={t}
      onApply={apply}
      onLater={() => {
        close();
        toast.info(t('pwa.updateReady'), {
          id: 'pwa-update',
          duration: Number.POSITIVE_INFINITY,
          action: {
            label: t('pwa.update'),
            onClick: () => {
              mountUpdateDialog(t, apply);
            },
          },
        });
      }}
    />,
  );
}

/**
 * B74: "Ilova oxirgi versiyada" — Sozlamalardan tekshirilganda yangi versiya yo'q bo'lsa.
 * Belgi sakrab chiqadi, atrofida to'lqin halqalar va uchqunlar; 3 soniyadan keyin o'zi yopiladi.
 */
export const UP_TO_DATE_MS = 3200;

export function UpToDateDialog({
  t,
  version,
  onClose,
}: {
  t: TFunction;
  version: string;
  onClose: () => void;
}) {
  const card = useRef<HTMLDivElement>(null);
  const badge = useRef<HTMLDivElement>(null);
  const ok = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    ok.current?.focus();
    const still = reducedMotion();
    animate(
      card.current,
      [
        { transform: 'translateY(16px) scale(0.92)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: still ? 0 : 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    );
    animate(
      badge.current,
      [
        { transform: 'scale(0) rotate(-90deg)', opacity: 0 },
        { transform: 'scale(1.2) rotate(8deg)', opacity: 1, offset: 0.6 },
        { transform: 'scale(1) rotate(0)', opacity: 1 },
      ],
      { duration: still ? 0 : 700, delay: still ? 0 : 150, easing: 'ease-out', fill: 'both' },
    );
    const id = window.setTimeout(onClose, UP_TO_DATE_MS);
    return () => {
      window.clearTimeout(id);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-overlay p-6"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <div
        ref={card}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="pwa-latest-title"
        aria-describedby="pwa-latest-text"
        className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl border border-border bg-surface p-6 text-center shadow-lg"
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <div className="relative grid size-28 place-items-center">
          <span
            aria-hidden
            className="absolute inset-0 rounded-full bg-success/25 motion-safe:animate-ping motion-safe:[animation-duration:1.6s]"
          />
          <span
            aria-hidden
            className="absolute inset-3 rounded-full bg-success/20 motion-safe:animate-ping motion-safe:[animation-delay:0.4s] motion-safe:[animation-duration:1.6s]"
          />
          <div
            ref={badge}
            className="relative grid size-24 place-items-center rounded-full bg-linear-to-br from-success via-juice-olma to-info text-on-primary shadow-md"
          >
            <BadgeCheck aria-hidden strokeWidth={2} className="size-12" />
          </div>
          <Sparkles
            aria-hidden
            className="absolute -top-1 -right-1 size-7 text-juice-apelsin motion-safe:animate-bounce"
          />
          <Sparkles
            aria-hidden
            className="absolute bottom-0 -left-2 size-5 text-juice-qulupnay motion-safe:animate-pulse"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <h2 id="pwa-latest-title" className="font-heading text-xl font-bold text-1">
            {t('pwa.latestTitle')}
          </h2>
          <p id="pwa-latest-text" className="text-sm text-2">
            {t('pwa.latestText')}
          </p>
          <p className="text-xs font-semibold text-3 tabular-nums">
            {t('pwa.versionLabel', { version })}
          </p>
        </div>
        <button
          ref={ok}
          type="button"
          className={buttonClass('primary', 'lg', true)}
          onClick={onClose}
        >
          {t('pwa.ok')}
        </button>
      </div>
    </div>
  );
}

let latestRoot: Root | null = null;

export function mountUpToDate(t: TFunction, version: string): void {
  if (latestRoot) return;
  const host = document.createElement('div');
  host.id = 'pwa-latest-dialog';
  document.body.appendChild(host);
  const r = createRoot(host);
  latestRoot = r;
  r.render(
    <UpToDateDialog
      t={t}
      version={version}
      onClose={() => {
        r.unmount();
        host.remove();
        latestRoot = null;
      }}
    />,
  );
}
