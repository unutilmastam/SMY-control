import { lazy, Suspense } from 'react';
import { LockGate } from '../face/LockGate';

const Effects = lazy(() => import('./Effects').then((m) => ({ default: m.Effects })));

/** Har sahifa ustida: Face ID qulfi + ovoz/effektlar (alohida bo'lak). */
export function LayoutExtras() {
  return (
    <>
      <LockGate />
      <Suspense fallback={null}>
        <Effects />
      </Suspense>
    </>
  );
}
