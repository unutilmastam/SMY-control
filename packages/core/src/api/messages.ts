import { ErrorCode } from '@smy/shared';
import type { TFunction } from 'i18next';
import { ApiRequestError } from './errors';

/** API xatosini foydalanuvchiga tushunarli matnga aylantiradi. */
export function errorMessage(t: TFunction, e: unknown): string {
  if (!(e instanceof ApiRequestError)) return t('common.error');
  if (e.isNetwork) return t('common.networkError');
  switch (e.code) {
    case ErrorCode.INVALID_CREDENTIALS:
      return t('auth.invalid');
    case ErrorCode.ACCOUNT_DISABLED:
      return t('auth.disabled');
    case ErrorCode.DEVICE_NOT_VERIFIED:
      return t('access.notVerified');
    case ErrorCode.DEVICE_BLOCKED:
      return t('access.blockedText');
    case ErrorCode.RATE_LIMITED: {
      const d = e.details as { retryAfterSec?: unknown } | undefined;
      const sec = typeof d?.retryAfterSec === 'number' ? d.retryAfterSec : 60;
      return t('auth.tooMany', { minutes: Math.max(1, Math.ceil(sec / 60)) });
    }
    default:
      return e.message || t('common.error');
  }
}
