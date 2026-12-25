import { ThemeProvider } from '@smy/ui';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearPin, pinFails, setPin } from './pin';
import { UnlockScreen } from './UnlockScreen';

// S5: PIN-kod qulfi alohida (ilovaning qolgan qismi va tarmoqsiz) — vaqt bo'yicha barqaror.
// i18n ulanmagan: matnlar kalit ko'rinishida chiqadi.
describe('S5: UnlockScreen — PIN-kod', () => {
  afterEach(() => {
    clearPin();
    localStorage.removeItem('smy.faceid');
  });

  it('xato PIN — urinish kamayadi, nuqtalar tozalanadi; to‘g‘ri PIN — ochiladi', async () => {
    localStorage.removeItem('smy.faceid');
    await setPin('2580');
    const onGranted = vi.fn();
    const onPassword = vi.fn();
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <UnlockScreen mode="lock" onGranted={onGranted} onPassword={onPassword} />
      </ThemeProvider>,
    );
    const key = (d: string) => screen.getByRole('button', { name: d });
    const filled = () => document.querySelectorAll('.u-dot[data-on="true"]').length;

    for (const d of '1111') await user.click(key(d));
    await waitFor(
      () => {
        expect(pinFails()).toBe(1);
      },
      { timeout: 10_000 },
    );
    await waitFor(
      () => {
        expect(filled()).toBe(0);
      },
      { timeout: 10_000 },
    );
    expect(onGranted).not.toHaveBeenCalled();

    for (const d of '2580') await user.click(key(d));
    await waitFor(
      () => {
        expect(onGranted).toHaveBeenCalledWith(null);
      },
      { timeout: 15_000 },
    );
    expect(pinFails()).toBe(0);
    expect(onPassword).not.toHaveBeenCalled();
  }, 40_000);
});
