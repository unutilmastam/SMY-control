import { lazy, Suspense } from 'react';

const ProjectSwitcher = lazy(() =>
  import('./ProjectSwitcher').then((m) => ({ default: m.ProjectSwitcher })),
);

/** Sarlavhadagi loyiha tanlagichi — alohida bo'lak (asosiy bundle hajmi uchun). */
export function ProjectSwitcherSlot() {
  return (
    <Suspense fallback={null}>
      <ProjectSwitcher />
    </Suspense>
  );
}
