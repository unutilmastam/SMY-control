import type { AuthSession } from '@smy/core';
import {
  assistantReplySchema,
  assistantSettingsSchema,
  assistantSpeechSchema,
  type AssistantSpeak,
  type AssistantSettingsUpdate,
  type AssistantTest,
} from '@smy/shared/assistant';
import { queryOptions } from '@tanstack/react-query';

/** S13: SMY Control → Sozlamalar → Ovozli yordamchi (Gemini). */
export const ASSISTANT_KEY = ['assistant'] as const;

export const assistantQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: ASSISTANT_KEY,
    queryFn: ({ signal }) => session.request('/assistant', assistantSettingsSchema, { signal }),
  });

export const saveAssistant = (session: AuthSession, body: AssistantSettingsUpdate) =>
  session.request('/assistant', assistantSettingsSchema, { method: 'PUT', body });

export const clearAssistant = (session: AuthSession) =>
  session.request('/assistant', assistantSettingsSchema, { method: 'DELETE' });

export const testAssistant = (session: AuthSession, body: AssistantTest) =>
  session.request('/assistant/test', assistantReplySchema, { method: 'POST', body });

export const speakAssistant = (session: AuthSession, body: AssistantSpeak) =>
  session.request('/assistant/speak', assistantSpeechSchema, { method: 'POST', body });
