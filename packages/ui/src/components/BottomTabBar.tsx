import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { cn } from '../lib/cn';
import type { NavItem } from './nav';
import { useUiStrings } from '../lib/ui-strings';

export interface BottomTabBarProps {
  items: readonly NavItem[];
  activeKey: string;
  /** Havola bosilganda: SPA router uchun `e.preventDefault()` + navigate qilish mumkin. */
  onSelect?: (key: string, event: MouseEvent<HTMLElement>) => void;
  className?: string;
  'aria-label'?: string;
  /**
   * B33: `accent` — yumaloq burchakli panel, faol bo'lim to'liq rangli kapsulada (Kuryer).
   * `plain` — oddiy v5 panel (och kapsula).
   */
  variant?: 'plain' | 'accent';
}

/**
 * Telefon pastki paneli (4–5 ta bo'lim): pastga yopishgan oq panel, yuqorida nozik chegara
 * (Dizayn v5). Faol bo'lim — och ko'k kapsula + ko'k ikonka/matn. iPhone safe-area hisobda.
 */
export function BottomTabBar({
  items,
  activeKey,
  onSelect,
  className,
  'aria-label': ariaLabel,
  variant = 'plain',
}: BottomTabBarProps) {
  const ui = useUiStrings();
  const accent = variant === 'accent';
  // B102: faol kapsula bitta — tugmadan tugmaga silliq suzib o'tadi.
  const nav = useRef<HTMLElement>(null);
  const keys = items.map((it) => it.key).join('|');
  const [pill, setPill] = useState<{ x: number; y: number; w: number; on: boolean } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const cap = nav.current?.querySelector<HTMLElement>('[aria-current=page] [data-cap]');
      const item = cap?.parentElement;
      if (!cap || !item) {
        setPill((p) => p && { ...p, on: false });
        return;
      }
      // offset* — transform/animatsiyadan mustaqil (getBoundingClientRect emas).
      const next = {
        x: item.offsetLeft + cap.offsetLeft,
        y: item.offsetTop + cap.offsetTop,
        w: cap.offsetWidth,
        on: true,
      };
      // O'zgarmagan bo'lsa — qayta chizilmaydi.
      setPill((p) => (p && p.on && p.x === next.x && p.y === next.y && p.w === next.w ? p : next));
    };
    place();
    if ('fonts' in document) void document.fonts.ready.then(place);
    addEventListener('resize', place);
    return () => {
      removeEventListener('resize', place);
    };
    // Faqat faol bo'lim yoki bo'limlar tarkibi o'zgarganda (har render emas).
  }, [activeKey, keys]);
  return (
    <nav
      ref={nav}
      aria-label={ariaLabel ?? ui.mainMenu}
      className={cn(
        'ui-tabbar fixed inset-x-0 bottom-0 z-40 flex [html[data-keyboard]_&]:hidden justify-around',
        'bg-surface px-1.5 pb-[calc(var(--safe-bottom)+var(--tabbar-pad-bottom))]',
        // B34: panel ostidagi oq "etak" — tizim pastda joy qoldirsa ham panel ekran chetiga
        // yopishgan ko'rinadi (iOS 26).
        'after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-(--tabbar-h) after:bg-surface',
        accent ? 'rounded-t-2xl pt-1 shadow-lg' : 'border-t border-border pt-1.5 shadow-tabbar',
        className,
      )}
    >
      {pill ? (
        <span
          aria-hidden
          data-testid="tab-pill"
          style={{ width: pill.w, transform: `translate(${String(pill.x)}px,${String(pill.y)}px)` }}
          className={cn(
            'ui-tab-pill pointer-events-none absolute top-0 left-0 h-7.5 rounded-full',
            'transition-[transform,width,opacity] duration-[420ms] ease-[cubic-bezier(.34,1.4,.5,1)] motion-reduce:transition-none',
            accent ? 'bg-grad-primary shadow-primary' : 'bg-primary-soft',
            !pill.on && 'opacity-0',
          )}
        />
      ) : null}
      {items.map((it) => {
        const active = it.key === activeKey;
        if (it.primary) {
          const pcls = cn(
            'group relative flex min-w-18 flex-col items-center justify-end gap-1 px-1 pb-0.5 text-[11px] leading-none cursor-pointer',
            'focus-visible:outline-none',
            active ? 'font-semibold text-primary' : 'font-medium text-1',
          );
          const disc = (
            <>
              <span
                aria-hidden
                className={cn(
                  '-mt-6 grid size-14 place-items-center rounded-full bg-grad-primary text-on-primary shadow-primary ring-4 ring-surface',
                  'transition-transform duration-(--dur) group-active:scale-95 group-focus-visible:shadow-ring [&_svg]:size-7 [&_svg]:stroke-[2.5]',
                )}
              >
                {it.icon}
              </span>
              {it.label}
            </>
          );
          return it.href ? (
            <a
              key={it.key}
              href={it.href}
              aria-current={active ? 'page' : undefined}
              className={pcls}
              onClick={(e) => onSelect?.(it.key, e)}
            >
              {disc}
            </a>
          ) : (
            <button
              key={it.key}
              type="button"
              aria-current={active ? 'page' : undefined}
              className={pcls}
              onClick={(e) => onSelect?.(it.key, e)}
            >
              {disc}
            </button>
          );
        }
        const cls = cn(
          'group relative flex min-h-11 min-w-15 flex-col items-center justify-center gap-[3px] rounded-md px-1 pt-0.5 pb-0.5 text-[11px] leading-none',
          'transition-colors duration-(--dur) cursor-pointer [&_svg]:size-[22px] [&_svg]:transition-transform [&_svg]:duration-(--dur)',
          'focus-visible:shadow-ring focus-visible:outline-none active:[&_svg]:scale-90',
          active
            ? 'font-semibold text-primary [&_svg]:stroke-2'
            : 'font-medium text-2 hover:text-1',
        );
        const content = (
          <>
            {/* Faol bo'lim: ikonka och ko'k kapsula ichida. */}
            <span
              data-cap
              className={cn(
                'relative grid h-7.5 w-12 place-items-center rounded-full transition-[background-color,box-shadow,color] duration-(--dur)',
                active && (accent ? 'w-14 text-on-primary' : 'text-primary'),
                // Kapsula o'lchanmaguncha (birinchi chizish, testlar) — o'z foni.
                active &&
                  !pill?.on &&
                  (accent ? 'bg-grad-primary shadow-primary' : 'bg-primary-soft'),
              )}
            >
              {it.icon}
              {it.badge ? (
                <span className="absolute -top-1.5 -right-2.5 grid h-4.5 min-w-4.5 place-items-center rounded-full border-2 border-surface bg-danger px-1 text-[10px] leading-none font-bold text-fg-inverse tabular-nums">
                  {it.badge > 99 ? '99+' : it.badge}
                  <span className="sr-only"> {ui.newItems}</span>
                </span>
              ) : null}
            </span>
            {it.label}
          </>
        );
        return it.href ? (
          <a
            key={it.key}
            href={it.href}
            aria-current={active ? 'page' : undefined}
            className={cls}
            onClick={(e) => onSelect?.(it.key, e)}
          >
            {content}
          </a>
        ) : (
          <button
            key={it.key}
            type="button"
            aria-current={active ? 'page' : undefined}
            className={cls}
            onClick={(e) => onSelect?.(it.key, e)}
          >
            {content}
          </button>
        );
      })}
    </nav>
  );
}
