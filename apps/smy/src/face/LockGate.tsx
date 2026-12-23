import { lazy, Suspense, useSyncExternalStore } from 'react';
import { lockStore } from './lock';

const LockScreen = lazy(() => import('./LockScreen').then((m) => ({ default: m.LockScreen })));

/** Qulf ochilguncha ekranni to'liq yopib turuvchi qatlam (fon — darhol, konsol — lazy). */
function Cover() {
  return <div aria-hidden className="fixed inset-0 z-50 bg-(--smy-ink)" />;
}

/** B99: har sahifa ustida (`layoutExtra`) — qulflangan bo'lsa Face ID ekrani. */
export function LockGate() {
  const locked = useSyncExternalStore(lockStore.subscribe, lockStore.get, lockStore.get);
  if (!locked) return null;
  return (
    <Suspense fallback={<Cover />}>
      <LockScreen />
    </Suspense>
  );
}
