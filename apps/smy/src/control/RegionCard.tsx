import { useSession } from '@smy/core';
import { REGION_COUNTRIES, type RegionSettings, type VendorRegion } from '@smy/shared';
import { Card, ErrorState, SkeletonCard, Switch, toast } from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Globe, Phone, ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { saveVendorRegion, vendorRegionQuery } from '../api';

const timeFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

function Row({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3">
      <span className="flex min-w-0 flex-col">
        <span className="font-medium text-1">{label}</span>
        {hint ? <span className="text-sm text-2">{hint}</span> : null}
      </span>
      <Switch aria-label={label} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </label>
  );
}

function Info({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span className="text-xs text-2">{label}</span>
      <span className="truncate font-semibold text-1">{value}</span>
    </div>
  );
}

function RegionForm({ data }: { data: VendorRegion }) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const query = vendorRegionQuery(session);
  const m = useMutation({
    mutationFn: (next: RegionSettings) => saveVendorRegion(session, next),
    onSuccess: (next) => {
      qc.setQueryData(query.queryKey, next);
      toast.success(t('smy.saved'));
    },
    onError: (e) => {
      toast.error(e.message);
    },
  });
  // Ko'rinish darhol yangilanadi (saqlanayotgan qiymat), xato bo'lsa server qiymatiga qaytadi.
  const s = m.isPending ? m.variables : data.settings;
  const set = (patch: Partial<RegionSettings>) => {
    m.mutate({ ...s, ...patch });
  };
  const countryName = (c: string | null) =>
    c === 'UZ' || c === 'TJ' || c === 'RU'
      ? t(`license.region.country.${c}`)
      : t('smy.region.unknown');

  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <Globe aria-hidden className="mt-1 size-6 shrink-0 text-primary" />
        <div>
          <h2 className="text-lg font-semibold text-1">{t('smy.region.title')}</h2>
          <p className="mt-1 text-sm text-2">{t('smy.region.text')}</p>
        </div>
      </div>

      <div className="rounded-lg bg-surface-2 p-3">
        <p className="mb-2 text-sm font-medium text-2">{t('smy.region.you')}</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Info label={t('smy.region.youCountry')} value={countryName(data.you.country)} />
          <Info label={t('smy.region.youIp')} value={data.you.ip} />
          <Info label={t('smy.region.youHost')} value={data.you.host} />
        </div>
      </div>

      {data.youWouldBeBlocked ? (
        <p role="alert" className="flex items-start gap-2 text-sm font-medium text-warning">
          <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          {t('smy.region.warn')}
        </p>
      ) : null}

      <Row
        label={t('smy.region.ipCheck')}
        hint={t('smy.region.ipCheckHint')}
        checked={s.ipCheck}
        disabled={m.isPending}
        onChange={(on) => {
          set({ ipCheck: on });
        }}
      />

      <fieldset className="flex flex-col gap-1 rounded-lg border border-border p-3">
        <legend className="px-1 text-sm font-medium text-2">{t('smy.region.countries')}</legend>
        {s.ipCheck ? null : <p className="text-sm text-2">{t('smy.region.countriesOff')}</p>}
        {REGION_COUNTRIES.map((c) => (
          <Row
            key={c}
            label={t(`license.region.country.${c}`)}
            {...(c === 'OTHER' ? { hint: t('smy.region.otherHint') } : {})}
            checked={s.countries[c]}
            disabled={m.isPending}
            onChange={(on) => {
              set({ countries: { ...s.countries, [c]: on } });
            }}
          />
        ))}
      </fieldset>

      <Row
        label={t('smy.region.domainLock')}
        hint={t('smy.region.domainLockHint')}
        checked={s.domainLock}
        disabled={m.isPending}
        onChange={(on) => {
          set({ domainLock: on });
        }}
      />
      <Row
        label={t('smy.region.mapUzOnly')}
        hint={t('smy.region.mapUzOnlyHint')}
        checked={s.mapUzOnly}
        disabled={m.isPending}
        onChange={(on) => {
          set({ mapUzOnly: on });
        }}
      />

      <p className="flex items-center gap-2 text-sm text-2">
        <Phone aria-hidden className="size-4 shrink-0" />
        {t('smy.region.phone')}
      </p>

      <div>
        <h3 className="mb-2 font-semibold text-1">{t('smy.region.blocked')}</h3>
        {data.blocked.length === 0 ? (
          <p className="text-sm text-2">{t('smy.region.blockedEmpty')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border text-sm">
            {data.blocked.map((b) => (
              <li key={`${b.at}-${b.ip}`} className="flex flex-wrap justify-between gap-x-3 py-2">
                <span className="font-medium text-1">
                  {b.reason === 'DOMAIN' ? b.host : countryName(b.country)} · {b.ip}
                </span>
                <span className="text-2">
                  {t(
                    b.reason === 'DOMAIN' ? 'smy.region.reasonDOMAIN' : 'smy.region.reasonCOUNTRY',
                  )}{' '}
                  · {timeFmt.format(new Date(b.at))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-xs text-3">
        {t('smy.region.dataDate', { date: data.dataDate.split('-').reverse().join('.') })}
      </p>
    </Card>
  );
}

/**
 * B95: davlat (IP), domen va xarita cheklovi — faqat shu yerda (VENDOR) boshqariladi.
 * Cheklov SMY Control'ga ta'sir qilmaydi: egasi qayerda bo'lmasin, boshqaruv ishlaydi.
 */
export function RegionCard() {
  const { t } = useTranslation();
  const session = useSession();
  const q = useQuery(vendorRegionQuery(session));
  if (q.isPending) return <SkeletonCard className="h-96" />;
  if (q.isError) {
    return (
      <ErrorState
        title={t('license.loadError')}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
      />
    );
  }
  return <RegionForm data={q.data} />;
}
