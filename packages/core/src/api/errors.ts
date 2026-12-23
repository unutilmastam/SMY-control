import { apiErrorSchema, ErrorCode } from '@smy/shared';

/** API xatosi (docs/04 yagona formati) — `code` bo'yicha ishlanadi. */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }

  /** Tarmoq uzilgan / server javob bermadi. */
  get isNetwork(): boolean {
    return this.status === 0;
  }

  static async fromResponse(res: Response): Promise<ApiRequestError> {
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      // JSON emas (masalan, proxy'dan HTML 502)
    }
    const parsed = apiErrorSchema.safeParse(body);
    if (parsed.success) {
      const e = parsed.data.error;
      return new ApiRequestError(res.status, e.code, e.message, e.details, e.requestId);
    }
    return new ApiRequestError(
      res.status,
      res.status >= 500 ? ErrorCode.SERVICE_UNAVAILABLE : ErrorCode.INTERNAL,
      res.status >= 500 ? 'Server javob bermadi' : `So'rov xatosi (${String(res.status)})`,
    );
  }

  static network(cause?: unknown): ApiRequestError {
    const e = new ApiRequestError(0, 'NETWORK', "Internet aloqasi yo'q yoki server javob bermadi");
    if (cause !== undefined) Object.assign(e, { cause });
    return e;
  }
}

export function isApiError(e: unknown, code?: string): e is ApiRequestError {
  return e instanceof ApiRequestError && (code === undefined || e.code === code);
}
