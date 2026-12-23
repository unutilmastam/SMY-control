import { lazy, Suspense } from 'react';

/**
 * B108: yon menyu brendi va logo alohida bo'lakda (boshlang'ich JS ≤ 180 KB — docs/15 §C).
 * Yuklanguncha o'lchami bir xil bo'sh joy turadi (sakrash yo'q).
 */
const load = () => import('./SidebarBrand');
const Brand = lazy(() => load().then((m) => ({ default: m.SidebarBrand })));
const Premium = lazy(() => load().then((m) => ({ default: m.SidebarPremium })));
const Logo = lazy(() => load().then((m) => ({ default: m.SmyLogo })));

export function SidebarBrandSlot() {
  return (
    <Suspense fallback={<div aria-hidden className="h-[124px]" />}>
      <Brand />
    </Suspense>
  );
}

export function SidebarPremiumSlot() {
  return (
    <Suspense fallback={<div aria-hidden className="mb-3 h-[62px]" />}>
      <Premium />
    </Suspense>
  );
}

export function LogoSlot({ className }: { className?: string }) {
  return (
    <Suspense fallback={<span aria-hidden className={className} />}>
      <Logo className={className} />
    </Suspense>
  );
}
