import type { AuthTokenResponse, AuthUser, Role } from '@smy/shared';
import { vi } from 'vitest';

type Handler = (init: RequestInit | undefined, url: string) => Response | Promise<Response>;

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export function apiError(status: number, code: string, message = code, details?: unknown) {
  return json({ error: { code, message, ...(details === undefined ? {} : { details }) } }, status);
}

export function fakeUser(role: Role, over: Partial<AuthUser> = {}): AuthUser {
  return {
    id: '01TESTUSER0000000000000000',
    phone: '+998900000001',
    login: null,
    fullName: 'Test Foydalanuvchi',
    role,
    locale: 'uz',
    mustChangePassword: false,
    avatarUrl: null,
    email: null,
    prefs: {},
    ...over,
  };
}

export function tokenResponse(user: AuthUser): AuthTokenResponse {
  return { accessToken: 'test.access.token', expiresIn: 900, user };
}

/**
 * fetch'ni soxtalashtiradi: `"POST /auth/login": handler`. Topilmagan yo'l — 404.
 * Chaqiruvlar ro'yxati qaytariladi.
 */
export function mockApi(routes: Record<string, Handler>) {
  const calls: { method: string; path: string; body: unknown; headers: Headers }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const path = url.replace(/^https?:\/\/[^/]+/, '').replace(/^\/api\/v1/, '');
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
    calls.push({ method, path, body, headers: new Headers(init?.headers) });
    const handler = routes[`${method} ${path}`];
    if (!handler) return apiError(404, 'NOT_FOUND');
    return handler(init, url);
  });
  vi.stubGlobal('fetch', fetchMock);
  return { calls, fetchMock };
}

/** Kirmagan foydalanuvchi: refresh → 401. */
export function anonymousRoutes(): Record<string, Handler> {
  return { 'POST /auth/refresh': () => apiError(401, 'UNAUTHORIZED') };
}

/** Kirgan foydalanuvchi: refresh → token. */
export function signedInRoutes(user: AuthUser): Record<string, Handler> {
  return {
    'POST /auth/refresh': () => json(tokenResponse(user)),
    'GET /auth/me': () => json(user),
    'POST /auth/logout': () => json({ ok: true }),
  };
}
