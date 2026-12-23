import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { UIProvider } from '../UIProvider';

function Wrapper({ children }: { children: ReactNode }) {
  return <UIProvider>{children}</UIProvider>;
}

export function renderUI(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  return render(ui, { wrapper: Wrapper, ...options });
}
