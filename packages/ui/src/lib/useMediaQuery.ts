import { useSyncExternalStore } from 'react';

function canMatch(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function';
}

/** CSS media query holatini kuzatadi (SSR/test muhitida — false). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (!canMatch()) return () => undefined;
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => {
        mql.removeEventListener('change', onChange);
      };
    },
    () => (canMatch() ? window.matchMedia(query).matches : false),
    () => false,
  );
}

/**
 * docs/05 §5 — telefon < 640px. B55: yotiq telefon ham telefon (kuryer ilovasi tik qoladi,
 * oynalar pastdan chiqadi).
 */
export const MQ_PHONE =
  '(max-width: 639.98px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)';
/** Kompyuter ≥ 1280px. */
export const MQ_DESKTOP = '(min-width: 1280px)';

export function useIsPhone(): boolean {
  return useMediaQuery(MQ_PHONE);
}
