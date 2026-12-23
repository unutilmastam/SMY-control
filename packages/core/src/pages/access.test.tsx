import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { BarffApp, createBarffApp } from '../BarffApp';
import type { AppDefinition } from '../router/definition';
import {
  anonymousRoutes,
  apiError,
  fakeUser,
  json,
  mockApi,
  tokenResponse,
} from '../test/fake-api';

const TOKEN = 'a'.repeat(43);

const def: AppDefinition = {
  id: 'diler',
  icon: <svg aria-hidden />,
  tagline: 'Test',
  groups: [
    {
      items: [
        { key: 'home', to: '/', label: 'nav.home', icon: <svg aria-hidden /> },
        { key: 'settings', to: '/settings', label: 'nav.settings', icon: <svg aria-hidden /> },
      ],
    },
  ],
};

function start() {
  window.history.replaceState(null, '', '/login');
  render(<BarffApp ctx={createBarffApp(def, '/')} />);
}

const status = (over: Record<string, unknown> = {}) =>
  json({ required: true, status: 'PENDING', attemptsLeft: 3, appealSent: false, ...over });

describe('B25: maxfiy kod oynasi (Agent ilovasi)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('yangi qurilma: token olinadi → kod → login oynasi → qurilma tokeni bilan kirish', async () => {
    const user = userEvent.setup();
    let unlocked = false;
    const api = mockApi({
      ...anonymousRoutes(),
      'POST /auth/device/start': () => json({ deviceToken: TOKEN }),
      'POST /auth/device/status': () => status(unlocked ? { status: 'ACTIVE' } : {}),
      'POST /auth/device/unlock': () => {
        unlocked = true;
        return status({ status: 'ACTIVE' });
      },
      'POST /auth/login': () => json(tokenResponse(fakeUser('AGENT'))),
    });
    start();
    expect(await screen.findByRole('heading', { name: 'Maxfiy kod' })).toBeTruthy();
    expect(localStorage.getItem('barff.device.diler')).toBe(TOKEN);
    // Login maydoni hali yo'q.
    expect(screen.queryByLabelText(/^Parol/, { selector: 'input' })).toBeNull();

    await user.type(screen.getByLabelText(/Maxfiy kod \(5 raqam\)/), '40719');
    await screen.findByLabelText(/^Parol/, { selector: 'input' });
    const unlock = api.calls.find((c) => c.path === '/auth/device/unlock');
    expect(unlock?.body).toEqual({ deviceToken: TOKEN, code: '40719' });

    await user.type(screen.getByLabelText(/Telefon/), '901234567');
    await user.type(screen.getByLabelText(/^Parol/, { selector: 'input' }), 'parol-123');
    await user.click(screen.getByRole('button', { name: 'Kirish' }));
    await waitFor(() => {
      expect(api.calls.some((c) => c.path === '/auth/login')).toBe(true);
    });
    const login = api.calls.find((c) => c.path === '/auth/login');
    expect(login?.body).toMatchObject({ deviceToken: TOKEN, login: '+998901234567' });
  });

  it('xato kod — qolgan urinish; 3-xato — blok oynasi, murojaat yuboriladi', async () => {
    const user = userEvent.setup();
    localStorage.setItem('barff.device.diler', TOKEN);
    let fails = 0;
    let appealed = false;
    const api = mockApi({
      ...anonymousRoutes(),
      'POST /auth/device/status': () =>
        status(fails >= 3 ? { status: 'BLOCKED', attemptsLeft: 0, appealSent: appealed } : {}),
      'POST /auth/device/unlock': () => {
        fails += 1;
        return fails >= 3
          ? apiError(423, 'DEVICE_BLOCKED')
          : apiError(400, 'ACCESS_CODE_INVALID', 'x', { attemptsLeft: 3 - fails });
      },
      'POST /auth/device/appeal': () => {
        appealed = true;
        return status({ status: 'BLOCKED', attemptsLeft: 0, appealSent: true });
      },
    });
    start();
    const input = await screen.findByLabelText(/Maxfiy kod \(5 raqam\)/);
    await user.type(input, '11122');
    expect((await screen.findByText(/2 ta urinish qoldi/)).textContent).toBeTruthy();
    await user.type(screen.getByLabelText(/Maxfiy kod \(5 raqam\)/), '11133');
    expect(await screen.findByText(/1 ta urinish qoldi/)).toBeTruthy();
    await user.type(screen.getByLabelText(/Maxfiy kod \(5 raqam\)/), '11144');

    expect(await screen.findByRole('heading', { name: 'Qurilma bloklandi' })).toBeTruthy();
    await user.type(screen.getByLabelText(/Ismingiz/), 'Jasur');
    await user.click(screen.getByRole('button', { name: 'Adminga murojaat yuborish' }));
    expect(await screen.findByText(/Murojaat yuborildi/)).toBeTruthy();
    expect(api.calls.find((c) => c.path === '/auth/device/appeal')?.body).toMatchObject({
      deviceToken: TOKEN,
      fullName: 'Jasur',
    });
  });

  it('server talab qilmasa (dev) — darhol login oynasi', async () => {
    mockApi({
      ...anonymousRoutes(),
      'POST /auth/device/start': () => json({ deviceToken: TOKEN }),
      'POST /auth/device/status': () => status({ required: false }),
    });
    start();
    expect(await screen.findByLabelText(/^Parol/, { selector: 'input' })).toBeTruthy();
  });

  it('server ishlamasa — xato va "Qayta urinish"', async () => {
    mockApi({
      ...anonymousRoutes(),
      'POST /auth/device/start': () => apiError(503, 'SERVICE_UNAVAILABLE'),
    });
    start();
    expect(await screen.findByRole('button', { name: /Qayta urinish/ })).toBeTruthy();
  });
});
