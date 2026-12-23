import { APPS } from '@smy/shared';
import { UIProvider, UiStringsProvider, type UiStrings } from '@smy/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import type { i18n } from 'i18next';
import { useEffect, useMemo, type ReactNode } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { CoreProvider } from './auth/context';
import { AuthSession } from './auth/session';
import { initI18n } from './i18n';
import { createAppRouter, type AppRouter } from './router/createAppRouter';
import { preloadPagesWhenIdle } from './router/lazyPage';
import { hideSplash } from './pwa/splash';
import { DefinitionProvider, type AppDefinition } from './router/definition';
import { startPwaRuntime } from './pwa/runtime';
import { persistQueries, queryCacheKey, restoreQueries } from './offline/queryPersist';

export interface BarffAppContext {
  def: AppDefinition;
  session: AuthSession;
  queryClient: QueryClient;
  i18n: i18n;
  router: AppRouter;
}

/** Ilova uchun barcha xizmatlarni yaratadi (main.tsx da bir marta). */
export function createBarffApp(def: AppDefinition, basepath: string): BarffAppContext {
  startPwaRuntime();
  const session = new AuthSession();
  // B23: sessiya darhol tiklana boshlaydi (React chizilishini kutmaydi).
  void session.bootstrap();
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true },
    },
  });
  // B23: oxirgi ma'lumotlar keshdan (ilova qayta ochilganda ekranlar darhol to'ladi).
  const cacheKey = () => (session.user ? queryCacheKey(def.id, session.user.id) : null);
  const initialKey = cacheKey();
  if (initialKey) void restoreQueries(queryClient, initialKey).catch(() => undefined);
  persistQueries(queryClient, cacheKey);
  const i18nInstance = initI18n();
  // Login'dan keyin server'dagi til tanlovi qo'llanadi.
  session.subscribe(() => {
    const locale = session.user?.locale;
    if (locale && locale !== i18nInstance.language) void i18nInstance.changeLanguage(locale);
  });
  // Sessiya o'zgarsa (kirish/chiqish) — marshrut himoyalari qayta tekshiriladi.
  let lastStatus = session.getState().status;
  const router = createAppRouter(def, { session, queryClient, basepath });
  session.subscribe(() => {
    const status = session.getState().status;
    if (status !== lastStatus) {
      lastStatus = status;
      if (status === 'anonymous') queryClient.clear();
      void router.invalidate();
    }
  });
  // B63: hujjatlarni qurilmada saqlash — alohida chunk, bo'sh vaqtda (asosiy bundle o'smaydi).
  setTimeout(() => {
    void import('./archive/boot').then((m) => {
      m.bootDocArchive(session);
    });
  }, 4000);
  return { def, session, queryClient, i18n: i18nInstance, router };
}

/** B60: ilk ochilishda yuklanish ekrani kamida shuncha ko'rinadi (animatsiya ulgursin). */
const BOOT_SPLASH_MS = 900;

export function BarffApp({ ctx }: { ctx: BarffAppContext }) {
  useEffect(() => {
    preloadPagesWhenIdle();
  }, []);
  // B60: birinchi sahifa (login yoki bosh sahifa) tayyor bo'lgach — splash silliq yo'qoladi.
  useEffect(() => {
    if (ctx.router.state.status === 'idle' && ctx.router.state.resolvedLocation) {
      hideSplash(BOOT_SPLASH_MS);
      return;
    }
    // Faqat bir marta: keyingi o'tishlar (login'dan keyingi splash) o'z vaqtida yopiladi.
    const off = ctx.router.subscribe('onResolved', () => {
      off();
      hideSplash(BOOT_SPLASH_MS);
    });
    return off;
  }, [ctx.router]);
  return (
    <I18nextProvider i18n={ctx.i18n}>
      <UIProvider>
        <UiStringsBridge>
          <QueryClientProvider client={ctx.queryClient}>
            <CoreProvider session={ctx.session} app={APPS[ctx.def.id]}>
              <DefinitionProvider value={ctx.def}>
                <RouterProvider router={ctx.router} />
              </DefinitionProvider>
            </CoreProvider>
          </QueryClientProvider>
        </UiStringsBridge>
      </UIProvider>
    </I18nextProvider>
  );
}

/** packages/ui komponentlarining ichki matnlari — joriy tilda (yopish, tanlang, qayta urinish ...). */
function UiStringsBridge({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  // `lng` — til almashganda qayta hisoblanadi.
  const strings = useMemo<UiStrings>(() => t('ui', { returnObjects: true, lng: lang }), [t, lang]);
  return <UiStringsProvider value={strings}>{children}</UiStringsProvider>;
}
