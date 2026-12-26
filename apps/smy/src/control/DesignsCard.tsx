import { useSession } from '@smy/core';
import {
  DESIGN_POLICY_APPS,
  SOFT_CLASSIC_APPS,
  type DesignPolicy,
  type DesignPolicyApp,
} from '@smy/shared';
import { Card, ErrorState, SkeletonCard, Switch, toast } from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { saveDesigns, vendorDesignsQuery } from '../api';

type Kind = 'classic' | 'soft' | 'softClassic';

function DesignsForm({ data }: { data: DesignPolicy }) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: (next: DesignPolicy) => saveDesigns(session, next),
    onSuccess: (next) => {
      qc.setQueryData(vendorDesignsQuery(session).queryKey, next);
      toast.success(t('smy.designs.saved'));
    },
    onError: (e) => {
      toast.error(e.message);
    },
  });
  const p = save.isPending ? save.variables : data;

  const toggle = (app: DesignPolicyApp, kind: Kind, on: boolean) => {
    save.mutate({ ...p, [app]: { ...p[app], [kind]: on } });
  };

  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-1">{t('smy.designs.title')}</h2>
      <p className="text-sm text-2">{t('smy.designs.text')}</p>
      <ul className="flex flex-col divide-y divide-border">
        {DESIGN_POLICY_APPS.map((app) => {
          const a = p[app];
          const kinds: Kind[] = SOFT_CLASSIC_APPS.includes(app)
            ? ['classic', 'soft', 'softClassic']
            : ['classic', 'soft'];
          const on = kinds.filter((k) => a[k]);
          const state = on.length > 1 ? 'both' : (on[0] ?? 'classic');
          return (
            <li key={app} className="flex flex-col gap-1 py-3 first:pt-1 last:pb-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold text-1">{t(`smy.designs.app.${app}`)}</span>
                <span className="text-xs text-3">{t(`smy.designs.state.${state}`)}</span>
              </div>
              {kinds.map((kind) => {
                const label = `${t(`smy.designs.app.${app}`)}: ${t(`smy.designs.${kind}`)}`;
                // Oxirgi yoqilgan dizaynni o'chirib bo'lmaydi.
                const last = a[kind] && on.length === 1;
                return (
                  <label key={kind} className="flex min-h-11 items-center justify-between gap-3">
                    <span className="text-[15px] text-1">{t(`smy.designs.${kind}`)}</span>
                    <Switch
                      aria-label={label}
                      checked={a[kind]}
                      disabled={save.isPending || last}
                      onCheckedChange={(on) => {
                        toggle(app, kind, on);
                      }}
                    />
                  </label>
                );
              })}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-3">{t('smy.designs.hint')}</p>
      <p className="text-xs text-3">{t('smy.designs.note')}</p>
    </Card>
  );
}

/** S6: BARFF ilovalarida Klassik / Yumshoq dizaynni yoqish va o'chirish (sync orqali yetadi). */
export function DesignsCard() {
  const { t } = useTranslation();
  const session = useSession();
  const q = useQuery(vendorDesignsQuery(session));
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
  return <DesignsForm data={q.data} />;
}
