import type { AuthSession } from '@smy/core';
import {
  appAboutSchema,
  designPolicySchema,
  type DesignPolicy,
  subscriptionPaymentListSchema,
  vendorHealthSchema,
  vendorSubscriptionSchema,
  resetKeyCreatedSchema,
  vendorRegionSchema,
  vendorSetupControlsSchema,
  vendorUsageSchema,
  projectConnectSchema,
  projectListSchema,
  projectSummarySchema,
  type CreateProjectInput,
  type UpdateProjectInput,
  type ExtendSubscriptionInput,
  type RegionSettings,
  type SetupControls,
  type UpdateSubscriptionInput,
  type UpdateAppAbout,
} from '@smy/shared';
import { vendorSystemSchema } from '@smy/shared/vendor-system';
import { queryOptions } from '@tanstack/react-query';
import { currentProject, projectPath } from './project';

/** SMY Control so'rovlari (docs/09 §6). O'zgarishdan keyin `['vendor']` yangilanadi. */
export const VENDOR_KEY = ['vendor'] as const;

export const vendorSubscriptionQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: [...VENDOR_KEY, currentProject(), 'subscription'],
    queryFn: ({ signal }) =>
      session.request(projectPath('/vendor/subscription'), vendorSubscriptionSchema, { signal }),
  });

export const vendorPaymentsQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: [...VENDOR_KEY, currentProject(), 'payments'],
    queryFn: ({ signal }) =>
      session.request(projectPath('/vendor/payments'), subscriptionPaymentListSchema, { signal }),
  });

export const vendorUsageQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: [...VENDOR_KEY, currentProject(), 'usage'],
    queryFn: ({ signal }) =>
      session.request(projectPath('/vendor/usage'), vendorUsageSchema, { signal }),
  });

export const vendorHealthQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: [...VENDOR_KEY, currentProject(), 'health'],
    queryFn: ({ signal }) =>
      session.request(projectPath('/vendor/health'), vendorHealthSchema, { signal }),
    refetchInterval: 60_000,
  });

/** B99: hosting resurslari (disk, RAM, protsessor) — 30 s da yangilanadi. */
export const vendorSystemQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: [...VENDOR_KEY, currentProject(), 'system'],
    queryFn: ({ signal }) =>
      session.request(projectPath('/vendor/system'), vendorSystemSchema, { signal }),
    refetchInterval: 30_000,
  });

/** B99: javob vaqti tarixi (telefon → server), sessiya davomida xotirada. */
const PINGS: number[] = [];
export const pingHistory = (): readonly number[] => PINGS;

/** Tizim pulsi: salomatlik + so'rov qancha vaqt olgani (haqiqiy o'lchov), 15 s da. */
export const vendorPulseQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: [...VENDOR_KEY, currentProject(), 'pulse'],
    queryFn: async ({ signal }) => {
      const t0 = performance.now();
      const health = await session.request(projectPath('/vendor/health'), vendorHealthSchema, {
        signal,
      });
      const pingMs = Math.max(1, Math.round(performance.now() - t0));
      PINGS.push(pingMs);
      if (PINGS.length > 24) PINGS.shift();
      return { health, pingMs, at: Date.now() };
    },
    refetchInterval: 15_000,
  });

export function extendSubscription(session: AuthSession, body: ExtendSubscriptionInput) {
  return session.request(projectPath('/vendor/subscription/extend'), vendorSubscriptionSchema, {
    method: 'POST',
    body,
  });
}

export function updateSubscription(session: AuthSession, body: UpdateSubscriptionInput) {
  return session.request(projectPath('/vendor/subscription'), vendorSubscriptionSchema, {
    method: 'PATCH',
    body,
  });
}

export function lockSubscription(session: AuthSession, reason: string) {
  return session.request(projectPath('/vendor/subscription/lock'), vendorSubscriptionSchema, {
    method: 'POST',
    body: { reason },
  });
}

export function unlockSubscription(session: AuthSession, reason: string) {
  return session.request(projectPath('/vendor/subscription/unlock'), vendorSubscriptionSchema, {
    method: 'POST',
    body: { reason },
  });
}

/** B50: "Ilova haqida" matni (faqat VENDOR). */
export function saveAppAbout(
  session: AuthSession,
  body: { title: UpdateAppAbout['title']; text: UpdateAppAbout['text']; telegram: string | null },
) {
  return session.request(projectPath('/vendor/about'), appAboutSchema, { method: 'PUT', body });
}

/** S6: loyiha ilovalarida yoqilgan dizaynlar (Klassik / Yumshoq). */
export function saveDesigns(session: AuthSession, body: DesignPolicy) {
  return session.request(projectPath('/vendor/designs'), designPolicySchema, {
    method: 'PUT',
    body,
  });
}

/** B64: admin ilovasidagi "Obuna" tugmasini yashirish/ko'rsatish (obuna o'zgarmaydi). */
export function setSubscriptionNav(session: AuthSession, hidden: boolean) {
  return session.request(projectPath('/vendor/subscription/nav'), vendorSubscriptionSchema, {
    method: 'PUT',
    body: { hidden },
  });
}

/** B95: davlat/domen/xarita cheklovi (SMY Control'ning o'ziga ta'sir qilmaydi). */
export const vendorRegionQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: [...VENDOR_KEY, currentProject(), 'region'],
    queryFn: ({ signal }) =>
      session.request(projectPath('/vendor/region'), vendorRegionSchema, { signal }),
  });

export function saveVendorRegion(session: AuthSession, body: RegionSettings) {
  return session.request(projectPath('/vendor/region'), vendorRegionSchema, {
    method: 'PUT',
    body,
  });
}

/** B97: admin ilovasidagi tozalash menyulari va "noldan boshlash" USB kaliti. */
export const vendorSetupControlsQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: [...VENDOR_KEY, currentProject(), 'setup-controls'],
    queryFn: ({ signal }) =>
      session.request(projectPath('/vendor/setup-controls'), vendorSetupControlsSchema, { signal }),
  });

export function saveSetupControls(session: AuthSession, body: SetupControls) {
  return session.request(projectPath('/vendor/setup-controls'), vendorSetupControlsSchema, {
    method: 'PUT',
    body,
  });
}

export function createResetKey(session: AuthSession) {
  return session.request(projectPath('/vendor/setup-controls/key'), resetKeyCreatedSchema, {
    method: 'POST',
  });
}

/** Tanlangan loyihaning "Ilova haqida" matni (loyihaga sync orqali yetadi). */
export const vendorDesignsQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: [...VENDOR_KEY, currentProject(), 'designs'],
    queryFn: ({ signal }) =>
      session.request(projectPath('/vendor/designs'), designPolicySchema, { signal }),
  });

export const vendorAboutQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: [...VENDOR_KEY, currentProject(), 'about'],
    queryFn: ({ signal }) =>
      session.request(projectPath('/vendor/about'), appAboutSchema, { signal }),
  });

// ── Loyihalar ─────────────────────────────────────────────────────────────

export const PROJECTS_KEY = ['projects'] as const;

export const projectsQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: PROJECTS_KEY,
    queryFn: ({ signal }) => session.request('/vendor/projects', projectListSchema, { signal }),
    refetchInterval: 60_000,
  });

export function createProject(session: AuthSession, body: CreateProjectInput) {
  return session.request('/vendor/projects', projectConnectSchema, { method: 'POST', body });
}

export function updateProject(session: AuthSession, slug: string, body: UpdateProjectInput) {
  return session.request(`/vendor/p/${encodeURIComponent(slug)}`, projectSummarySchema, {
    method: 'PATCH',
    body,
  });
}

export const projectConnectQuery = (session: AuthSession, slug: string) =>
  queryOptions({
    queryKey: [...PROJECTS_KEY, slug, 'connect'],
    queryFn: ({ signal }) =>
      session.request(`/vendor/p/${encodeURIComponent(slug)}/connect`, projectConnectSchema, {
        signal,
      }),
  });

export function rotateConnectKey(session: AuthSession, slug: string) {
  return session.request(
    `/vendor/p/${encodeURIComponent(slug)}/connect/key`,
    projectConnectSchema,
    {
      method: 'POST',
    },
  );
}
