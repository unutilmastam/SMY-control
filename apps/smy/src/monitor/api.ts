import type { AuthSession } from '@smy/core';
import { mailSettingsSchema, type MailSettingsUpdate } from '@smy/shared';
import {
  activityListSchema,
  monitorSchema,
  pushTestResultSchema,
  sessionListSchema,
} from '@smy/shared/control';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

/** S3: monitoring, faoliyat jurnali, sessiyalar, pochta — alohida bo'lak (lazy sahifalar). */
export const MONITOR_KEY = ['monitor'] as const;
export const ACTIVITY_KEY = ['activity'] as const;
export const SESSIONS_KEY = ['auth', 'sessions'] as const;
export const MAIL_KEY = ['mail'] as const;

export const monitorQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: MONITOR_KEY,
    queryFn: ({ signal }) => session.request('/monitor', monitorSchema, { signal }),
    refetchInterval: 60_000,
  });

export const runMonitor = (session: AuthSession) =>
  session.request('/monitor/run', null, { method: 'POST' });

const PAGE = 40;
export const activityQuery = (session: AuthSession) =>
  infiniteQueryOptions({
    queryKey: ACTIVITY_KEY,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      session.request(
        `/activity?limit=${String(PAGE)}${pageParam ? `&before=${String(pageParam)}` : ''}`,
        activityListSchema,
        { signal },
      ),
    getNextPageParam: (last) =>
      last.items.length < PAGE ? undefined : last.items[last.items.length - 1]?.id,
  });

export const sessionsQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: SESSIONS_KEY,
    queryFn: ({ signal }) => session.request('/auth/sessions', sessionListSchema, { signal }),
  });

export const revokeAllSessions = (session: AuthSession) =>
  session.request('/auth/sessions/revoke-all', null, { method: 'POST' });

export const sendTestPush = (session: AuthSession) =>
  session.request('/push/test', pushTestResultSchema, { method: 'POST' });

export const mailQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: MAIL_KEY,
    queryFn: ({ signal }) => session.request('/mail', mailSettingsSchema, { signal }),
  });

export const saveMail = (session: AuthSession, body: MailSettingsUpdate) =>
  session.request('/mail', mailSettingsSchema, { method: 'PUT', body });

export const clearMail = (session: AuthSession) =>
  session.request('/mail', mailSettingsSchema, { method: 'DELETE' });

export const testMail = (session: AuthSession, to: string) =>
  session.request('/mail/test', null, { method: 'POST', body: { to } });
