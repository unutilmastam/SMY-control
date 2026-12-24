import { lazy, Suspense } from 'react';

const Cards = lazy(() =>
  import('../settings/SmySettings').then((m) => ({ default: m.SmySettings })),
);

/** S3: Sozlamalar → SMY bo'limlari + Face ID (alohida chunk — boshlang'ich JS o'smaydi). */
export function FaceIdSettings() {
  return (
    <Suspense fallback={null}>
      <Cards />
    </Suspense>
  );
}
