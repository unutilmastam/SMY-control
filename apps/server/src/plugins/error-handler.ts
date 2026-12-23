import { ErrorCode, TransitionError, type ApiError } from '@smy/shared';
import type { FastifyError, FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import {
  hasZodFastifySchemaValidationErrors,
  isResponseSerializationError,
} from 'fastify-type-provider-zod';
import { recordServerError } from '../lib/error-stats';
import { AppError } from '../lib/errors';

function body(code: string, message: string, requestId: string, details?: unknown): ApiError {
  return { error: { code, message, ...(details === undefined ? {} : { details }), requestId } };
}

/** Yagona xato formati (docs/04): `{ error: { code, message, details, requestId } }`. */
export const errorHandlerPlugin = fp(
  (app: FastifyInstance, opts: { exposeInternal: boolean }, done) => {
    app.setNotFoundHandler((req, reply) => {
      void reply
        .status(404)
        .send(body(ErrorCode.NOT_FOUND, `Yo'l topilmadi: ${req.method} ${req.url}`, req.id));
    });

    app.setErrorHandler((err: FastifyError | AppError | TransitionError, req, reply) => {
      if (err instanceof AppError) {
        return reply.status(err.statusCode).send(body(err.code, err.message, req.id, err.details));
      }
      if (err instanceof TransitionError) {
        const status = err.code === 'FORBIDDEN_TRANSITION' ? 403 : 409;
        return reply
          .status(status)
          .send(
            body(err.code, err.message, req.id, { from: err.from, to: err.to, role: err.role }),
          );
      }
      if (hasZodFastifySchemaValidationErrors(err)) {
        return reply.status(400).send(
          body(ErrorCode.VALIDATION_ERROR, "So'rov ma'lumotlari noto'g'ri", req.id, {
            context: err.validationContext,
            issues: err.validation.map((v) => ({
              path: v.instancePath,
              message: v.message,
            })),
          }),
        );
      }
      if (isResponseSerializationError(err)) {
        recordServerError();
        req.log.error({ err }, 'javob sxemaga mos emas');
        return reply.status(500).send(body(ErrorCode.INTERNAL, 'Ichki xatolik', req.id));
      }

      const status = typeof err.statusCode === 'number' ? err.statusCode : 500;
      if (status === 429) {
        return reply
          .status(429)
          .send(
            body(
              ErrorCode.RATE_LIMITED,
              "Juda ko'p so'rov. Birozdan keyin urinib ko'ring.",
              req.id,
            ),
          );
      }
      if (status === 413) {
        return reply.status(413).send(body(ErrorCode.PAYLOAD_TOO_LARGE, 'Hajm juda katta', req.id));
      }
      if (status >= 400 && status < 500) {
        return reply
          .status(status)
          .send(body(ErrorCode.VALIDATION_ERROR, err.message || "Noto'g'ri so'rov", req.id));
      }

      recordServerError();
      req.log.error({ err }, 'kutilmagan xato');
      return reply
        .status(500)
        .send(
          body(
            ErrorCode.INTERNAL,
            opts.exposeInternal ? err.message : 'Ichki xatolik. Keyinroq urinib ko‘ring.',
            req.id,
          ),
        );
    });
    done();
  },
  { name: 'error-handler' },
);
