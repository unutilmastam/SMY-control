import { ErrorCode } from '@smy/shared';

/** Yagona API xatosi — error handler `{ error: { code, message, details } }` ga aylantiradi. */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }

  static badRequest(message: string, details?: unknown) {
    return new AppError(400, ErrorCode.VALIDATION_ERROR, message, details);
  }
  static unauthorized(message = 'Avtorizatsiya talab qilinadi') {
    return new AppError(401, ErrorCode.UNAUTHORIZED, message);
  }
  static forbidden(message = 'Ruxsat yo‘q') {
    return new AppError(403, ErrorCode.FORBIDDEN, message);
  }
  static notFound(message = 'Topilmadi') {
    return new AppError(404, ErrorCode.NOT_FOUND, message);
  }
  static conflict(message: string, details?: unknown) {
    return new AppError(409, ErrorCode.CONFLICT, message, details);
  }
  static serviceUnavailable(message = 'Xizmat vaqtincha ishlamayapti') {
    return new AppError(503, ErrorCode.SERVICE_UNAVAILABLE, message);
  }
}
