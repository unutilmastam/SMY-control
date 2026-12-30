import { SettingsPage, type AppDefinition, lazyPage } from '@smy/core';
import type { ComponentType } from 'react';
import {
  ChartNoAxesCombined,
  CreditCard,
  Layers,
  LayoutDashboard,
  Settings,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import { LogoSlot, SidebarBrandSlot, SidebarPremiumSlot } from './brand/slots';
import { FaceIdSettings } from './face/FaceIdSettingsLazy';
import { LayoutExtras } from './effects/LayoutExtras';
import { useProjectContentKey } from './project';
import { ProjectSwitcherSlot } from './projects/slot';

// Marshrut bo'yicha kod bo'lish (docs/15 §C.1). Loyiha bo'yicha sahifalar — loyiha tanlanmaguncha
// "Loyiha qo'shish" oynasi (projects/gate, sahifa bilan bir bo'lakda).
const projectPage = <K extends string, M extends Record<K, ComponentType>>(
  load: () => Promise<M>,
  name: K,
) =>
  lazyPage(
    () =>
      Promise.all([import('./projects/gate'), load()]).then(([g, m]) => ({
        Page: g.withProject(m[name]),
      })),
    'Page',
  );
const HomePage = projectPage(() => import('./home/HomePage'), 'HomePage');
const AppDetailPage = projectPage(() => import('./home/AppDetailPage'), 'AppDetailPage');
const ControlPage = projectPage(() => import('./control/ControlPage'), 'ControlPage');
const PaymentsPage = projectPage(() => import('./payments/PaymentsPage'), 'PaymentsPage');
const SubscriptionPage = projectPage(
  () => import('./subscription/SubscriptionPage'),
  'SubscriptionPage',
);
const ProjectsPage = lazyPage(() => import('./projects/ProjectsPage'), 'ProjectsPage');
const UsagePage = projectPage(() => import('./usage/UsagePage'), 'UsagePage');
const KonkursPage = lazyPage(() => import('./konkurs/entry'), 'KonkursPage');
const ActivityPage = lazyPage(() => import('./activity/ActivityPage'), 'ActivityPage');
// B98: o'z kirish oynasi (Face ID) — BARFF ilovalarinikidan farqli.
const SmyLoginPage = lazyPage(() => import('./login/SmyLoginPage'), 'SmyLoginPage');

/**
 * SMY Control (o'z domenida, faqat VENDOR): bir nechta loyiha (BARFF va boshqalar) boshqaruvi.
 * Har bir bo'lim sarlavhadagi tanlangan loyiha uchun ishlaydi.
 * B108: Premium Corporate dizayn (oq kartalar, qora yon menyu, qizil urg'u, S logo), Face ID qulfi.
 * Bosh sahifa → Obuna → (o'rtada) Boshqaruv → Statistika → Sozlamalar.
 */
export const definition: AppDefinition = {
  id: 'smy',
  icon: <LogoSlot className="size-7" />,
  sidebarBrand: SidebarBrandSlot,
  sidebarNote: SidebarPremiumSlot,
  tagline: 'Barcha loyihalaringiz — bitta boshqaruv markazida.',
  loginPage: SmyLoginPage,
  settingsExtra: FaceIdSettings,
  // B99: Face ID qulfi; S3: ovoz va effektlar.
  layoutExtra: LayoutExtras,
  headerStart: ProjectSwitcherSlot,
  useContentKey: useProjectContentKey,
  // S3: sarlavhada kun/tun almashtirgich.
  themeButton: true,
  tabBar: 'plain',
  tabs: ['home', 'subscription', 'control', 'usage', 'settings'],
  groups: [
    {
      items: [
        {
          key: 'home',
          to: '/',
          label: 'nav.homePage',
          icon: <LayoutDashboard aria-hidden />,
          component: HomePage,
        },
        {
          key: 'subscription',
          to: '/subscription',
          label: 'nav.subscription',
          icon: <CreditCard aria-hidden />,
          component: SubscriptionPage,
        },
        {
          key: 'control',
          to: '/control',
          label: 'nav.control',
          icon: <SlidersHorizontal aria-hidden />,
          component: ControlPage,
        },
        {
          key: 'usage',
          to: '/usage',
          label: 'nav.usage',
          icon: <ChartNoAxesCombined aria-hidden />,
          component: UsagePage,
        },
        {
          key: 'projects',
          to: '/projects',
          label: 'nav.projects',
          icon: <Layers aria-hidden />,
          component: ProjectsPage,
        },
        {
          key: 'payments',
          to: '/payments',
          label: 'nav.subscriptionPayments',
          icon: <Wallet aria-hidden />,
          component: PaymentsPage,
        },
        {
          key: 'settings',
          to: '/settings',
          label: 'nav.settings',
          icon: <Settings aria-hidden />,
          component: SettingsPage,
        },
      ],
    },
  ],
  routes: [
    { path: '/apps/$id', component: AppDetailPage, navKey: 'home' },
    { path: '/activity', component: ActivityPage, navKey: 'settings' },
    { path: '/konkurs', component: KonkursPage, navKey: 'home' },
  ],
};
