import { lazy, Suspense } from 'react';

const Cards = lazy(() => import('./FaceIdCards').then((m) => ({ default: m.FaceIdSettings })));

/** B98: Sozlamalar → Face ID (alohida chunk — boshlang'ich JS o'smaydi). */
export function FaceIdSettings() {
  return (
    <Suspense fallback={null}>
      <Cards />
    </Suspense>
  );
}
