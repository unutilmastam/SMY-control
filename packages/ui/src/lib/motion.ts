/**
 * Motion (framer-motion) uchun qiymatlar — design/tokens.css dagi
 * --ease-out, --dur-fast/--dur/--dur-slow bilan bir xil bo'lishi shart.
 */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const DURATION = { fast: 0.12, base: 0.2, slow: 0.36 } as const;
export const SPRING = { type: 'spring', stiffness: 500, damping: 40 } as const;
