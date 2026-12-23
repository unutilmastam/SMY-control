import { act, fireEvent, render, screen } from '@testing-library/react';
import type { TFunction } from 'i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UP_TO_DATE_MS, UpToDateDialog } from './UpdateDialog';
import { __resetUpdateState, checkForUpdatesHourly, showUpdateReady } from './update';
import { checkForUpdateNow, hasPendingUpdate } from './update-check';

const t = ((k: string) => k) as unknown as TFunction;

const update = vi.fn(() => Promise.resolve());

function fakeReg(over: Partial<ServiceWorkerRegistration> = {}): ServiceWorkerRegistration {
  update.mockClear();
  return {
    update,
    installing: null,
    waiting: null,
    ...over,
  } as unknown as ServiceWorkerRegistration;
}

describe('B74: Sozlamalardan yangilanishni tekshirish', () => {
  afterEach(() => {
    __resetUpdateState();
    vi.useRealTimers();
  });

  it('yangi versiya yo‘q → latest', async () => {
    const reg = fakeReg();
    __resetUpdateState(reg);
    await expect(checkForUpdateNow()).resolves.toBe('latest');
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('oyna yopilgan bo‘lsa ham kutilayotgan yangilanish eslab qolinadi → ready', async () => {
    __resetUpdateState(fakeReg());
    showUpdateReady(t, () => undefined);
    expect(hasPendingUpdate()).toBe(true);
    await expect(checkForUpdateNow()).resolves.toBe('ready');
  });

  it('yangi SW o‘rnatilmoqda → tayyor bo‘lishini kutadi → ready', async () => {
    const reg = fakeReg({ installing: {} as ServiceWorker });
    __resetUpdateState(reg);
    const p = checkForUpdateNow();
    await Promise.resolve();
    await Promise.resolve();
    showUpdateReady(t, () => undefined);
    await expect(p).resolves.toBe('ready');
  });

  it('soatlik tekshiruv registratsiyani eslab qoladi', async () => {
    vi.useFakeTimers();
    __resetUpdateState();
    const reg = fakeReg();
    checkForUpdatesHourly(reg);
    vi.useRealTimers();
    await expect(checkForUpdateNow()).resolves.toBe('latest');
    expect(update).toHaveBeenCalled();
  });
});

describe('B74: "Ilova oxirgi versiyada" oynasi', () => {
  it('versiyani ko‘rsatadi va o‘zi yopiladi', () => {
    vi.useFakeTimers();
    const close = vi.fn();
    render(<UpToDateDialog t={t} version="1.2.3" onClose={close} />);
    expect(screen.getByRole('alertdialog', { name: 'pwa.latestTitle' })).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(UP_TO_DATE_MS);
    });
    expect(close).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('"Yaxshi" bilan yopiladi', () => {
    const close = vi.fn();
    render(<UpToDateDialog t={t} version="1" onClose={close} />);
    fireEvent.click(screen.getByRole('button', { name: 'pwa.ok' }));
    expect(close).toHaveBeenCalled();
  });
});
