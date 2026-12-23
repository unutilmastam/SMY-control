import { type LicenseStatus } from '@smy/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useAppInfo, useAuth } from '../auth/context';
import { licenseStatusQuery } from './api';

export interface LicenseState {
  status: LicenseStatus | undefined;
  /** Tizim to'xtatilgan — SuspendedScreen. */
  suspended: boolean;
  refetch: () => void;
  checking: boolean;
}

/**
 * Obuna holati (docs/09 §3.5): kirgandan keyin, har 5 daqiqada va oynaga qaytganda.
 * Istalgan so'rov 402 SUBSCRIPTION_EXPIRED olsa — darhol to'xtatilgan deb hisoblanadi va
 * holat qayta so'raladi. SMY ilovasi (VENDOR) uchun tekshirilmaydi — /vendor/* doim ochiq.
 */
export function useLicense(): LicenseState {
  const { session, user, status: authStatus } = useAuth();
  const app = useAppInfo();
  const enabled = authStatus === 'authenticated' && app.id !== 'smy' && user !== null;
  const query = useQuery({ ...licenseStatusQuery(session, user?.id ?? ''), enabled });
  const { refetch } = query;
  // 402 kelgan vaqt: undan keyin yangi javob kelmaguncha — to'xtatilgan.
  const [expiredAt, setExpiredAt] = useState(0);

  useEffect(
    () =>
      session.onSubscriptionExpired(() => {
        setExpiredAt(Date.now());
        void refetch();
      }),
    [session, refetch],
  );

  const suspended =
    enabled &&
    (query.data?.state === 'SUSPENDED' || (expiredAt > 0 && expiredAt > query.dataUpdatedAt));

  return {
    status: enabled ? query.data : undefined,
    suspended,
    refetch: () => void refetch(),
    checking: query.isFetching,
  };
}
