import { VENDOR_CONTACT, formatMoney, type LicenseStatus, type Role } from '@smy/shared';
import { z } from 'zod';
import { Button, SubscriptionBanner, SuspendedScreen } from '@smy/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/context';
import { formatIsoDay, formatTashkentDate } from './api';
import type { LicenseState } from './useLicense';

/** Summa, ogohlantirish va to'lov tarixini ko'radiganlar (docs/09 §1). */
export const LICENSE_ADMIN_ROLES: readonly Role[] = ['ADMIN', 'OWNER'];

export function isLicenseAdmin(role: Role | undefined): boolean {
  return role !== undefined && LICENSE_ADMIN_ROLES.includes(role);
}

/** Sariq (EXPIRING) / qizil (GRACE) banner — faqat ADMIN/OWNER. */
export function LicenseBanner({
  status,
  role,
  detailsTo,
}: {
  status: LicenseStatus | undefined;
  role: Role | undefined;
  /** "Batafsil" havolasi (Admin → Obuna); berilmasa — havolasiz. */
  detailsTo?: string;
}) {
  const { t } = useTranslation();
  if (!status || !isLicenseAdmin(role)) return null;
  if (status.state !== 'EXPIRING' && status.state !== 'GRACE') return null;
  const grace = status.state === 'GRACE';
  const left = grace ? (status.graceDaysLeft ?? 0) : status.daysLeft;
  const title = grace
    ? left > 0
      ? t('license.bannerGrace', { count: left })
      : t('license.bannerGraceToday')
    : left > 0
      ? t('license.bannerExpiring', { count: left })
      : t('license.bannerExpiringToday');
  return (
    <SubscriptionBanner
      tone={grace ? 'danger' : 'warning'}
      title={title}
      {...(status.fee && status.fee.monthlyFee > 0
        ? { description: t('license.bannerFee', { amount: formatMoney(status.fee.monthlyFee) }) }
        : {})}
      {...(detailsTo
        ? {
            action: (
              <Link
                to={detailsTo}
                className="inline-flex min-h-11 items-center rounded-md px-3 font-semibold underline underline-offset-4 focus-visible:shadow-ring focus-visible:outline-none"
              >
                {t('license.details')}
              </Link>
            ),
          }
        : {})}
    />
  );
}

/** Tizim to'xtatilganda — butun ilova o'rniga (docs/09 §7). Matn rolga qarab (§2). */
export function LicenseSuspendedView({ license }: { license: LicenseState }) {
  const { t } = useTranslation();
  const { user, session } = useAuth();
  const status = license.status;
  const admin = isLicenseAdmin(user?.role);
  const logout = (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => void session.logout()}
      className="text-brf-300 hover:bg-brf-500/10 hover:text-fg-inverse"
    >
      {t('settings.logout')}
    </Button>
  );

  // B95: ruxsat etilmagan davlat yoki domen — hamma rol uchun bir xil ekran.
  if (status?.reason === 'REGION') return <RegionBlockedView license={license} logout={logout} />;

  if (!admin) {
    return (
      <SuspendedScreen
        title={t('license.suspendedStaffTitle')}
        description={t('license.suspendedStaffText')}
        onRetry={license.refetch}
        retrying={license.checking}
        retryLabel={t('license.retry')}
        secondaryAction={logout}
      />
    );
  }

  const payments = status?.recentPayments ?? [];
  return (
    <SuspendedScreen
      title={t('license.suspendedTitle')}
      description={
        status?.reason === 'MANUAL_LOCK'
          ? t('license.suspendedLockedText')
          : t('license.suspendedText')
      }
      {...(status?.fee && status.fee.monthlyFee > 0
        ? { amount: formatMoney(status.fee.monthlyFee), amountLabel: t('license.amount') }
        : {})}
      contact={{
        phoneHref: `tel:${VENDOR_CONTACT.phone}`,
        phoneLabel: t('license.call'),
        telegramHref: `https://t.me/${VENDOR_CONTACT.telegram}`,
        telegramLabel: t('license.telegram'),
      }}
      onRetry={license.refetch}
      retrying={license.checking}
      retryLabel={t('license.retry')}
      secondaryAction={logout}
      {...(payments.length > 0
        ? {
            payments: (
              <section aria-label={t('license.recentPayments')}>
                <h2 className="mb-2 text-[13px] font-medium text-brf-300">
                  {t('license.recentPayments')}
                </h2>
                <ul className="divide-y divide-brf-500/15 rounded-lg border border-brf-500/20">
                  {payments.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <span className="text-sm text-brf-300">
                        {formatTashkentDate(p.paidAt)} · {formatIsoDay(p.periodFrom)} –{' '}
                        {formatIsoDay(p.periodTo)}
                      </span>
                      <span className="font-semibold text-fg-inverse tabular-nums">
                        {formatMoney(p.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ),
          }
        : {})}
    />
  );
}

// B95: `/license/status` dagi davlat tafsiloti (to'liq sxema shared/region.ts da — server uchun;
// bu yerda kichik qism, alohida JS bo'lagi paydo bo'lmasligi uchun).
const regionInfoSchema = z.object({
  region: z.object({ blocked: z.string().nullable(), country: z.string().nullable() }).optional(),
});

/** B95: SMY Control o'chirgan davlat yoki begona domen — ilova yaratuvchisiga murojaat. */
function RegionBlockedView({ license, logout }: { license: LicenseState; logout: ReactNode }) {
  const { t } = useTranslation();
  const { session, user } = useAuth();
  const q = useQuery({
    queryKey: ['license', 'region', user?.id],
    queryFn: ({ signal }) => session.request('/license/status', regionInfoSchema, { signal }),
  });
  const reg = q.data?.region;
  const c = reg?.country;
  const country =
    c === 'UZ' || c === 'TJ' || c === 'RU'
      ? t(`license.region.country.${c}`)
      : t('license.region.country.OTHER');
  const domain = reg?.blocked === 'DOMAIN';
  return (
    <SuspendedScreen
      title={domain ? t('license.region.domainTitle') : t('license.region.countryTitle')}
      description={
        domain ? t('license.region.domainText') : t('license.region.countryText', { country })
      }
      contact={{
        phoneHref: `tel:${VENDOR_CONTACT.phone}`,
        phoneLabel: t('license.call'),
        telegramHref: `https://t.me/${VENDOR_CONTACT.telegram}`,
        telegramLabel: t('license.telegram'),
      }}
      onRetry={() => {
        license.refetch();
        void q.refetch();
      }}
      retrying={license.checking || q.isFetching}
      retryLabel={t('license.retry')}
      secondaryAction={logout}
    />
  );
}
