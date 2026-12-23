import type { MouseEvent, ReactNode } from 'react';
import { cn } from '../lib/cn';
import type { NavItem } from './nav';

export interface SidebarGroup {
  title?: string;
  items: readonly NavItem[];
}

export interface SidebarProps {
  groups: readonly SidebarGroup[];
  activeKey: string;
  /** Havola bosilganda: SPA router uchun `e.preventDefault()` + navigate qilish mumkin. */
  onSelect?: (key: string, event: MouseEvent<HTMLElement>) => void;
  /** Ixcham rail (76px, faqat ikonka) — planshet portret. */
  collapsed?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** SMY belgisi turi (docs/15 §B): sidebar'ning eng pastida, chapda. Olib tashlab bo'lmaydi. */
}

/** Admin chap paneli — yorug', havodor (qorong'i temada — to'q). */
export function Sidebar({
  groups,
  activeKey,
  onSelect,
  collapsed = false,
  header,
  footer,
  className,
}: SidebarProps) {
  return (
    <aside
      data-collapsed={collapsed || undefined}
      className={cn(
        'flex h-full shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-sidebar-border bg-sidebar px-3 py-4.5 text-sidebar-fg pt-[max(var(--safe-top),18px)] [scrollbar-width:thin]',
        'transition-[width] duration-(--dur-slow) ease-out',
        collapsed ? 'w-(--sidebar-w-collapsed) items-center' : 'w-(--sidebar-w)',
        className,
      )}
    >
      {header ? <div className={cn('mb-4', collapsed ? 'px-0' : 'px-2')}>{header}</div> : null}
      <nav aria-label="Bo‘limlar" className="flex flex-1 flex-col gap-0.5">
        {groups.map((g, gi) => (
          <div key={g.title ?? gi} className="flex flex-col gap-0.5">
            {g.title && !collapsed ? (
              <div className="px-3 pt-4 pb-1.5 text-[11px] font-semibold tracking-[0.08em] text-sidebar-muted uppercase">
                {g.title}
              </div>
            ) : g.title ? (
              <div aria-hidden className="mx-auto my-2 h-px w-8 bg-sidebar-border" />
            ) : null}
            {g.items.map((it) => {
              const active = it.key === activeKey;
              const cls = cn(
                'relative flex h-11 cursor-pointer items-center gap-3 rounded-md text-[14px] font-medium',
                'transition-colors duration-(--dur-fast) [&_svg]:size-[18px] [&_svg]:shrink-0',
                collapsed ? 'w-11 justify-center' : 'px-3',
                active
                  ? 'bg-sidebar-active font-semibold text-sidebar-active-fg shadow-sidebar-active [&_svg]:text-sidebar-active-fg'
                  : 'text-sidebar-fg hover:bg-sidebar-hover [&_svg]:text-sidebar-muted',
              );
              const content = (
                <>
                  {it.icon}
                  {collapsed ? (
                    <span className="sr-only">{it.label}</span>
                  ) : (
                    <span className="truncate">{it.label}</span>
                  )}
                  {it.badge ? (
                    <span
                      className={cn(
                        'rounded-full bg-danger px-1.75 py-0.5 text-[11px] font-bold text-fg-inverse tabular-nums',
                        collapsed ? 'absolute -top-1 -right-1' : 'ml-auto',
                      )}
                    >
                      {it.badge}
                    </span>
                  ) : null}
                </>
              );
              return it.href ? (
                <a
                  key={it.key}
                  href={it.href}
                  title={collapsed ? it.label : undefined}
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
                  title={collapsed ? it.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={cls}
                  onClick={(e) => onSelect?.(it.key, e)}
                >
                  {content}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
      {footer ? <div className="mt-4">{footer}</div> : null}
    </aside>
  );
}
