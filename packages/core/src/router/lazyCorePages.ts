import { lazyPage } from './lazyPage';

// Kamdan-kam ochiladigan umumiy sahifalar — alohida chunk (login formasi, sozlamalar).
export const LoginPage = lazyPage(() => import('../pages/LoginPage'), 'LoginPage');
export const ChangePasswordPage = lazyPage(
  () => import('../pages/ChangePasswordPage'),
  'ChangePasswordPage',
);
// B61: parolni pochta orqali tiklash.
export const ForgotPasswordPage = lazyPage(
  () => import('../pages/ForgotPasswordPage'),
  'ForgotPasswordPage',
);
export const ResetPasswordPage = lazyPage(
  () => import('../pages/ResetPasswordPage'),
  'ResetPasswordPage',
);
export const SettingsPage = lazyPage(() => import('../pages/SettingsPage'), 'SettingsPage');
export const ProfilePage = lazyPage(() => import('../pages/ProfilePage'), 'ProfilePage');
export const NotificationsPage = lazyPage(
  () => import('../notifications/NotificationsPage'),
  'NotificationsPage',
);
export const InstallPage = lazyPage(() => import('../pwa/InstallPage'), 'InstallPage');
