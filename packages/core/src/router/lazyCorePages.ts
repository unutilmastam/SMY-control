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
// B54: ichki chat — alohida chunk.
export const ChatPage = lazyPage(() => import('../chat/ChatPage'), 'ChatPage');
// B57: qarzlar — admin, ombor, agent.
export const DebtsPage = lazyPage(() => import('../debts/DebtsPage'), 'DebtsPage');
export const DebtPage = lazyPage(() => import('../debts/DebtPage'), 'DebtPage');
// B77: nakladnoylar (raqam bo'yicha qidirish) — admin, agent, ombor, kuryer.
export const InvoicesPage = lazyPage(() => import('../invoices/InvoicesPage'), 'InvoicesPage');
