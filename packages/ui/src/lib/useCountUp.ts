import { useEffect, useRef, useState } from 'react';

const REDUCED = '(prefers-reduced-motion: reduce)';

/** Animatsiya o'chiq: reduced-motion yoki matchMedia yo'q (SSR, test muhiti). */
function noMotion(): boolean {
  return (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function' ||
    window.matchMedia(REDUCED).matches
  );
}

/**
 * Raqam "sanab chiqadi" (Dizayn v4: animatsiyali statistika). Birinchi ko'rinishda 0 dan,
 * keyin eski qiymatdan yangisiga ~0,7 s da (ease-out). `prefers-reduced-motion` — darhol.
 * Faqat ko'rsatish uchun: haqiqiy qiymat har doim `target`.
 */
export function useCountUp(target: number, durationMs = 700): number {
  const [shown, setShown] = useState(() => (noMotion() ? target : 0));
  const from = useRef(shown);

  useEffect(() => {
    if (noMotion() || from.current === target) {
      from.current = target;
      const id = requestAnimationFrame(() => {
        setShown(target);
      });
      return () => {
        cancelAnimationFrame(id);
      };
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - (1 - t) ** 3;
      const v = t >= 1 ? target : Math.round(a + (target - a) * eased);
      from.current = v;
      setShown(v);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [target, durationMs]);

  return shown;
}
