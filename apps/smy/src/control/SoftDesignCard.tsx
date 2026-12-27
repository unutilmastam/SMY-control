import { useSession } from '@smy/core';
import { setupControlsOf, type SetupControls } from '@smy/shared';
import { Card, ErrorState, SkeletonCard, Switch, toast } from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Palette } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { saveSetupControls, vendorSetupControlsQuery } from '../api';

type Field = 'softAdmin' | 'softClient';

/** Unutilmas Ta'm: "Silliq" ikkinchi dizayn — admin va mijoz ilovasi uchun alohida kalit. */
export function SoftDesignCard() {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const q = useQuery(vendorSetupControlsQuery(session));
  const save = useMutation({
    mutationFn: (v: { next: SetupControls; on: boolean }) => saveSetupControls(session, v.next),
    onSuccess: (next, v) => {
      qc.setQueryData(vendorSetupControlsQuery(session).queryKey, next);
      toast.success(t(v.on ? 'smy.softDesign.enabled' : 'smy.softDesign.disabled'));
    },
    onError: (e) => {
      toast.error(e.message);
    },
  });
  if (q.isPending) return <SkeletonCard className="h-48" />;
  if (q.isError) {
    return (
      <ErrorState
        title={t('license.loadError')}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
      />
    );
  }
  const cur = save.isPending ? save.variables.next : setupControlsOf(q.data);
  const row = (field: Field, label: string) => (
    <label className="flex min-h-11 items-center justify-between gap-3">
      <span className="font-medium">{label}</span>
      <Switch
        aria-label={label}
        checked={cur[field]}
        disabled={save.isPending}
        onCheckedChange={(v) => {
          save.mutate({ next: { ...setupControlsOf(q.data), [field]: v }, on: v });
        }}
      />
    </label>
  );
  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
          <Palette aria-hidden className="size-5" />
        </span>
        <h2 className="text-lg font-semibold text-1">{t('smy.softDesign.title')}</h2>
      </div>
      <p className="text-sm text-2">{t('smy.softDesign.text')}</p>
      {row('softAdmin', t('smy.softDesign.admin'))}
      {row('softClient', t('smy.softDesign.client'))}
    </Card>
  );
}
