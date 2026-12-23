import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { BarffApp, createBarffApp } from '../BarffApp';
import type { AppDefinition } from '../router/definition';
import { anonymousRoutes, apiError, json, mockApi } from '../test/fake-api';

const def = (id: AppDefinition['id']): AppDefinition => ({
  id,
  icon: <svg aria-hidden />,
  tagline: 'Test',
  groups: [
    { items: [{ key: 'dashboard', to: '/', label: 'nav.dashboard', icon: <svg aria-hidden /> }] },
  ],
});

function start(path: string, id: AppDefinition['id'] = 'admin') {
  window.history.replaceState(null, '', path);
  render(<BarffApp ctx={createBarffApp(def(id), '/')} />);
}

const TOKEN = 'a'.repeat(43);

describe('B61: parolni pochta orqali tiklash', () => {
  it('admin kirish oynasida "Parolni unutdingizmi?" havolasi; boshqa ilovada — yo‘q', async () => {
    mockApi(anonymousRoutes());
    start('/login');
    expect(await screen.findByRole('link', { name: 'Parolni unutdingizmi?' })).toBeTruthy();
  });

  it('diler ilovasida — "Admin bilan bog‘laning" matni', async () => {
    mockApi(anonymousRoutes());
    start('/login', 'diler');
    await screen.findByRole('heading', { name: 'Kirish' });
    expect(screen.queryByRole('link', { name: 'Parolni unutdingizmi?' })).toBeNull();
    expect(screen.getByText(/Admin bilan bog'laning/)).toBeTruthy();
  });

  it("pochta yuboriladi → \"Pochtangizni tekshiring\"; noto'g'ri pochta — so'rovsiz xato", async () => {
    const user = userEvent.setup();
    const bodies: unknown[] = [];
    mockApi({
      ...anonymousRoutes(),
      'POST /auth/password/forgot': (init) => {
        bodies.push(JSON.parse(typeof init?.body === 'string' ? init.body : '{}'));
        return json({ ok: true });
      },
    });
    start('/forgot-password');
    await screen.findByRole('heading', { name: 'Parolni tiklash' });
    const input = screen.getByLabelText(/Elektron pochta/);
    await user.type(input, 'xato-pochta');
    await user.click(screen.getByRole('button', { name: 'Havolani yuborish' }));
    expect(await screen.findByText(/Pochta manzili noto'g'ri/)).toBeTruthy();
    expect(bodies).toHaveLength(0);

    await user.clear(input);
    await user.type(input, ' Boss@Example.com ');
    await user.click(screen.getByRole('button', { name: 'Havolani yuborish' }));
    expect(await screen.findByText('Pochtangizni tekshiring')).toBeTruthy();
    expect(bodies).toEqual([{ email: 'boss@example.com' }]);
  });

  it('yangi parol saqlanadi → "Parol yangilandi"', async () => {
    const user = userEvent.setup();
    const bodies: unknown[] = [];
    mockApi({
      ...anonymousRoutes(),
      'POST /auth/password/reset': (init) => {
        bodies.push(JSON.parse(typeof init?.body === 'string' ? init.body : '{}'));
        return json({ ok: true });
      },
    });
    start(`/reset-password?token=${TOKEN}`);
    await screen.findByRole('heading', { name: 'Yangi parol' });
    await user.type(
      screen.getByLabelText(/^Yangi parol\b/, { selector: 'input' }),
      'yangi-parol-1',
    );
    await user.type(screen.getByLabelText(/takrorlang/, { selector: 'input' }), 'boshqa-parol');
    await user.click(screen.getByRole('button', { name: 'Saqlash' }));
    expect(await screen.findByText('Parollar mos emas')).toBeTruthy();
    expect(bodies).toHaveLength(0);

    await user.clear(screen.getByLabelText(/takrorlang/, { selector: 'input' }));
    await user.type(screen.getByLabelText(/takrorlang/, { selector: 'input' }), 'yangi-parol-1');
    await user.click(screen.getByRole('button', { name: 'Saqlash' }));
    expect(await screen.findByText('Parol yangilandi')).toBeTruthy();
    expect(bodies).toEqual([{ token: TOKEN, newPassword: 'yangi-parol-1' }]);
  });

  it('eskirgan havola (server 400) — "Havola eskirgan"', async () => {
    const user = userEvent.setup();
    mockApi({
      ...anonymousRoutes(),
      'POST /auth/password/reset': () => apiError(400, 'VALIDATION_ERROR', 'Havola eskirgan'),
    });
    start(`/reset-password?token=${TOKEN}`);
    await screen.findByRole('heading', { name: 'Yangi parol' });
    await user.type(
      screen.getByLabelText(/^Yangi parol\b/, { selector: 'input' }),
      'yangi-parol-1',
    );
    await user.type(screen.getByLabelText(/takrorlang/, { selector: 'input' }), 'yangi-parol-1');
    await user.click(screen.getByRole('button', { name: 'Saqlash' }));
    expect(await screen.findByText('Havola eskirgan')).toBeTruthy();
    expect(screen.getByRole('link', { name: "Yangi havola so'rash" })).toBeTruthy();
  });

  it('tokensiz havola — darhol "Havola eskirgan"', async () => {
    mockApi(anonymousRoutes());
    start('/reset-password');
    await waitFor(() => {
      expect(screen.getByText('Havola eskirgan')).toBeTruthy();
    });
  });
});
