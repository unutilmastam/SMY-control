import { useSession } from '@smy/core';
import { setupControlsOf, type SetupControls, type VendorSetupControls } from '@smy/shared';
import { Button, Card, ErrorState, Input, SkeletonCard, Switch, Textarea, toast } from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type SyntheticEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { saveSetupControls, vendorSetupControlsQuery } from '../api';

const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;
const TG_RE = /^[A-Za-z0-9_]{5,32}$/;

function UtForm({ data }: { data: VendorSetupControls }) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const key = vendorSetupControlsQuery(session).queryKey;
  const [note, setNote] = useState(data.agentNote ?? '');
  const [phone, setPhone] = useState(data.contactPhone ?? '');
  const [tg, setTg] = useState(data.contactTelegram ?? '');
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
  const cur = save.isPending ? save.variables : setupControlsOf(data);
  const tgClean = tg.trim().replace(/^@/, '');
  const phoneOk = phone.trim() === '' || PHONE_RE.test(phone.trim());
  const tgOk = tgClean === '' || TG_RE.test(tgClean);
  const contact = () => ({
    agentNote: note.trim() || null,
    contactPhone: phone.trim() || null,
    contactTelegram: tgClean || null,
  });
  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    if (!phoneOk || !tgOk) return;
    save.mutate({ ...setupControlsOf(data), ...contact() });
  };

  return (
    <Card padding="lg" className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-1">{t('smy.sino.title')}</h2>
        <p className="text-sm text-2">{t('smy.sino.text')}</p>
        <label className="flex min-h-11 items-center justify-between gap-3">
          <span className="font-medium">{t('smy.sino.show')}</span>
          <Switch
            aria-label={t('smy.sino.show')}
            checked={cur.sino}
            disabled={save.isPending}
            onCheckedChange={(v) => {
              save.mutate({ ...setupControlsOf(data), sino: v });
            }}
          />
        </label>
      </div>
      <form
        className="flex flex-col gap-4 border-t border-border pt-5"
        onSubmit={submit}
        noValidate
      >
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-1">{t('smy.agentApp.title')}</h2>
          <p className="text-sm text-2">{t('smy.agentApp.text')}</p>
        </div>
        <label className="flex min-h-11 items-center justify-between gap-3">
          <span className="font-medium">{t('smy.agentApp.on')}</span>
          <Switch
            aria-label={t('smy.agentApp.on')}
            checked={cur.agent}
            disabled={save.isPending || !phoneOk || !tgOk}
            onCheckedChange={(v) => {
              save.mutate({ ...setupControlsOf(data), ...contact(), agent: v });
            }}
          />
        </label>
        <p
          className={
            cur.agent ? 'text-sm font-semibold text-success' : 'text-sm font-semibold text-danger'
          }
        >
          {cur.agent ? t('smy.agentApp.running') : t('smy.agentApp.stopped')}
        </p>
        <Textarea
          label={t('smy.agentApp.note')}
          hint={t('smy.agentApp.noteHint')}
          value={note}
          rows={2}
          maxLength={300}
          onChange={(e) => {
            setNote(e.target.value);
          }}
        />
        <Input
          type="tel"
          inputMode="tel"
          label={t('smy.agentApp.phone')}
          placeholder="+998 90 123 45 67"
          value={phone}
          maxLength={20}
          error={phoneOk ? null : t('smy.agentApp.phoneBad')}
          onChange={(e) => {
            setPhone(e.target.value);
          }}
        />
        <Input
          label={t('smy.agentApp.telegram')}
          placeholder="@username"
          value={tg}
          maxLength={33}
          error={tgOk ? null : t('smy.agentApp.telegramBad')}
          onChange={(e) => {
            setTg(e.target.value);
          }}
        />
        <Button type="submit" className="self-start" loading={save.isPending}>
          {t('smy.agentApp.save')}
        </Button>
      </form>
    </Card>
  );
}

/** Unutilmas Ta'm: SINO tugmasi va agent ilovasini to'xtatish (aloqa ma'lumotlari bilan). */
export function SinoCard() {
  const { t } = useTranslation();
  const session = useSession();
  const q = useQuery(vendorSetupControlsQuery(session));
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
  return <UtForm data={q.data} />;
}
