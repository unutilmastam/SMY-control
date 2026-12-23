import { LazyMotion, MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';

const loadFeatures = () => import('./motion-features').then((r) => r.default);

/**
 * Motion faqat kerak bo'lgan komponentlarda (Sheet, SwipeToConfirm): kutubxona boshlang'ich
 * bundle'ga tushmaydi (docs/15 §C). `prefers-reduced-motion` hurmat qilinadi.
 */
export function MotionScope({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
