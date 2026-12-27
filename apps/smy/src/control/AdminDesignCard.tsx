import { useSession } from '@smy/core';
import { setupControlsOf, type SetupControls } from '@smy/shared';
import { Card, ErrorState, SkeletonCard, Switch, toast } from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Palette } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { saveSetupControls, vendorSetupControlsQuery } from '../api';

/** Unutilmas Ta'm admin ilovasi: eski dizayn yoki ikkinchi (yangi) dizayn. */
export function AdminDesignCard() {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const q = useQuery(vendorSetupControlsQuery(session));
  const save = useMutation({
    mutationFn: (next: SetupControls) => saveSetupControls(session, next),
    onSuccess: (next) => {
      qc.setQueryData(vendorSetupControlsQuery(session).queryKey, next);
      toast.success(t(next.adminDesign2 ? 'smy.adminDesign.enabled' : 'smy.adminDesign.disabled'));
    },
    onError: (e) => {
      toast.error(e.message);
    },
  });
  if (q.isPending) return <SkeletonCard className="h-40" />;
  if (q.isError) {
    return (
      <ErrorState
        title={t('license.loadError')}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
      />
    );
  }
  const cur = save.isPending ? save.variables : setupControlsOf(q.data);
  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
          <Palette aria-hidden className="size-5" />
        </span>
        <h2 className="text-lg font-semibold text-1">{t('smy.adminDesign.title')}</h2>
      </div>
      <p className="text-sm text-2">{t('smy.adminDesign.text')}</p>
      <label className="flex min-h-11 items-center justify-between gap-3">
        <span className="font-medium">{t('smy.adminDesign.on')}</span>
        <Switch
          aria-label={t('smy.adminDesign.on')}
          checked={cur.adminDesign2}
          disabled={save.isPending}
          onCheckedChange={(v) => {
            save.mutate({ ...setupControlsOf(q.data), adminDesign2: v });
          }}
        />
      </label>
    </Card>
  );
}
