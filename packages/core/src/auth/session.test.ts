import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  anonymousRoutes,
  apiError,
  fakeUser,
  json,
  mockApi,
  signedInRoutes,
  tokenResponse,
} from '../test/fake-api';
import { AuthSession } from './session';

describe('AuthSession', () => {
  let session: AuthSession;
  afterEach(() => {
    session.dispose();
    vi.useRealTimers();
  });

  it('bootstrap: cookie yo‘q → anonim', async () => {
    mockApi(anonymousRoutes());
    session = new AuthSession();
    expect(session.getState().status).toBe('loading');
    await session.bootstrap();
    expect(session.getState()).toEqual({ status: 'anonymous', user: null });
  });

  it('bootstrap: cookie bor → foydalanuvchi tiklanadi (bir marta chaqiriladi)', async () => {
    const { calls } = mockApi(signedInRoutes(fakeUser('ADMIN')));
    session = new AuthSession();
    await Promise.all([session.bootstrap(), session.bootstrap()]);
    expect(session.user?.role).toBe('ADMIN');
    expect(calls.filter((c) => c.path === '/auth/refresh')).toHaveLength(1);
  });

  it('B23: qayta ochilganda oxirgi profil darhol, refresh fonda; rad etilsa — anonim', async () => {
    const user = fakeUser('AGENT');
    mockApi(signedInRoutes(user));
    session = new AuthSession();
    await session.bootstrap();
    session.dispose();
    // Ilova qayta ochildi, lekin sessiya serverda tugagan.
    mockApi(anonymousRoutes());
    session = new AuthSession();
    const boot = session.bootstrap();
    expect(session.getState()).toEqual({ status: 'authenticated', user });
    await boot;
    await vi.waitFor(() => {
      expect(session.getState().status).toBe('anonymous');
    });
    expect(localStorage.getItem('barff-session-user')).toBeNull();
  });

  it('S5: server vaqtincha ishlamasa (502) — sessiya saqlanadi, parol so‘ralmaydi', async () => {
    const user = fakeUser('ADMIN');
    mockApi(signedInRoutes(user));
    session = new AuthSession();
    await session.bootstrap();
    session.dispose();
    mockApi({ 'POST /auth/refresh': () => apiError(502, 'INTERNAL', 'Bad gateway') });
    session = new AuthSession();
    await session.bootstrap();
    await session.refresh();
    expect(session.getState()).toEqual({ status: 'authenticated', user });
    expect(localStorage.getItem('barff-session-user')).not.toBeNull();
  });

  it('login: access token keyingi so‘rovlarga Bearer bo‘lib qo‘shiladi', async () => {
    const user = fakeUser('COURIER');
    const { calls } = mockApi({
      ...anonymousRoutes(),
      'POST /auth/login': () => json(tokenResponse(user)),
      'GET /auth/me': () => json(user),
    });
    session = new AuthSession();
    await session.login({ phone: '+998900000004', password: 'x' });
    await session.reloadUser();
    const me = calls.find((c) => c.path === '/auth/me');
    expect(me?.headers.get('authorization')).toBe('Bearer test.access.token');
  });

  it('401 → bir marta refresh + qayta urinish', async () => {
    const user = fakeUser('ADMIN');
    let meCalls = 0;
    const { calls } = mockApi({
      'POST /auth/refresh': () => json(tokenResponse(user)),
      'GET /auth/me': () => {
        meCalls += 1;
        return meCalls === 1 ? apiError(401, 'UNAUTHORIZED') : json(user);
      },
    });
    session = new AuthSession();
    await expect(session.reloadUser()).resolves.toMatchObject({ role: 'ADMIN' });
    expect(calls.filter((c) => c.path === '/auth/refresh')).toHaveLength(1);
    expect(meCalls).toBe(2);
  });

  it('refresh rad etilsa — anonim holat va xato tashlanadi', async () => {
    mockApi({ ...anonymousRoutes(), 'GET /auth/me': () => apiError(401, 'UNAUTHORIZED') });
    session = new AuthSession();
    await expect(session.reloadUser()).rejects.toMatchObject({ status: 401 });
    expect(session.getState().status).toBe('anonymous');
  });

  it('parallel 401 lar — bitta refresh (single-flight)', async () => {
    const user = fakeUser('ADMIN');
    let ok = false;
    const { calls } = mockApi({
      'POST /auth/refresh': async () => {
        await new Promise((r) => setTimeout(r, 10));
        ok = true;
        return json(tokenResponse(user));
      },
      'GET /auth/me': () => (ok ? json(user) : apiError(401, 'UNAUTHORIZED')),
    });
    session = new AuthSession();
    await Promise.all([session.reloadUser(), session.reloadUser(), session.reloadUser()]);
    expect(calls.filter((c) => c.path === '/auth/refresh')).toHaveLength(1);
  });

  it('logout: tarmoq bo‘lmasa ham lokal sessiya tozalanadi', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('AGENT')),
      'POST /auth/logout': () => {
        throw new TypeError('Failed to fetch');
      },
    });
    session = new AuthSession();
    await session.bootstrap();
    await session.logout();
    expect(session.getState().status).toBe('anonymous');
  });

  it('tarmoq xatosi: kirgan foydalanuvchi sessiyasi saqlanadi (offline)', async () => {
    let offline = false;
    mockApi({
      'POST /auth/refresh': () => {
        if (offline) throw new TypeError('Failed to fetch');
        return json(tokenResponse(fakeUser('COURIER')));
      },
    });
    session = new AuthSession();
    await session.bootstrap();
    offline = true;
    expect(await session.refresh()).toBe(false);
    expect(session.getState().status).toBe('authenticated');
  });

  it('access muddati tugashidan oldin avtomatik yangilanadi', async () => {
    vi.useFakeTimers();
    const { calls } = mockApi(signedInRoutes(fakeUser('ADMIN')));
    session = new AuthSession();
    await session.bootstrap();
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(900_000 - 60_000 + 10);
    expect(calls.filter((c) => c.path === '/auth/refresh')).toHaveLength(2);
  });

  it('subscribe — holat o‘zgarganda chaqiriladi', async () => {
    mockApi(signedInRoutes(fakeUser('ADMIN')));
    session = new AuthSession();
    const fn = vi.fn();
    session.subscribe(fn);
    await session.bootstrap();
    expect(fn).toHaveBeenCalled();
  });
});
