import {
  API_PREFIX,
  ErrorCode,
  authTokenResponseSchema,
  authUserSchema,
  type AuthTokenResponse,
  type AuthUser,
  type UserPrefs,
  type ChangePasswordRequest,
  type Locale,
  type LoginRequest,
} from '@smy/shared';
import { z } from 'zod';
import { cacheClear } from '../offline/idb';
import { ApiRequestError } from '../api/errors';
import { http, type HttpOptions } from '../api/http';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
}

const okSchema = z.object({ ok: z.literal(true) });

/** Access token tugashidan shuncha oldin yangilanadi. */
const REFRESH_AHEAD_MS = 60_000;
const LOCK_NAME = 'barff-auth-refresh';
/**
 * B23 (docs/16 R6): oxirgi foydalanuvchi profili — ilova qayta ochilganda server javobini
 * kutmasdan darhol ko'rsatish uchun. Token EMAS (token faqat xotirada va httpOnly cookie'da);
 * chiqishda va sessiya tugaganda o'chiriladi. Server baribir har so'rovni tekshiradi.
 */
const USER_SNAPSHOT_KEY = 'barff-session-user';

function readSnapshot(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = authUserSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function writeSnapshot(user: AuthUser | null): void {
  try {
    if (user) localStorage.setItem(USER_SNAPSHOT_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_SNAPSHOT_KEY);
  } catch {
    // private rejim / to'la xotira — jim
  }
}

/**
 * Sessiya (docs/07 §1): access token faqat xotirada; refresh — httpOnly cookie (JS ko'rmaydi).
 * - Sahifa ochilganda `bootstrap()` cookie orqali sessiyani tiklaydi.
 * - Muddat tugashidan 1 daqiqa oldin avtomatik yangilanadi; 401 kelsa — bir marta yangilab qayta urinadi.
 * - Bir nechta tab / ilova bir vaqtda yangilamasin (rotation): Web Locks bilan navbat.
 */
export class AuthSession {
  private state: AuthState = { status: 'loading', user: null };
  private accessToken: string | null = null;
  private listeners = new Set<() => void>();
  private refreshing: Promise<boolean> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private bootstrapped: Promise<void> | null = null;
  private expiredListeners = new Set<() => void>();

  getState = (): AuthState => this.state;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  /**
   * Server `402 SUBSCRIPTION_EXPIRED` qaytardi (docs/09 §3.5) — obuna holati qayta tekshiriladi
   * va SuspendedScreen ko'rsatiladi.
   */
  onSubscriptionExpired = (fn: () => void): (() => void) => {
    this.expiredListeners.add(fn);
    return () => {
      this.expiredListeners.delete(fn);
    };
  };

  private notifyExpired() {
    for (const fn of this.expiredListeners) fn();
  }

  get user(): AuthUser | null {
    return this.state.user;
  }

  get isAuthenticated(): boolean {
    return this.state.status === 'authenticated';
  }

  private set(next: AuthState) {
    this.state = next;
    if (next.status !== 'loading') writeSnapshot(next.user);
    for (const fn of this.listeners) fn();
  }

  /** B98: tayyor token javobini qo'llash (SMY: Face ID bilan kirish). */
  apply(res: AuthTokenResponse) {
    this.accessToken = res.accessToken;
    this.set({ status: 'authenticated', user: res.user });
    this.schedule(res.expiresIn * 1000);
  }

  private clear() {
    this.accessToken = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.set({ status: 'anonymous', user: null });
  }

  private schedule(ttlMs: number) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.refresh(), Math.max(ttlMs - REFRESH_AHEAD_MS, 5_000));
  }

  /**
   * Ilova ochilganda bir marta: cookie bo'lsa — sessiya tiklanadi.
   * B23: avval kirgan qurilmada oxirgi profil darhol qo'yiladi (ekran kutmaydi), refresh fonda.
   * Refresh rad etilsa — anonim holat va login (marshrutlar qayta tekshiriladi).
   */
  bootstrap(): Promise<void> {
    if (!this.bootstrapped) {
      const snapshot = this.state.status === 'loading' ? readSnapshot() : null;
      const refreshed = this.refresh().then(() => undefined);
      if (snapshot) {
        this.set({ status: 'authenticated', user: snapshot });
        this.bootstrapped = Promise.resolve();
      } else {
        this.bootstrapped = refreshed;
      }
    }
    return this.bootstrapped;
  }

  async login(body: LoginRequest): Promise<AuthUser> {
    const res = await http('/auth/login', authTokenResponseSchema, { method: 'POST', body });
    this.apply(res);
    return res.user;
  }

  /** B61: pochtaga tiklash havolasi. Javob doim bir xil (pochta borligi oshkor qilinmaydi). */
  async forgotPassword(email: string): Promise<void> {
    await http('/auth/password/forgot', okSchema, { method: 'POST', body: { email } });
  }

  /** B61: havoladagi token bilan yangi parol. Keyin odatdagidek kiriladi. */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    await http('/auth/password/reset', okSchema, { method: 'POST', body: { token, newPassword } });
  }

  async logout(): Promise<void> {
    try {
      await http('/auth/logout', okSchema, { method: 'POST' });
    } catch {
      // tarmoq bo'lmasa ham lokal sessiya tozalanadi
    }
    // Oflayn kesh (katalog, narxlar) — keyingi foydalanuvchi ko'rmasin.
    await cacheClear();
    this.clear();
  }

  /** Refresh (single-flight). Muvaffaqiyatsiz bo'lsa — anonim holat. */
  refresh(): Promise<boolean> {
    this.refreshing ??= this.withLock(async () => {
      try {
        const res = await http('/auth/refresh', authTokenResponseSchema, { method: 'POST' });
        this.apply(res);
        return true;
      } catch (e) {
        // S5: faqat server sessiyani rad etsa (401/403) chiqariladi. Tarmoq uzilishi, sekin yoki
        // ishlamay turgan server (5xx, 429) — sessiya saqlanadi, keyinroq qayta uriniladi.
        // Avval hosting bir lahza 502 bersa foydalanuvchi chiqib ketib, parol so'ralardi.
        const rejected = e instanceof ApiRequestError && (e.status === 401 || e.status === 403);
        if (!rejected && this.state.user) {
          if (this.timer) clearTimeout(this.timer);
          this.timer = setTimeout(() => void this.refresh(), 30_000);
          return false;
        }
        this.clear();
        return false;
      }
    }).finally(() => {
      this.refreshing = null;
    });
    return this.refreshing;
  }

  private async withLock<T>(fn: () => Promise<T>): Promise<T> {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    if (typeof locks?.request !== 'function') return fn();
    return locks.request(LOCK_NAME, fn);
  }

  /** Himoyalangan so'rov: Bearer qo'shiladi, 401 da bir marta refresh + qayta urinish. */
  async request<S extends z.ZodType>(
    path: string,
    schema: S | null,
    opts: HttpOptions = {},
  ): Promise<z.output<S>> {
    // B23: profil keshdan qo'yilgan, token hali kelmagan — ortiqcha 401 aylanishisiz kutamiz.
    if (!this.accessToken && this.refreshing) await this.refreshing;
    const send = () =>
      http(path, schema, {
        ...opts,
        headers: {
          ...opts.headers,
          ...(this.accessToken ? { authorization: `Bearer ${this.accessToken}` } : {}),
        },
      });
    try {
      return await send();
    } catch (e) {
      if (e instanceof ApiRequestError && e.code === ErrorCode.SUBSCRIPTION_EXPIRED) {
        this.notifyExpired();
        throw e;
      }
      if (!(e instanceof ApiRequestError) || e.status !== 401) throw e;
      if (!(await this.refresh())) throw e;
      return send();
    }
  }

  /** Fayl (masalan, kvitansiya PDF) — Bearer bilan, Blob qaytaradi. */
  async download(path: string, signal?: AbortSignal): Promise<Blob> {
    const send = () =>
      fetch(`${API_PREFIX}${path}`, {
        headers: this.accessToken ? { authorization: `Bearer ${this.accessToken}` } : {},
        credentials: 'same-origin',
        ...(signal ? { signal } : {}),
      });
    let res: Response;
    try {
      res = await send();
      if (res.status === 401 && (await this.refresh())) res = await send();
    } catch (e) {
      throw ApiRequestError.network(e);
    }
    if (!res.ok) throw await ApiRequestError.fromResponse(res);
    return res.blob();
  }

  async reloadUser(): Promise<AuthUser> {
    const user = await this.request('/auth/me', authUserSchema);
    this.set({ status: 'authenticated', user });
    return user;
  }

  async changePassword(body: ChangePasswordRequest): Promise<void> {
    await this.request('/auth/change-password', okSchema, { method: 'POST', body });
    await this.reloadUser();
  }

  async updateLocale(locale: Locale): Promise<void> {
    const user = await this.request('/auth/me', authUserSchema, {
      method: 'PATCH',
      body: { locale },
    });
    this.set({ status: 'authenticated', user });
  }

  /** B73: akkaunt sozlamalari (qisman yangilash) — barcha qurilmalarda bir xil. */
  async updatePrefs(prefs: UserPrefs): Promise<AuthUser> {
    const user = await this.request('/auth/me', authUserSchema, {
      method: 'PATCH',
      body: { prefs },
    });
    this.set({ status: 'authenticated', user });
    return user;
  }

  /** R16: ADMIN o'z ismi va telefoni. */
  async updateProfile(body: {
    fullName?: string;
    phone?: string;
    email?: string | null;
  }): Promise<AuthUser> {
    const user = await this.request('/auth/me', authUserSchema, { method: 'PATCH', body });
    this.set({ status: 'authenticated', user });
    return user;
  }

  /** O'z rasmi (siqilgan WebP/JPEG); `null` — olib tashlash. */
  async setAvatar(image: Blob | null): Promise<AuthUser> {
    const user = image
      ? await this.request('/auth/me/avatar', authUserSchema, { method: 'POST', rawBody: image })
      : await this.request('/auth/me/avatar', authUserSchema, { method: 'DELETE' });
    this.set({ status: 'authenticated', user });
    return user;
  }

  /** Testlar uchun. */
  dispose() {
    if (this.timer) clearTimeout(this.timer);
    this.listeners.clear();
    this.expiredListeners.clear();
  }
}
