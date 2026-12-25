import { API_PREFIX } from '@smy/shared';
import type { z } from 'zod';
import { ApiRequestError } from './errors';

export interface HttpOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Ikkilik tana (rasm). `content-type` — Blob turidan. `body` bilan birga berilmaydi. */
  rawBody?: Blob;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** So'rov muddati (ms). */
  timeoutMs?: number;
}

/**
 * S4: hosting sekinlashganda (umumiy cPanel server) kirish va yozish so'rovlari 20–40 s olishi
 * mumkin — 20 s da uzilsa foydalanuvchi "Internet yo'q" ko'rardi. O'qish 30 s, yozish 90 s.
 */
const GET_TIMEOUT = 30_000;
const WRITE_TIMEOUT = 90_000;

/**
 * Past darajadagi fetch: JSON, timeout, yagona xato turi. Cookie — `same-origin`
 * (refresh cookie `/api` yo'lida, bitta domen — CORS yo'q, docs/01 §5).
 */
export async function http<S extends z.ZodType>(
  path: string,
  schema: S | null,
  opts: HttpOptions = {},
  baseUrl = API_PREFIX,
): Promise<z.output<S>> {
  const timeout = AbortSignal.timeout(
    opts.timeoutMs ?? ((opts.method ?? 'GET') === 'GET' ? GET_TIMEOUT : WRITE_TIMEOUT),
  );
  const signal = opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout;
  const headers: Record<string, string> = { accept: 'application/json', ...opts.headers };
  if (opts.rawBody) headers['content-type'] = opts.rawBody.type || 'application/octet-stream';
  else if (opts.body !== undefined) headers['content-type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.rawBody ?? (opts.body === undefined ? null : JSON.stringify(opts.body)),
      credentials: 'same-origin',
      signal,
    });
  } catch (e) {
    if (opts.signal?.aborted) throw e; // foydalanuvchi bekor qildi — xato emas
    throw ApiRequestError.network(e);
  }
  if (!res.ok) throw await ApiRequestError.fromResponse(res);
  if (res.status === 204 || !schema) return undefined as z.output<S>;
  const json: unknown = await res.json();
  return schema.parse(json);
}
