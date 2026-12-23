import { Ellipsis } from 'lucide-react';
import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { BottomTabBar } from '../components/BottomTabBar';
import type { NavItem } from '../components/nav';
import { Sidebar, type SidebarGroup } from '../components/Sidebar';
import { cn } from '../lib/cn';
import { MQ_DESKTOP, useMediaQuery } from '../lib/useMediaQuery';
import { useUiStrings } from '../lib/ui-strings';

// "Ko'proq" paneli (Sheet + motion + radix Dialog) — birinchi ochilishda yuklanadi (docs/15 §C).
const Sheet = lazy(() => import('../components/Sheet').then((m) => ({ default: m.Sheet })));

export type ShellNavItem = NavItem & { href: string };

export interface AppShellProps {
  /** To'liq menyu (Sidebar / rail). */
  groups: readonly (Omit<SidebarGroup, 'items'> & { items: readonly ShellNavItem[] })[];
  /** Telefon pastki paneli. Berilmasa — menyuning birinchi 4 tasi + "Ko'proq". */
  tabs?: readonly ShellNavItem[];
  activeKey: string;
  /** Oddiy bosish — SPA navigatsiya (preventDefault qilingan). Ctrl/Cmd+bosish — yangi tab. */
  onNavigate: (item: ShellNavItem) => void;
  sidebarHeader?: ReactNode;
  /** Rail (planshet) rejimidagi sarlavha — odatda faqat ilova belgisi. */
  railHeader?: ReactNode;
  sidebarFooter?: ReactNode;
  /** Rail (planshet) rejimidagi footer — odatda faqat avatar. */
  railFooter?: ReactNode;
  moreLabel?: string;
  skipLinkLabel?: string;
  children: ReactNode;
  className?: string;
  /** SMY belgisi turi (docs/15 §B): `full` — faqat SMY ilovasida. */
  /**
   * B26 (R21, Kuryer): faqat telefon ko'rinishi — menyu doim pastda, kenglik `--phone-max`,
   * planshet/kompyuterda markazda va "telefon uchun" eslatmasi bilan.
   */
  phoneOnly?: boolean;
  /** B33: pastki panel ko'rinishi (`BottomTabBar` `variant`). */
  tabBarVariant?: 'plain' | 'accent';
  /**
   * B41: planshetda ham (768–1279px) pastki panel — rail o'rniga, suzib turuvchi kapsula
   * (Agent namunasi). Kompyuterda — odatdagi Sidebar.
   */
  tabletTabs?: boolean;
  /** `phoneOnly` da planshet/kompyuterda ko'rinadigan eslatma. */
  phoneOnlyNote?: ReactNode;
}

/** Sahifa sarlavhasi/tanasi keng ekran uslubini olmasin (telefon ustuni ichida). */
const PhoneOnlyContext = createContext(false);

const TAB_LIMIT = 4;

function isPlainClick(e: MouseEvent<HTMLElement>): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

/**
 * Ilova karkasi (docs/06, preview.html):
 *  - telefon (< 768px): pastki shisha tab bar + safe-area; ko'p bo'lim bo'lsa "Ko'proq" paneli;
 *  - planshet (768–1279px): ixcham rail (faqat ikonka);
 *  - kompyuter (≥ 1280px): to'liq to'q yashil Sidebar.
 */
export function AppShell({
  groups,
  tabs,
  activeKey,
  onNavigate,
  sidebarHeader,
  railHeader,
  sidebarFooter,
  railFooter,
  moreLabel,
  skipLinkLabel = "Asosiy qismga o'tish",
  children,
  className,
  phoneOnly = false,
  phoneOnlyNote,
  tabBarVariant = 'plain',
  tabletTabs = false,
}: AppShellProps) {
  const ui = useUiStrings();
  moreLabel ??= ui.more;
  const desktop = useMediaQuery(MQ_DESKTOP);
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreMounted, setMoreMounted] = useState(false);

  const all = groups.flatMap((g) => g.items);
  const byKey = new Map(all.map((it) => [it.key, it]));
  const select = (key: string, e: MouseEvent<HTMLElement>) => {
    const item = byKey.get(key);
    if (!item || !isPlainClick(e)) return;
    e.preventDefault();
    setMoreOpen(false);
    onNavigate(item);
  };

  const explicitTabs = tabs ?? null;
  const needsMore = !explicitTabs && all.length > TAB_LIMIT + 1;
  const tabItems: readonly ShellNavItem[] =
    explicitTabs ?? (needsMore ? all.slice(0, TAB_LIMIT) : all);
  const overflow = needsMore ? all.slice(TAB_LIMIT) : [];
  const overflowActive = overflow.some((it) => it.key === activeKey);
  const MORE_KEY = '__more';
  const phoneTabs: NavItem[] = needsMore
    ? [...tabItems, { key: MORE_KEY, label: moreLabel, icon: <Ellipsis aria-hidden /> }]
    : [...tabItems];

  if (phoneOnly) {
    return (
      <PhoneOnlyContext value>
        <div className="min-h-dvh bg-surface-3">
          <div
            className={cn(
              'relative mx-auto flex min-h-dvh w-full max-w-(--phone-max) flex-col bg-bg',
              'md:border-x md:border-border md:shadow-md',
              className,
            )}
          >
            <a
              href="#main"
              className="sr-only z-50 rounded-md bg-surface px-4 py-2 shadow-lg focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
            >
              {skipLinkLabel}
            </a>
            {phoneOnlyNote ? (
              <p
                role="note"
                data-phone-note
                className="hidden items-center justify-center gap-2 bg-info-soft px-4 py-2 text-center text-xs font-medium text-info md:flex"
              >
                {phoneOnlyNote}
              </p>
            ) : null}
            <main
              id="main"
              tabIndex={-1}
              className="min-w-0 flex-1 pb-[calc(var(--tabbar-h)+var(--safe-bottom))] outline-none"
            >
              {children}
            </main>
            <BottomTabBar
              className="mx-auto max-w-(--phone-max) md:border-x md:border-border"
              items={tabItems}
              variant={tabBarVariant}
              activeKey={activeKey}
              onSelect={select}
            />
          </div>
        </div>
      </PhoneOnlyContext>
    );
  }

  return (
    <div className={cn('flex min-h-dvh', className)}>
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-surface px-4 py-2 shadow-lg focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {skipLinkLabel}
      </a>

      {/* Joy egallovchi: menyu `fixed` — sahifa qancha uzun bo'lmasin, yashil fon ekran bo'yi
          qotib turadi (iPad/iPhone Safari'da `sticky` uzilib qolardi). */}
      <div
        aria-hidden
        className={cn(
          'hidden shrink-0',
          tabletTabs ? 'xl:block' : 'md:block',
          desktop ? 'w-(--sidebar-w)' : 'w-(--sidebar-w-collapsed)',
        )}
      />
      <div
        className={cn('fixed inset-y-0 left-0 z-30 hidden', tabletTabs ? 'xl:block' : 'md:block')}
      >
        <Sidebar
          groups={groups}
          activeKey={activeKey}
          collapsed={!desktop}
          onSelect={select}
          header={desktop ? sidebarHeader : (railHeader ?? sidebarHeader)}
          footer={desktop ? sidebarFooter : (railFooter ?? sidebarFooter)}
        />
      </div>

      <main
        id="main"
        tabIndex={-1}
        className={cn(
          'min-w-0 flex-1 pb-[calc(var(--tabbar-h)+var(--safe-bottom))] outline-none',
          tabletTabs ? 'md:pb-[calc(var(--tabbar-h)+var(--safe-bottom)+24px)] xl:pb-0' : 'md:pb-0',
        )}
      >
        {children}
      </main>

      <BottomTabBar
        className={
          tabletTabs
            ? 'md:bottom-[calc(var(--safe-bottom)+12px)] md:mx-auto md:max-w-3xl md:rounded-2xl md:pb-1.5 md:shadow-lg md:after:hidden xl:hidden'
            : 'md:hidden'
        }
        items={phoneTabs}
        variant={tabBarVariant}
        activeKey={overflowActive ? MORE_KEY : activeKey}
        onSelect={(key, e) => {
          if (key === MORE_KEY) {
            setMoreMounted(true);
            setMoreOpen(true);
            return;
          }
          select(key, e);
        }}
      />

      {needsMore && moreMounted ? (
        <Suspense fallback={null}>
          <Sheet open={moreOpen} onOpenChange={setMoreOpen} title={moreLabel} side="bottom">
            <nav aria-label={moreLabel} className="grid grid-cols-3 gap-2 pb-2">
              {overflow.map((it) => (
                <a
                  key={it.key}
                  href={it.href}
                  aria-current={it.key === activeKey ? 'page' : undefined}
                  onClick={(e) => {
                    select(it.key, e);
                  }}
                  className={cn(
                    'flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-lg border border-border px-2 py-3 text-center text-xs font-semibold',
                    'transition-colors duration-(--dur) [&_svg]:size-6',
                    it.key === activeKey
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'bg-surface text-2 hover:text-1',
                  )}
                >
                  {it.icon}
                  <span className="line-clamp-2">{it.label}</span>
                </a>
              ))}
            </nav>
          </Sheet>
        </Suspense>
      ) : null}
    </div>
  );
}

export interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** O'ng tomondagi harakatlar. */
  actions?: ReactNode;
  /** Chapdagi "orqaga" tugmasi va h.k. */
  leading?: ReactNode;
  className?: string;
}

/** Sahifa sarlavhasi — telefonda yopishqoq shisha panel (safe-area bilan). */
/**
 * Ilova karkasi bergan sarlavha qo'shimchasi (masalan, bildirishnoma qo'ng'iroqchasi) —
 * faqat yuqori darajadagi sahifalarda (`leading` — "orqaga" — yo'q bo'lsa) ko'rinadi.
 */
export const PageHeaderAccessory = createContext<ReactNode>(null);

export function PageHeader({ title, subtitle, actions, leading, className }: PageHeaderProps) {
  const accessory = useContext(PageHeaderAccessory);
  const phone = useContext(PhoneOnlyContext);
  const extra = leading ? null : accessory;
  return (
    <header
      className={cn(
        // v5 (R7): telefonda to'liq rangli (shaffof emas) yopishqoq sarlavha, safe-area bilan.
        'sticky top-0 z-30 border-b border-border bg-header px-4 pt-[max(var(--safe-top),12px)] pb-3',
        !phone && 'md:static md:border-0 md:bg-transparent md:px-6 md:pt-6 md:pb-2',
        className,
      )}
    >
      <div className="mx-auto flex max-w-(--content-max) items-center gap-3">
        {leading}
        <div className="min-w-0 flex-1">
          <h1 className={cn('truncate font-heading text-xl', !phone && 'md:text-2xl')}>{title}</h1>
          {subtitle ? <p className="truncate text-sm text-3">{subtitle}</p> : null}
        </div>
        {actions || extra ? (
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            {extra}
          </div>
        ) : null}
      </div>
    </header>
  );
}

/** Sahifa tanasi — bir xil chekinishlar. */
export function PageBody({ children, className }: { children: ReactNode; className?: string }) {
  const phone = useContext(PhoneOnlyContext);
  return (
    <div
      className={cn(
        'mx-auto w-full max-w-(--content-max) px-4 py-4',
        !phone && 'md:px-6 md:py-6',
        className,
      )}
    >
      {children}
    </div>
  );
}
