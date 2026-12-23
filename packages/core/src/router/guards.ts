import { canUseApp, type AppInfo } from '@smy/shared';
import { redirect } from '@tanstack/react-router';
import type { AuthSession } from '../auth/session';

/**
 * Faqat ichki yo'l (`/orders/5`) — ochiq redirect hujumidan himoya:
 * `//evil.com`, `https://...`, `/\\evil` rad etiladi.
 */
export function safeRedirect(target: unknown, fallback = '/'): string {
  if (typeof target !== 'string' || !target.startsWith('/')) return fallback;
  if (target.startsWith('//') || target.startsWith('/\\')) return fallback;
  return target;
}

/**
 * Himoyalangan bo'limlar: kirmagan yoki boshqa ilova hodimi — /login (B60: alohida "boshqa ilova"
 * oynasi yo'q), parol majburiy — /change-password.
 */
export async function requireAppUser(
  session: AuthSession,
  app: AppInfo,
  location: { href: string; pathname: string },
): Promise<void> {
  await session.bootstrap();
  const user = session.user;
  if (!user || !canUseApp(app.id, user.role)) {
    throw redirect({ to: '/login', search: { redirect: location.href } });
  }
  if (user.mustChangePassword) throw redirect({ to: '/change-password' });
}

/** /login: allaqachon kirgan bo'lsa — kerakli joyga. */
export async function redirectIfAuthenticated(
  session: AuthSession,
  app: AppInfo,
  target: unknown,
): Promise<void> {
  await session.bootstrap();
  const user = session.user;
  // Boshqa ilova hodimi — shu ilova uchun kirmagan hisoblanadi: kirish oynasi ko'rsatiladi.
  if (!user || !canUseApp(app.id, user.role)) return;
  if (user.mustChangePassword) throw redirect({ to: '/change-password' });
  throw redirect({ href: safeRedirect(target) });
}
