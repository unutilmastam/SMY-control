import { formatTashkentDate, useSession } from '@smy/core';
import { setupControlsOf, type SetupControls, type VendorSetupControls } from '@smy/shared';
import { Button, Card, ConfirmDialog, ErrorState, SkeletonCard, Switch, toast } from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Usb } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { createResetKey, saveSetupControls, vendorSetupControlsQuery } from '../api';

/** Kalit faylini qurilmaga saqlaydi (keyin fleshkaga ko'chiriladi). */
function downloadText(fileName: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

function CleanupForm({ data }: { data: VendorSetupControls }) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const key = vendorSetupControlsQuery(session).queryKey;
  const save = useMutation({
    mutationFn: (next: SetupControls) => saveSetupControls(session, next),
    onSuccess: (next) => {
      qc.setQueryData(key, next);
      toast.success(t('smy.saved'));
    },
    onError: (e) => {
      toast.error(e.message);
    },
  });
  const s = save.isPending ? save.variables : data;

  const makeKey = async () => {
    try {
      const created = await createResetKey(session);
      downloadText(created.fileName, created.content);
      qc.setQueryData(key, { ...data, keyCreatedAt: created.createdAt });
      toast.success(t('smy.cleanup.created'));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
      throw e;
    }
  };

  const row = (k: 'mockPurge' | 'fullReset') => (
    <label className="flex min-h-11 items-center justify-between gap-3">
      <span className="font-medium text-1">{t(`smy.cleanup.${k}`)}</span>
      <Switch
        aria-label={t(`smy.cleanup.${k}`)}
        checked={s[k]}
        disabled={save.isPending}
        onCheckedChange={(on) => {
          save.mutate({
            ...setupControlsOf(data),
            mockPurge: s.mockPurge,
            fullReset: s.fullReset,
            [k]: on,
          });
        }}
      />
    </label>
  );

  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold text-1">{t('smy.cleanup.title')}</h2>
        <p className="mt-1 text-sm text-2">{t('smy.cleanup.text')}</p>
      </div>
      {row('mockPurge')}
      {row('fullReset')}

      <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
        <div className="flex items-center gap-2">
          <Usb aria-hidden className="size-5 text-primary" />
          <h3 className="font-semibold text-1">{t('smy.cleanup.keyTitle')}</h3>
        </div>
        <p className="text-sm text-2">{t('smy.cleanup.keyText')}</p>
        <p
          className={
            data.keyCreatedAt
              ? 'text-sm font-semibold text-success'
              : 'text-sm font-semibold text-warning'
          }
        >
          {data.keyCreatedAt
            ? t('smy.cleanup.keyAt', { date: formatTashkentDate(data.keyCreatedAt) })
            : t('smy.cleanup.keyNone')}
        </p>
        <p className="text-sm text-2">{t('smy.cleanup.how')}</p>
        {data.keyCreatedAt ? (
          <ConfirmDialog
            title={t('smy.cleanup.recreateTitle')}
            description={t('smy.cleanup.recreateText')}
            confirmLabel={t('smy.cleanup.recreate')}
            tone="danger"
            onConfirm={makeKey}
            trigger={
              <Button
                variant="secondary"
                className="self-start"
                iconLeft={<KeyRound aria-hidden />}
              >
                {t('smy.cleanup.recreate')}
              </Button>
            }
          />
        ) : (
          <Button
            className="self-start"
            iconLeft={<KeyRound aria-hidden />}
            onClick={() => void makeKey().catch(() => undefined)}
          >
            {t('smy.cleanup.create')}
          </Button>
        )}
      </div>
    </Card>
  );
}

/**
 * B97: admin ilovasidagi "Sinov ma'lumotlarini tozalash" va "Hammasini noldan boshlash"
 * menyularini yoqish/o'chirish; noldan boshlash uchun USB fleshka kaliti.
 */
export function CleanupCard() {
  const { t } = useTranslation();
  const session = useSession();
  const q = useQuery(vendorSetupControlsQuery(session));
  if (q.isPending) return <SkeletonCard className="h-80" />;
  if (q.isError) {
    return (
      <ErrorState
        title={t('license.loadError')}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
      />
    );
  }
  return <CleanupForm data={q.data} />;
}
