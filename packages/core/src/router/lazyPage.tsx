import { Skeleton, SkeletonGroup } from '@smy/ui';
import { pageMessagesReady } from '../i18n';
import {
  lazy,
  Suspense,
  useDeferredValue,
  type ComponentType,
  type FunctionComponent,
} from 'react';

/** Sahifa chunki yuklanguncha — umumiy skeleton (docs/06: har ekran yuklanish holatiga ega). */
export function PageFallback() {
  return (
    <SkeletonGroup className="flex flex-col gap-3 p-4 md:p-6">
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="h-28" />
      <Skeleton className="h-28" />
    </SkeletonGroup>
  );
}

const preloaders: (() => Promise<unknown>)[] = [];

/**
 * Marshrut bo'yicha kod bo'lish (docs/15 §C.1): sahifa alohida chunk bo'ladi.
 * `lazyPage(() => import('./catalog/CatalogPage'), 'CatalogPage')`
 */
export function lazyPage<K extends string, M extends Record<K, ComponentType>>(
  load: () => Promise<M>,
  name: K,
): FunctionComponent {
  let pending: Promise<M> | null = null;
  const loadOnce = () => (pending ??= Promise.all([load(), pageMessagesReady()]).then(([m]) => m));
  preloaders.push(loadOnce);
  const Lazy = lazy(async (): Promise<{ default: ComponentType }> => ({
    default: (await loadOnce())[name],
  }));
  function LazyPage() {
    // Tezlik (INP, docs/15 §C): router holati sinxron yangilanadi — sahifa bosilgan kadrning
    // o'zida chizilsa, tugma javobi sekinlashadi. Avval skeleton, sahifa — keyingi (to'xtatib
    // bo'ladigan) renderda (React 19 `useDeferredValue(value, initial)`).
    const ready = useDeferredValue(true, false);
    if (!ready) return <PageFallback />;
    return (
      <Suspense fallback={<PageFallback />}>
        <Lazy />
      </Suspense>
    );
  }
  LazyPage.displayName = `Lazy(${name})`;
  return LazyPage;
}

/**
 * Ilova ochilib, brauzer bo'shaganda qolgan sahifalarni oldindan yuklaydi — keyingi o'tish
 * darhol bo'ladi (docs/15 §C.1 prefetch). Xatolar e'tiborsiz (offline — SW keshidan).
 */
export function preloadPagesWhenIdle(): void {
  if (typeof window === 'undefined') return;
  const idle = (fn: () => void) => {
    // Sahifa (yoki test muhiti) yopilgan bo'lishi mumkin — zanjir jim to'xtaydi.
    if (typeof window === 'undefined') return;
    if ('requestIdleCallback' in window) window.requestIdleCallback(fn, { timeout: 5000 });
    else setTimeout(fn, 50);
  };
  // Bittadan, navbat bilan: har bir chunk alohida qisqa vazifa — asosiy oqim band bo'lmaydi (TBT).
  let i = 0;
  const next = () => {
    const p = preloaders[i++];
    if (!p) return;
    void p()
      .catch(() => undefined)
      .then(() => {
        idle(next);
      });
  };
  // `load` dan keyin + 2 s: birinchi chizish (LCP) va interaktivlik bilan raqobatlashmaydi.
  const schedule = () => {
    setTimeout(() => {
      idle(next);
    }, 2000);
  };
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });
}
