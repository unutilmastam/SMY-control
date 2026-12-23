import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { THEME_STORAGE_KEY, initTheme } from './theme';
import { ThemeProvider, useTheme } from './ThemeProvider';
import { ThemeToggle } from './ThemeToggle';

function Probe() {
  const { mode, resolved } = useTheme();
  return <span data-testid="probe">{`${mode}/${resolved}`}</span>;
}

describe('tema', () => {
  it('standart — tizim (yorug‘)', () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('system/light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('tanlov saqlanadi va data-theme o‘zgaradi', async () => {
    render(
      <ThemeProvider>
        <ThemeToggle />
        <Probe />
      </ThemeProvider>,
    );
    await userEvent.click(screen.getByRole('radio', { name: /Qorong/ }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    await userEvent.click(screen.getByRole('radio', { name: 'Tizim' }));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it('saqlangan qiymatni o‘qiydi (initTheme)', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    initTheme();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('tizim temasini kuzatadi', () => {
    let listener: (() => void) | undefined;
    let dark = false;
    const spy = vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          get matches() {
            return query.includes('dark') ? dark : false;
          },
          media: query,
          addEventListener: (_: string, cb: () => void) => {
            if (query.includes('dark')) listener = cb;
          },
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList,
    );
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('system/light');
    dark = true;
    act(() => {
      listener?.();
    });
    expect(screen.getByTestId('probe')).toHaveTextContent('system/dark');
    spy.mockRestore();
  });
});
