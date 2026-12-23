import { SettingsPage, type AppDefinition, lazyPage } from '@smy/core';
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
import { LockGate } from './face/LockGate';
import { useProjectContentKey } from './project';
import { ProjectSwitcherSlot } from './projects/slot';

// Marshrut bo'yicha kod bo'lish (docs/15 §C.1).
const HomePage = lazyPage(() => import('./home/HomePage'), 'HomePage');
const AppDetailPage = lazyPage(() => import('./home/AppDetailPage'), 'AppDetailPage');
const ControlPage = lazyPage(() => import('./control/ControlPage'), 'ControlPage');
const PaymentsPage = lazyPage(() => import('./payments/PaymentsPage'), 'PaymentsPage');
const SubscriptionPage = lazyPage(
  () => import('./subscription/SubscriptionPage'),
  'SubscriptionPage',
);
const ProjectsPage = lazyPage(() => import('./projects/ProjectsPage'), 'ProjectsPage');
const UsagePage = lazyPage(() => import('./usage/UsagePage'), 'UsagePage');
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
  tagline: 'SMY TECHNOLOGY — Smart Management System.',
  loginPage: SmyLoginPage,
  settingsExtra: FaceIdSettings,
  // B99: Face ID qulfi — ilova ochilganda (va uzoq fonda turib qaytganda) avtomatik.
  layoutExtra: LockGate,
  headerStart: ProjectSwitcherSlot,
  useContentKey: useProjectContentKey,
  themeButton: false,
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
  routes: [{ path: '/apps/$id', component: AppDetailPage, navKey: 'home' }],
};
