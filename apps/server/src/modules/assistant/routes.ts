import {
  ASSISTANT_MAX_BODY_BYTES,
  assistantReplySchema,
  assistantSpeakSchema,
  assistantSpeechSchema,
  assistantSettingsSchema,
  assistantSettingsUpdateSchema,
  assistantTestSchema,
} from '@smy/shared/assistant';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { AppError } from '../../lib/errors';
import { requireRole } from '../../plugins/auth';
import { DEMO_ABOUT, DEMO_CONTEXT, DEMO_TOOLS } from './demo';
import type { AssistantService } from './service';

export interface AssistantRoutesOptions {
  assistant: AssistantService | null;
}

/** S13: SMY Control → Sozlamalar → Ovozli yordamchi. Faqat egasi (VENDOR). */
export const assistantRoutes: FastifyPluginCallbackZod<AssistantRoutesOptions> = (
  app,
  opts,
  done,
) => {
  const admin = requireRole('VENDOR');
  const svc = () => {
    if (!opts.assistant) throw AppError.serviceUnavailable('Baza ulanmagan');
    return opts.assistant;
  };

  app.get(
    '/assistant',
    {
      preHandler: admin,
      schema: {
        tags: ['assistant'],
        summary: 'Ovozli yordamchi holati — kalitsiz',
        response: { 200: assistantSettingsSchema },
      },
    },
    () => svc().status(),
  );

  app.put(
    '/assistant',
    {
      preHandler: admin,
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        tags: ['assistant'],
        summary: 'Gemini kaliti va chegarani saqlash; kalit shifrlanadi',
        body: assistantSettingsUpdateSchema,
        response: { 200: assistantSettingsSchema },
      },
    },
    (req) => svc().save(req.body),
  );

  app.delete(
    '/assistant',
    {
      preHandler: admin,
      schema: {
        tags: ['assistant'],
        summary: 'Gemini kalitini o‘chirish',
        response: { 200: assistantSettingsSchema },
      },
    },
    () => svc().clear(),
  );

  app.post(
    '/assistant/test',
    {
      preHandler: admin,
      bodyLimit: ASSISTANT_MAX_BODY_BYTES,
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
      schema: {
        tags: ['assistant'],
        summary: 'Sinab ko‘rish — namuna funksiyalar bilan (hech narsa bajarilmaydi)',
        body: assistantTestSchema,
        response: { 200: assistantReplySchema },
      },
    },
    (req) =>
      svc().ask('smy-sinov', {
        ...req.body,
        steps: [],
        tools: DEMO_TOOLS,
        about: DEMO_ABOUT,
        context: DEMO_CONTEXT,
      }),
  );

  app.post(
    '/assistant/speak',
    {
      preHandler: admin,
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: {
        tags: ['assistant'],
        summary: 'Javobni ovozga aylantirish (sinov uchun)',
        body: assistantSpeakSchema,
        response: { 200: assistantSpeechSchema },
      },
    },
    (req) => svc().speak(req.body.text, req.body.lang),
  );

  done();
};
