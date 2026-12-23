import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { BarffApp, createBarffApp } from './BarffApp';
import type { AppDefinition } from './router/definition';
import {
  anonymousRoutes,
  apiError,
  fakeUser,
  json,
  mockApi,
  signedInRoutes,
  tokenResponse,
} from './test/fake-api';

const def: AppDefinition = {
  id: 'admin',
  icon: <svg aria-hidden />,
  tagline: 'Test',
  groups: [
    {
      items: [
        { key: 'dashboard', to: '/', label: 'nav.dashboard', icon: <svg aria-hidden /> },
        { key: 'orders', to: '/orders', label: 'nav.orders', icon: <svg aria-hidden /> },
        {
          key: 'users',
          to: '/users',
          label: 'nav.users',
          icon: <svg aria-hidden />,
          roles: ['ADMIN'],
        },
        { key: 'settings', to: '/settings', label: 'nav.settings', icon: <svg aria-hidden /> },
      ],
    },
  ],
};

function start(path = '/') {
  window.history.replaceState(null, '', path);
  const ctx = createBarffApp(def, '/');
  render(<BarffApp ctx={ctx} />);
  return ctx;
}

describe('BarffApp: marshrut himoyasi', () => {
  it('kirmagan → /login (redirect saqlanadi)', async () => {
    mockApi(anonymousRoutes());
    start('/orders');
    expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeTruthy();
    expect(screen.getAllByText('BARFF Admin').length).toBeGreaterThan(0);
    expect(window.location.pathname).toBe('/login');
    expect(new URLSearchParams(window.location.search).get('redirect')).toBe('/orders');
  });

  it("login → redirect sahifaga; noto'g'ri parol — xabar", async () => {
    const user = userEvent.setup();
    let attempts = 0;
    mockApi({
      ...anonymousRoutes(),
      'POST /auth/login': () => {
        attempts += 1;
        return attempts === 1
          ? apiError(401, 'INVALID_CREDENTIALS')
          : json(tokenResponse(fakeUser('ADMIN')));
      },
    });
    start('/orders');
    await screen.findByRole('heading', { name: 'Kirish' });
    await user.type(screen.getByLabelText(/Telefon/), '901234567');
    await user.type(screen.getByLabelText(/^Parol/, { selector: 'input' }), 'parol-123');
    await user.click(screen.getByRole('button', { name: 'Kirish' }));
    expect((await screen.findByRole('alert')).textContent).toContain("noto'g'ri");

    await user.click(screen.getByRole('button', { name: 'Kirish' }));
    await waitFor(() => {
      expect(window.location.pathname).toBe('/orders');
    });
    expect(await screen.findByRole('heading', { name: 'Buyurtmalar' })).toBeTruthy();
  });

  it('login: telefon to‘liq bo‘lmasa — so‘rov yuborilmaydi', async () => {
    const user = userEvent.setup();
    const { calls } = mockApi(anonymousRoutes());
    start('/login');
    await screen.findByRole('heading', { name: 'Kirish' });
    await user.type(screen.getByRole('textbox', { name: /Telefon raqami/ }), '90123');
    await user.type(screen.getByLabelText(/^Parol/, { selector: 'input' }), 'x');
    await user.click(screen.getByRole('button', { name: 'Kirish' }));
    expect(await screen.findByText("Telefon raqamini to'liq kiriting")).toBeTruthy();
    expect(calls.some((c) => c.path === '/auth/login')).toBe(false);
  });

  it('login: telefonsiz xodim — "Login" usuli, login + parol yuboriladi', async () => {
    const user = userEvent.setup();
    const { calls } = mockApi({
      ...anonymousRoutes(),
      'POST /auth/login': () =>
        json(tokenResponse(fakeUser('ADMIN', { phone: null, login: 'kuryer7' }))),
    });
    start('/login');
    await screen.findByRole('heading', { name: 'Kirish' });
    await user.click(screen.getByRole('radio', { name: 'Login' }));
    await user.type(screen.getByRole('textbox', { name: 'Login' }), 'Kuryer7');
    await user.type(screen.getByLabelText(/^Parol/, { selector: 'input' }), 'Kuryer-777');
    await user.click(screen.getByRole('button', { name: 'Kirish' }));
    await waitFor(() => {
      expect(calls.find((c) => c.path === '/auth/login')?.body).toEqual({
        login: 'Kuryer7',
        password: 'Kuryer-777',
        app: 'admin',
      });
    });
    expect(localStorage.getItem('barff.loginMode')).toBe('login');
    localStorage.removeItem('barff.loginMode');
  });

  it('boshqa rol (AGENT) admin ilovasida — alohida oyna yo‘q, kirish oynasi (B60)', async () => {
    mockApi(signedInRoutes(fakeUser('AGENT')));
    start('/');
    expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeTruthy();
    expect(window.location.pathname).toBe('/login');
    expect(screen.queryByText(/Bu ilova/)).toBeNull();
  });

  it('eski /wrong-app havolasi → /login', async () => {
    mockApi(anonymousRoutes());
    start('/wrong-app');
    expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeTruthy();
    expect(window.location.pathname).toBe('/login');
  });

  it('parol almashtirish majburiy → /change-password', async () => {
    mockApi(signedInRoutes(fakeUser('MANAGER', { mustChangePassword: true })));
    start('/orders');
    expect(await screen.findByRole('heading', { name: /Yangi parol/ })).toBeTruthy();
    expect(window.location.pathname).toBe('/change-password');
  });

  it('menyu rolga qarab: MANAGER "Xodimlar"ni ko‘rmaydi va yo‘l orqali ham ocholmaydi', async () => {
    mockApi(signedInRoutes(fakeUser('MANAGER')));
    start('/users');
    await waitFor(() => {
      expect(window.location.pathname).toBe('/');
    });
    const navs = await screen.findAllByRole('navigation');
    const text = navs.map((n) => n.textContent).join(' ');
    expect(text).toContain('Buyurtmalar');
    expect(text).not.toContain('Xodimlar');
  });

  it('ADMIN menyusida "Xodimlar" bor; /settings — til va chiqish', async () => {
    const user = userEvent.setup();
    mockApi({
      ...signedInRoutes(fakeUser('ADMIN')),
      'PATCH /auth/me': () => json(fakeUser('ADMIN', { locale: 'ru' })),
    });
    start('/settings');
    expect(await screen.findByRole('heading', { name: 'Sozlamalar', level: 1 })).toBeTruthy();
    const nav = screen
      .getAllByRole('navigation')
      .map((n) => n.textContent)
      .join(' ');
    expect(nav).toContain('Xodimlar');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Til' }), 'ru');
    expect(await screen.findByRole('heading', { name: 'Настройки', level: 1 })).toBeTruthy();
    expect(document.documentElement.lang).toBe('ru');
    expect(localStorage.getItem('barff-locale')).toBe('ru');
  });

  it('chiqish → /login', async () => {
    const user = userEvent.setup();
    mockApi(signedInRoutes(fakeUser('ADMIN')));
    start('/settings');
    await user.click(await screen.findByRole('button', { name: 'Chiqish' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Chiqish' }));
    expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeTruthy();
  });

  it('sessiya tugasa (refresh rad) — loginga qaytadi', async () => {
    const routes = signedInRoutes(fakeUser('ADMIN'));
    mockApi(routes);
    const ctx = start('/');
    await screen.findByRole('heading', { name: /Assalomu alaykum/ });
    mockApi(anonymousRoutes());
    await act(async () => {
      await ctx.session.refresh();
    });
    expect(await screen.findByRole('heading', { name: 'Kirish' })).toBeTruthy();
  });

  it("noma'lum yo'l — 404 sahifa", async () => {
    mockApi(signedInRoutes(fakeUser('ADMIN')));
    start('/yoq-sahifa');
    expect(await screen.findByText('Sahifa topilmadi')).toBeTruthy();
  });
});
