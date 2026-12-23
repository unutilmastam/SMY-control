import type { LicenseStatus } from '@smy/shared';
import { z } from 'zod';
import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BarffApp, createBarffApp } from '../BarffApp';
import type { AppDefinition } from '../router/definition';
import { apiError, fakeUser, json, mockApi, signedInRoutes } from '../test/fake-api';

const def: AppDefinition = {
  id: 'admin',
  icon: <svg aria-hidden />,
  tagline: 'Test',
  groups: [
    {
      items: [
        { key: 'dashboard', to: '/', label: 'nav.dashboard', icon: <svg aria-hidden /> },
        { key: 'orders', to: '/orders', label: 'nav.orders', icon: <svg aria-hidden /> },
      ],
    },
  ],
};

function status(over: Partial<LicenseStatus> = {}): LicenseStatus {
  return {
    state: 'ACTIVE',
    reason: 'PAID',
    paidUntil: '2027-01-31T18:59:59.000Z',
    daysLeft: 20,
    graceEndsAt: '2027-02-03T18:59:59.000Z',
    graceDaysLeft: null,
    fee: { monthlyFee: 1_500_000, plan: 'Standart (MOCK)' },
    recentPayments: [],
    subscriptionNavHidden: false,
    ...over,
  };
}

function start(path = '/') {
  window.history.replaceState(null, '', path);
  const ctx = createBarffApp(def, '/');
  render(<BarffApp ctx={ctx} />);
  return ctx;
}

describe('Obuna (docs/09)', () => {
  it('ACTIVE — banner yo‘q, ilova ishlaydi', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('ADMIN')),
      'GET /license/status': () => json(status()),
    });
    start('/');
    await screen.findByRole('heading', { name: /Assalomu alaykum/ });
    expect(screen.queryByText(/Obuna .* tugaydi/)).toBeNull();
  });

  it('EXPIRING — ADMIN sariq banner ko‘radi (summa bilan)', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('ADMIN')),
      'GET /license/status': () =>
        json(status({ state: 'EXPIRING', reason: 'EXPIRING', daysLeft: 3 })),
    });
    start('/');
    expect(await screen.findByText('Obuna 3 kundan keyin tugaydi')).toBeTruthy();
    expect(screen.getByText(/1 500 000/)).toBeTruthy();
  });

  it('GRACE — MANAGER banner ko‘rmaydi', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('MANAGER')),
      'GET /license/status': () =>
        json(
          status({
            state: 'GRACE',
            reason: 'GRACE',
            daysLeft: -1,
            graceDaysLeft: 2,
            fee: null,
            recentPayments: null,
          }),
        ),
    });
    start('/');
    await screen.findByRole('heading', { name: /Assalomu alaykum/ });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByText(/tizim to'xtaydi/)).toBeNull();
  });

  it('SUSPENDED — ADMIN: summa, aloqa, to‘lovlar; xodim: boshqa matn', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('ADMIN')),
      'GET /license/status': () =>
        json(
          status({
            state: 'SUSPENDED',
            reason: 'GRACE_OVER',
            daysLeft: -5,
            graceDaysLeft: 0,
            recentPayments: [
              {
                id: '01PAY000000000000000000000',
                amount: 1_500_000,
                months: 1,
                method: 'CASH',
                paidAt: '2026-11-01T07:00:00.000Z',
                periodFrom: '2026-11-01',
                periodTo: '2026-11-30',
                note: null,
                createdAt: '2026-11-01T07:00:00.000Z',
              },
            ],
          }),
        ),
    });
    start('/');
    expect(await screen.findByRole('heading', { name: 'Obuna muddati tugagan' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Qo'ng'iroq/ }).getAttribute('href')).toBe(
      'tel:+998917111911',
    );
    expect(screen.getByText('01.11.2026 – 30.11.2026', { exact: false })).toBeTruthy();
  });

  it('SUSPENDED — AGENT emas, MANAGER: summa ko‘rinmaydi', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('MANAGER')),
      'GET /license/status': () =>
        json(status({ state: 'SUSPENDED', reason: 'GRACE_OVER', fee: null, recentPayments: null })),
    });
    start('/');
    expect(
      await screen.findByRole('heading', { name: 'Tizim vaqtincha ishlamayapti' }),
    ).toBeTruthy();
    expect(screen.queryByText(/1 500 000/)).toBeNull();
    expect(screen.queryByRole('link', { name: /Qo'ng'iroq/ })).toBeNull();
  });

  it('istalgan so‘rov 402 olsa — darhol to‘xtatilgan ekran', async () => {
    let suspended = false;
    mockApi({
      ...signedInRoutes(fakeUser('ADMIN')),
      'GET /license/status': () =>
        json(suspended ? status({ state: 'SUSPENDED', reason: 'MANUAL_LOCK' }) : status()),
      'GET /ping': () => apiError(402, 'SUBSCRIPTION_EXPIRED'),
    });
    const ctx = start('/');
    await screen.findByRole('heading', { name: /Assalomu alaykum/ });
    suspended = true;
    await act(async () => {
      await ctx.session.request('/ping', z.unknown()).catch(() => undefined);
    });
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Obuna muddati tugagan' })).toBeTruthy();
    });
    expect(await screen.findByText(/yetkazib beruvchi tomonidan/)).toBeTruthy();
  });

  it('B95: ruxsat etilmagan davlat — barcha rollarga murojaat oynasi', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('MANAGER')),
      'GET /license/status': () =>
        json({
          ...status({ state: 'SUSPENDED', reason: 'REGION' }),
          region: { blocked: 'COUNTRY', country: 'TJ', mapUzOnly: true },
        }),
    });
    start('/');
    expect(
      await screen.findByRole('heading', { name: 'Bu hududda foydalanishga ruxsat berilmagan' }),
    ).toBeTruthy();
    expect(await screen.findByText(/Tojikiston/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Telegram/ })).toBeTruthy();
  });

  it('/license/status xato bersa — ilova bloklanmaydi', async () => {
    mockApi(signedInRoutes(fakeUser('ADMIN')));
    start('/');
    expect(await screen.findByRole('heading', { name: /Assalomu alaykum/ })).toBeTruthy();
  });
});
