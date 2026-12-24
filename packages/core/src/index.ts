import './i18n/types';

// API
export { ApiRequestError, isApiError } from './api/errors';
export { http, type HttpOptions } from './api/http';
export { errorMessage } from './api/messages';
export { openPdf } from './api/pdf';

// Auth
export { CoreProvider, useAppInfo, useAuth, useSession } from './auth/context';
export { AuthSession, type AuthState, type AuthStatus } from './auth/session';

// Obuna (docs/09)
export {
  LICENSE_POLL_MS,
  formatIsoDay,
  formatTashkentDate,
  licensePaymentsQuery,
  licenseStatusQuery,
  openReceipt,
} from './license/api';
export {
  LICENSE_ADMIN_ROLES,
  LicenseBanner,
  LicenseSuspendedView,
  isLicenseAdmin,
} from './license/LicenseViews';
export {
  LicenseStateBadge,
  LicenseStatusCard,
  SubscriptionPaymentList,
  type LicenseStatusCardProps,
  type SubscriptionPaymentListProps,
} from './license/LicenseCards';
export { useLicense, type LicenseState } from './license/useLicense';

// i18n
export {
  DEFAULT_LOCALE,
  initI18n,
  loadLocale,
  isLocale,
  LOCALE_LABELS,
  LOCALE_STORAGE_KEY,
  setLocale,
  storedLocale,
  type Messages,
} from './i18n';

// Router va ilova
export { SmyApp, createSmyApp, type SmyAppContext } from './SmyApp';
export { activeNavKey, AppLayout } from './router/AppLayout';
export { lazyPage, PageFallback, preloadPagesWhenIdle } from './router/lazyPage';
export {
  buildRouteTree,
  createAppRouter,
  type AppRouter,
  type RouterContext,
} from './router/createAppRouter';
export {
  allNavItems,
  staticPrefix,
  useAppDefinition,
  visibleGroups,
  type AppDefinition,
  type AppExtraRoute,
  type AppNavGroup,
  type AppNavItem,
  type AppProfileLink,
  type NavLabelKey,
} from './router/definition';
export { redirectIfAuthenticated, requireAppUser, safeRedirect } from './router/guards';

// Sahifalar
export { AboutCard, AboutSection, appAboutQuery, type AboutContent } from './pages/AboutSection';
export { ChangePasswordForm } from './pages/ChangePasswordForm';
export { ComingSoonPage } from './pages/ComingSoonPage';
export { LoginPage } from './router/lazyCorePages';
export { NotFoundPage } from './pages/NotFoundPage';
export { ProfilePage } from './router/lazyCorePages';
export { SettingsPage } from './router/lazyCorePages';
export { APP_VERSION } from './version';
// PWA (docs/08)
export { isIOS, isStandalone, setAppBadge } from './pwa/env';
export { lockPortrait } from './pwa/portrait';
export { checkForUpdatesHourly, showUpdateReady } from './pwa/update';
// Ovozli signal (B28): umumiy AudioContext, takrorlanmaydi.
export {
  armAudioUnlock,
  playChime,
  playNotify,
  playSound,
  unlockAudio,
} from './notifications/sound';
export { InstallPage } from './router/lazyCorePages';


export { AuthImage } from './files/AuthImage';
export { useAuthImage } from './files/useAuthImage';
