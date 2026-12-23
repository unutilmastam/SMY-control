import { APPS, type AppInfo } from '@smy/shared';
import type { QueryClient } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Outlet,
  redirect,
  type AnyRoute,
} from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import type { AuthSession } from '../auth/session';
import { AppLayout } from './AppLayout';
import { allNavItems, type AppDefinition, type AppNavItem } from './definition';
import { redirectIfAuthenticated, requireAppUser } from './guards';
import { lazy, Suspense, type ComponentType } from 'react';
import {
  ChangePasswordPage,
  ChatPage,
  ForgotPasswordPage,
  InstallPage,
  LoginPage,
  NotificationsPage,
  ResetPasswordPage,
  SettingsPage,
} from './lazyCorePages';
import { lazyPage, PageFallback } from './lazyPage';

const ComingSoonPage = lazy(() =>
  import('../pages/ComingSoonPage').then((m) => ({ default: m.ComingSoonPage })),
);
const NotFoundPage = lazyPage(() => import('../pages/NotFoundPage'), 'NotFoundPage');

export interface RouterContext {
  session: AuthSession;
  queryClient: QueryClient;
  app: AppInfo;
}

const loginSearch = z.object({ redirect: z.string().max(500).optional().catch(undefined) });
const resetSearch = z.object({ token: z.string().max(100).optional().catch(undefined) });

/** B98: ilovaning o'z kirish sahifasi (SMY) — umumiy LoginPage chunki yuklanmaydi. */
function CustomLogin({ page: Page }: { page?: ComponentType }) {
  return Page ? <Page /> : null;
}

function NavPage({ item }: { item: AppNavItem }) {
  const { t } = useTranslation();
  const Page = item.component;
  if (Page) return <Page />;
  return (
    <Suspense fallback={<PageFallback />}>
      <ComingSoonPage title={t(item.label)} greet={item.to === '/'} />
    </Suspense>
  );
}

/**
 * Har bir ilova uchun bir xil marshrut skeleti (docs/06 "Umumiy"):
 *   /login, /change-password — ochiq maket (AuthLayout)
 *   /_app → menyu bandlari + /settings — himoyalangan (AppShell)
 */
export function buildRouteTree(def: AppDefinition) {
  const rootRoute = createRootRouteWithContext<RouterContext>()({
    component: Outlet,
    notFoundComponent: NotFoundPage,
  });

  const loginRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/login',
    validateSearch: loginSearch,
    beforeLoad: ({ context, search }) =>
      redirectIfAuthenticated(context.session, context.app, search.redirect),
    component: def.loginPage ? () => <CustomLogin page={def.loginPage} /> : LoginPage,
  });

  // B60: eski havolalar uchun — "boshqa ilova" oynasi olib tashlandi, kirish oynasiga.
  const wrongAppRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/wrong-app',
    beforeLoad: () => {
      throw redirect({ to: '/login' });
    },
  });

  // B61: parolni pochta orqali tiklash (ochiq sahifalar).
  const forgotPasswordRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/forgot-password',
    beforeLoad: ({ context }) => redirectIfAuthenticated(context.session, context.app, undefined),
    component: ForgotPasswordPage,
  });
  const resetPasswordRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/reset-password',
    validateSearch: resetSearch,
    component: ResetPasswordPage,
  });

  const changePasswordRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/change-password',
    beforeLoad: async ({ context }) => {
      await context.session.bootstrap();
      const user = context.session.user;
      if (!user) throw redirect({ to: '/login' });
      if (!user.mustChangePassword) throw redirect({ to: '/' });
    },
    component: ChangePasswordPage,
  });

  // Ochiq sahifa: o'rnatish yo'riqnomasi (docs/08 §5) — login'dan oldin ham kerak.
  const installRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/install',
    component: InstallPage,
  });

  const appRoute = createRoute({
    getParentRoute: () => rootRoute,
    id: '_app',
    beforeLoad: ({ context, location }) => requireAppUser(context.session, context.app, location),
    component: AppLayout,
  });

  const settingsRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/settings',
    component: SettingsPage,
  });

  const notificationsRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/notifications',
    component: NotificationsPage,
  });

  // B54: ichki chat — suhbatlar va yozishma (VENDOR uchun server rad etadi).
  const chatRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/chat',
    component: ChatPage,
  });
  const chatThreadRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/chat/$thread',
    component: ChatPage,
  });

  const navRoutes: AnyRoute[] = allNavItems(def)
    .filter((it) => it.to !== '/settings')
    .map((item) =>
      createRoute({
        getParentRoute: () => appRoute,
        path: item.to,
        beforeLoad: ({ context }: { context: RouterContext }) => {
          // Menyuda ko'rinmaydigan rol to'g'ridan-to'g'ri yo'lni ochsa — bosh sahifaga.
          const role = context.session.user?.role;
          if (item.roles && role && !item.roles.includes(role)) throw redirect({ to: '/' });
        },
        component: () => <NavPage item={item} />,
      }),
    );

  const extraRoutes: AnyRoute[] = (def.routes ?? []).map((extra) => {
    const Page = extra.component;
    return createRoute({
      getParentRoute: () => appRoute,
      path: extra.path,
      beforeLoad: ({ context }: { context: RouterContext }) => {
        const role = context.session.user?.role;
        if (extra.roles && role && !extra.roles.includes(role)) throw redirect({ to: '/' });
      },
      component: () => <Page />,
    });
  });

  return rootRoute.addChildren([
    loginRoute,
    wrongAppRoute,
    changePasswordRoute,
    forgotPasswordRoute,
    resetPasswordRoute,
    installRoute,
    appRoute.addChildren([
      settingsRoute,
      notificationsRoute,
      chatRoute,
      chatThreadRoute,
      ...navRoutes,
      ...extraRoutes,
    ]),
  ]);
}

export function createAppRouter(
  def: AppDefinition,
  ctx: { session: AuthSession; queryClient: QueryClient; basepath: string },
) {
  return createRouter({
    routeTree: buildRouteTree(def),
    basepath: ctx.basepath,
    context: { session: ctx.session, queryClient: ctx.queryClient, app: APPS[def.id] },
    defaultPreload: 'intent',
    scrollRestoration: true,
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;
