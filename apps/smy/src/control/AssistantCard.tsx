import { useSession } from '@smy/core';
import { setupControlsOf, type SetupControls } from '@smy/shared';
import { Card, ErrorState, SkeletonCard, Switch, toast } from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mic } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { saveSetupControls, vendorSetupControlsQuery } from '../api';
import { assistantQuery } from '../assistant/api';
import type { AssistantApp } from '../projects/features';

/**
 * S13: ovozli yordamchi — tanlangan loyihaning qaysi ilovalarida ishlashini egasi o'zi hal qiladi.
 * Kalit (Gemini) Sozlamalarda bir marta kiritiladi; bu yerda — faqat ruxsat.
 */
export function AssistantCard({ apps }: { apps: readonly AssistantApp[] }) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const q = useQuery(vendorSetupControlsQuery(session));
  const st = useQuery(assistantQuery(session));
  const save = useMutation({
    mutationFn: (v: { next: SetupControls; on: boolean }) => saveSetupControls(session, v.next),
    onSuccess: (next, v) => {
      qc.setQueryData(vendorSetupControlsQuery(session).queryKey, next);
      toast.success(t(v.on ? 'smy.assistant.appOn' : 'smy.assistant.appOff'));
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
  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
          <Mic aria-hidden className="size-5" />
        </span>
        <h2 className="text-lg font-semibold text-1">{t('smy.assistant.title')}</h2>
      </div>
      <p className="text-sm text-2">{t('smy.assistant.cardText')}</p>
      {st.data && !st.data.configured ? (
        <p
          role="note"
          className="rounded-xl bg-warning-soft px-3 py-2 text-sm font-medium text-warning"
        >
          {t('smy.assistant.notConfigured')}
        </p>
      ) : null}
      {apps.map((a) => {
        const on = cur.assistantApps.includes(a.id);
        const label = t(`smy.assistant.apps.${a.id}`);
        return (
          <label key={a.id} className="flex min-h-11 items-center justify-between gap-3">
            <span className="font-medium">{label}</span>
            <Switch
              aria-label={label}
              checked={on}
              disabled={save.isPending}
              onCheckedChange={(v) => {
                const base = setupControlsOf(q.data);
                const list = base.assistantApps.filter((x) => x !== a.id);
                save.mutate({
                  next: { ...base, assistantApps: v ? [...list, a.id] : list },
                  on: v,
                });
              }}
            />
          </label>
        );
      })}
    </Card>
  );
}
