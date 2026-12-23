import { act, fireEvent, render, screen } from '@testing-library/react';
import type { TFunction } from 'i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BURST_MS, UPDATE_FILL_MS, UpdateDialog } from './UpdateDialog';

const t = ((k: string) => k) as unknown as TFunction;

describe('B72: yangilanish oynasi', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('o‘rtada oyna; "Yangilash" → chiziq 3 s → OK → yangi versiya', () => {
    const apply = vi.fn();
    const later = vi.fn();
    render(<UpdateDialog t={t} onApply={apply} onLater={later} />);
    const dlg = screen.getByRole('alertdialog', { name: 'pwa.updateTitle' });
    expect(dlg.getAttribute('aria-busy')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'pwa.update' }));
    expect(screen.getByTestId('pwa-update-bar')).toBeTruthy();
    expect(screen.getByText('pwa.updating')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(UPDATE_FILL_MS - 10);
    });
    expect(apply).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(20);
    });
    expect(screen.getAllByText('pwa.updated').length).toBeGreaterThan(0);
    act(() => {
      vi.advanceTimersByTime(1000); // OK belgisi
    });
    act(() => {
      vi.advanceTimersByTime(BURST_MS); // zarrachalar
    });
    expect(apply).toHaveBeenCalledTimes(1);
    expect(later).not.toHaveBeenCalled();
  });

  it('"Keyinroq" — yopiladi, yangilanmaydi', () => {
    const apply = vi.fn();
    const later = vi.fn();
    render(<UpdateDialog t={t} onApply={apply} onLater={later} />);
    fireEvent.click(screen.getByRole('button', { name: 'pwa.later' }));
    expect(later).toHaveBeenCalledTimes(1);
    expect(apply).not.toHaveBeenCalled();
  });
});
