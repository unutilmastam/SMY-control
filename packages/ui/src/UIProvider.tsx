import type { ReactNode } from 'react';
import { Toaster } from './components/Toast';
import { ThemeProvider, type ThemeProviderProps } from './theme/ThemeProvider';

export interface UIProviderProps {
  children: ReactNode;
  defaultTheme?: ThemeProviderProps['defaultMode'];
}

/**
 * Har bir ilovaning ildizi: tema (Motion — `MotionScope` ichida, faqat kerakli komponentlarda),
 * toast (tooltip ishlatilmaydi — kerak bo'lsa joyida Provider bilan).
 */
export function UIProvider({ children, defaultTheme }: UIProviderProps) {
  return (
    <ThemeProvider defaultMode={defaultTheme}>
      {children}
      <Toaster />
    </ThemeProvider>
  );
}
