import type { AuthSession } from '@smy/core';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

/** K2: Konkurs oynasi — SMY serveri orqali (imzolangan proksi). */
export const KONKURS_KEY = ['konkurs'] as const;
const api = (p: string) => `/konkurs/api${p}`;

export const connectionSchema = z.object({ configured: z.boolean(), url: z.string().nullable() });

const counts = z.object({
  users: z.number(),
  registered: z.number(),
  blocked: z.number(),
  active: z.number(),
  suspicious: z.number(),
  cancelled: z.number(),
  last24h: z.number(),
  queued: z.number(),
  failed: z.number(),
  rejected24h: z.number(),
});
export const statusSchema = z.object({
  serverTime: z.string(),
  version: z.string(),
  contest: z.enum(['open', 'before', 'after', 'paused']),
  title: z.string(),
  bot: z.object({ connected: z.boolean(), username: z.string().nullable() }),
  storageChannels: z.number(),
  counts,
  days: z.array(z.object({ date: z.string(), count: z.number() })),
});
export type KonkursStatus = z.infer<typeof statusSchema>;

export const participantSchema = z.object({
  id: z.number(),
  code: z.string(),
  seq: z.number(),
  status: z.enum(['active', 'suspicious', 'cancelled']),
  screenScore: z.number().nullable(),
  note: z.string().nullable(),
  createdAt: z.string(),
  tgId: z.number(),
  username: z.string().nullable(),
  name: z.string(),
  phone: z.string(),
  botBlocked: z.boolean(),
  photoId: z.number().nullable(),
  photoStatus: z.string().nullable(),
  /** K9: AI qarori (eski server — yo'q) */
  ai: z
    .object({ verdict: z.string(), confidence: z.number().nullable(), reason: z.string() })
    .nullable()
    .optional(),
});
export type Participant = z.infer<typeof participantSchema>;
const listSchema = z.object({
  total: z.number(),
  page: z.number(),
  size: z.number(),
  items: z.array(participantSchema),
});

export const settingsSchema = z.object({
  contestTitle: z.string(),
  contestStart: z.string().nullable(),
  contestEnd: z.string().nullable(),
  welcomeText: z.string(),
  rulesText: z.string(),
  helpText: z.string(),
  successText: z.string(),
  closedText: z.string(),
  bannerFileId: z.string().nullable(),
  storageChannels: z.array(z.string()),
  adminChatId: z.string().nullable(),
  screenMode: z.enum(['reject', 'flag', 'off']),
  screenRejectAt: z.number(),
  screenFlagAt: z.number(),
  paused: z.boolean(),
  pausedText: z.string(),
  // K9 — eski serverda yo'q bo'lsa standart qiymatlar
  aiMode: z.enum(['reject', 'flag', 'off']).default('reject'),
  aiModel: z.string().default('gemini-2.5-flash'),
  aiMinConfidence: z.number().default(0.6),
  aiHint: z.string().default(''),
  notBarffText: z.string().default(''),
  // K15 — obuna shartlari
  subTelegram: z.string().nullable().default(null),
  subInstagram: z.string().nullable().default(null),
  subYoutube: z.string().nullable().default(null),
  subText: z.string().default(''),
});
export type KonkursSettings = z.infer<typeof settingsSchema>;
const settingsResSchema = z.object({
  settings: settingsSchema,
  bot: z.object({ connected: z.boolean(), username: z.string().nullable() }).optional(),
  webhookUrl: z.string().optional(),
  ai: z.object({ configured: z.boolean() }).optional(),
});

/** K14: konkurs sovg'alari (rasm bilan, botda ko'rinadi). */
export const prizeSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  sort: z.number(),
  updatedAt: z.string(),
});
export type Prize = z.infer<typeof prizeSchema>;
const broadcastSchema = z.object({
  id: z.number(),
  actor: z.string().nullable(),
  audience: z.string(),
  text: z.string(),
  status: z.string(),
  total: z.number(),
  sent: z.number(),
  failed: z.number(),
  createdAt: z.string(),
  finishedAt: z.string().nullable(),
});
export type Broadcast = z.infer<typeof broadcastSchema>;
const logSchema = z.object({
  id: z.number(),
  actor: z.string().nullable(),
  action: z.string(),
  target: z.string().nullable(),
  details: z.string().nullable(),
  createdAt: z.string(),
});
const rejSchema = z.object({
  id: z.number(),
  reason: z.string(),
  score: z.number().nullable(),
  createdAt: z.string(),
  name: z.string().nullable(),
  username: z.string().nullable(),
  phone: z.string().nullable(),
});
const okSchema = z.looseObject({ ok: z.boolean() });

export const connectionQuery = (s: AuthSession) =>
  queryOptions({
    queryKey: [...KONKURS_KEY, 'connection'],
    queryFn: ({ signal }) => s.request('/konkurs/connection', connectionSchema, { signal }),
  });
export const statusQuery = (s: AuthSession) =>
  queryOptions({
    queryKey: [...KONKURS_KEY, 'status'],
    queryFn: ({ signal }) => s.request(api('/status'), statusSchema, { signal }),
    refetchInterval: 30_000,
  });
export const participantsQuery = (s: AuthSession, q: string, status: string, page: number) =>
  queryOptions({
    queryKey: [...KONKURS_KEY, 'participants', q, status, page],
    queryFn: ({ signal }) =>
      s.request(
        api(
          `/participants?${new URLSearchParams({ q, status, page: String(page), size: '30' }).toString()}`,
        ),
        listSchema,
        { signal },
      ),
  });
export const settingsQuery = (s: AuthSession) =>
  queryOptions({
    queryKey: [...KONKURS_KEY, 'settings'],
    queryFn: ({ signal }) => s.request(api('/settings'), settingsResSchema, { signal }),
  });
export const prizesQuery = (s: AuthSession) =>
  queryOptions({
    queryKey: [...KONKURS_KEY, 'prizes'],
    queryFn: ({ signal }) =>
      s.request(api('/prizes'), z.object({ items: z.array(prizeSchema), max: z.number() }), {
        signal,
      }),
  });
export const broadcastsQuery = (s: AuthSession) =>
  queryOptions({
    queryKey: [...KONKURS_KEY, 'broadcasts'],
    queryFn: ({ signal }) =>
      s.request(api('/broadcasts'), z.object({ items: z.array(broadcastSchema) }), { signal }),
    refetchInterval: 10_000,
  });
export const logsQuery = (s: AuthSession) =>
  queryOptions({
    queryKey: [...KONKURS_KEY, 'logs'],
    queryFn: ({ signal }) =>
      s.request(api('/logs'), z.object({ items: z.array(logSchema) }), { signal }),
  });
export const rejectionsQuery = (s: AuthSession) =>
  queryOptions({
    queryKey: [...KONKURS_KEY, 'rejections'],
    queryFn: ({ signal }) =>
      s.request(api('/rejections'), z.object({ items: z.array(rejSchema) }), { signal }),
  });

export const saveConnection = (s: AuthSession, url: string, key: string | null) =>
  s.request('/konkurs/connection', connectionSchema, { method: 'PUT', body: { url, key } });
export const newKey = (s: AuthSession) =>
  s.request('/konkurs/new-key', z.object({ key: z.string() }), { method: 'POST' });
export const saveSettings = (s: AuthSession, patch: Partial<KonkursSettings>) =>
  s.request(api('/settings'), settingsResSchema, { method: 'PUT', body: patch });
export const connectBot = (s: AuthSession, token: string) =>
  s.request(api('/bot'), z.object({ ok: z.boolean(), username: z.string().nullable() }), {
    method: 'POST',
    body: { token },
  });
export const disconnectBot = (s: AuthSession) =>
  s.request(api('/bot'), okSchema, { method: 'DELETE' });
export const testChannel = (s: AuthSession, chatId: string) =>
  s.request(
    api('/bot/test-channel'),
    z.object({ ok: z.boolean(), id: z.string(), title: z.string() }),
    { method: 'POST', body: { chatId } },
  );
export const setStatus = (
  s: AuthSession,
  id: number,
  status: Participant['status'],
  note: string,
  notify: boolean,
) =>
  s.request(api(`/participants/${id}/status`), okSchema, {
    method: 'POST',
    body: { status, note, notify },
  });
export const deleteParticipant = (s: AuthSession, id: number, notify: boolean) =>
  s.request(api(`/participants/${id}${notify ? '?notify=1' : ''}`), okSchema, { method: 'DELETE' });
export const saveAiKey = (s: AuthSession, key: string | null) =>
  s.request(api('/ai'), z.object({ ok: z.boolean(), configured: z.boolean() }), {
    method: 'PUT',
    body: { key },
  });
export const aiVerdictSchema = z.object({
  verdict: z.enum(['barff', 'other', 'none']),
  confidence: z.number(),
  reason: z.string(),
  model: z.string(),
  ms: z.number(),
  screen: z.boolean().optional(),
  poor: z.boolean().optional(),
});
export const testAi = (s: AuthSession, imageBase64: string) =>
  s.request(api('/ai/test'), aiVerdictSchema, { method: 'POST', body: { imageBase64 } });
export const retryPhoto = (s: AuthSession, id: number) =>
  s.request(api(`/photos/${id}/retry`), okSchema, { method: 'POST', body: {} });
export const prizeImageUrl = (p: Prize) =>
  api(`/prizes/${p.id}/image?v=${encodeURIComponent(p.updatedAt)}`);
export const savePrize = (
  s: AuthSession,
  id: number | null,
  body: { title: string; description: string | null; imageBase64?: string },
) =>
  s.request(api(id ? `/prizes/${id}` : '/prizes'), z.looseObject({}), {
    method: id ? 'PUT' : 'POST',
    body,
  });
export const deletePrize = (s: AuthSession, id: number) =>
  s.request(api(`/prizes/${id}`), okSchema, { method: 'DELETE' });
export const startBroadcast = (s: AuthSession, audience: string, text: string) =>
  s.request(api('/broadcasts'), z.object({ id: z.number(), total: z.number() }), {
    method: 'POST',
    body: { audience, text },
  });
export const stopBroadcast = (s: AuthSession, id: number) =>
  s.request(api(`/broadcasts/${id}/stop`), okSchema, { method: 'POST', body: {} });
export const photoUrl = (id: number) => api(`/photos/${id}`);
export const exportCsv = (s: AuthSession) => s.download(api('/export.csv'));

// --- zavod paneli hisoblari (konkurs serverida, SMY boshqaradi) ---
export const permsSchema = z.object({
  moderate: z.boolean(),
  export: z.boolean(),
  broadcast: z.boolean(),
});
export type PanelPerms = z.infer<typeof permsSchema>;
export const panelUserSchema = z.object({
  id: z.number(),
  login: z.string(),
  name: z.string(),
  perms: permsSchema,
  disabled: z.boolean(),
  locked: z.boolean(),
  lastLoginAt: z.string().nullable(),
  lastLoginIp: z.string().nullable(),
  sessions: z.number(),
  createdAt: z.string(),
});
export type PanelUser = z.infer<typeof panelUserSchema>;
export const panelUsersQuery = (s: AuthSession) =>
  queryOptions({
    queryKey: [...KONKURS_KEY, 'panel-users'],
    queryFn: ({ signal }) =>
      s.request(
        api('/panel-users'),
        z.object({ panelUrl: z.string(), items: z.array(panelUserSchema) }),
        { signal },
      ),
  });
export const createPanelUser = (
  s: AuthSession,
  body: { login: string; name: string; password: string; perms: PanelPerms },
) => s.request(api('/panel-users'), z.object({ id: z.number() }), { method: 'POST', body });
export const updatePanelUser = (
  s: AuthSession,
  id: number,
  body: { name?: string; password?: string; perms?: Partial<PanelPerms>; disabled?: boolean },
) => s.request(api(`/panel-users/${id}`), okSchema, { method: 'PUT', body });
export const logoutPanelUser = (s: AuthSession, id: number) =>
  s.request(api(`/panel-users/${id}/logout`), okSchema, { method: 'POST', body: {} });
export const deletePanelUser = (s: AuthSession, id: number) =>
  s.request(api(`/panel-users/${id}`), okSchema, { method: 'DELETE' });
