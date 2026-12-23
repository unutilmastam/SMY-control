import './i18n/types';

// API
export { ApiRequestError, isApiError } from './api/errors';
export { http, type HttpOptions } from './api/http';
export { errorMessage } from './api/messages';
export { openPdf } from './api/pdf';

// Auth
export { CoreProvider, useAppInfo, useAuth, useSession } from './auth/context';
export { AuthSession, type AuthState, type AuthStatus } from './auth/session';

// Oflayn kesh (docs/13 §9)
export { offlineCached, readOfflineCache, useOfflinePrefill } from './offline/cachedQuery';
export { cacheClear, cacheGet, cacheSet, type CacheEntry } from './offline/idb';
export {
  flushOutbox,
  outboxAdd,
  outboxList,
  outboxRemove,
  outboxRetry,
  subscribeOutbox,
  type FlushResult,
  type NewOutboxEntry,
  type OutboxEntry,
  type OutboxKind,
} from './offline/outbox';
export {
  REALTIME_ACTIVE_MS,
  realtimeQueryOptions,
  useOnline,
  useOutbox,
  useOutboxSync,
} from './offline/realtime';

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
export { BarffApp, createBarffApp, type BarffAppContext } from './BarffApp';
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
// B57: qarzlar bo'limi.
export { DebtPage, DebtsPage, InvoicesPage } from './router/lazyCorePages';
export { DEBTS_KEY, debtListQuery } from './debts/api';

// Katalog formatlash
export { pickName, pickUzRuName, useCatalogFormat, volumeParts } from './catalog';

// Qoldiq (B12): Ombor ilovasi va Admin → Ombor.
export { STOCK_KEY } from './stock/api';
export { StockScreen } from './stock/StockScreen';
export { DeliveryProofCard } from './orders/DeliveryProofCard';
export { BonusTag, itemKey } from './orders/BonusTag';
export { AuthImage } from './files/AuthImage';
export { useAuthImage } from './files/useAuthImage';
export { OrderDocuments, orderReceiptsKey } from './orders/OrderDocuments';
export { LazyLiveTracking } from './orders/LazyLiveTracking';
export { ColleaguesSection, groupByRole, staffDirectoryQuery } from './staff/StaffDirectory';
