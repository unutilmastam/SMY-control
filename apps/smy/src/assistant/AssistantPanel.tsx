import { ApiRequestError, errorMessage, useAuth } from '@smy/core';
import { ASSISTANT_DEFAULT_MODEL, type AssistantSettings } from '@smy/shared/assistant';
import { Button, ConfirmDialog, Input, PasswordInput, toast } from '@smy/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ExternalLink } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ASSISTANT_KEY, clearAssistant, saveAssistant } from './api';
import { AssistantTester } from './AssistantTester';

/** Nusxa olishda qo'shilgan bo'shliq va ko'rinmas belgilarsiz. */
const cleanKey = (v: string) => v.replace(/[\s\u200B-\u200D\u2060\uFEFF]+/g, '');

/**
 * S13: SMY Control → Sozlamalar → Ovozli yordamchi. Bepul Google Gemini kaliti shu yerga
 * kiritiladi (serverda shifrlanadi, qaytib ko'rsatilmaydi). Qaysi ilovada ishlashi —
 * Boshqaruv sahifasida, har loyiha uchun alohida.
 */
export function AssistantPanel({ data }: { data: AssistantSettings }) {
  const { t } = useTranslation();
  const { session } = useAuth();
  const qc = useQueryClient();
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState(data.model || ASSISTANT_DEFAULT_MODEL);
  const [limit, setLimit] = useState(String(data.dailyLimit));
  const [error, setError] = useState<string | null>(null);
  const [clearOpen, setClearOpen] = useState(false);

  const save = useMutation({
    mutationFn: () =>
      saveAssistant(session, {
        ...(cleanKey(apiKey) ? { apiKey: cleanKey(apiKey) } : {}),
        model: model.trim() || ASSISTANT_DEFAULT_MODEL,
        dailyLimit: Number(limit),
      }),
    onSuccess: (next) => {
      qc.setQueryData(ASSISTANT_KEY, next);
      setApiKey('');
      toast.success(t('smy.assistant.saved'));
    },
    onError: (e) => {
      // tekshiruv xatosi — qaysi maydon va nima noto'g'ri ekanini ko'rsatamiz
      const issue =
        e instanceof ApiRequestError
          ? (e.details as { issues?: { message?: string }[] } | undefined)?.issues?.[0]?.message
          : undefined;
      setError(issue ?? errorMessage(t, e));
    },
  });
  const clear = useMutation({
    mutationFn: () => clearAssistant(session),
    onSuccess: (next) => {
      qc.setQueryData(ASSISTANT_KEY, next);
      toast.success(t('smy.assistant.cleared'));
    },
  });

  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const n = Number(limit);
    if (!Number.isInteger(n) || n < 10 || n > 20_000) {
      setError(t('smy.assistant.limitRange'));
      return;
    }
    if (!data.configured && !cleanKey(apiKey)) {
      setError(t('smy.assistant.needKey'));
      return;
    }
    save.mutate();
  };

  const used = data.usage.filter((u) => u.slug !== 'smy-sinov');
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-2">{t('smy.assistant.hint')}</p>

      {data.configured ? (
        <p className="flex items-center gap-2 rounded-xl bg-success-soft px-3 py-2 text-sm font-medium text-success">
          <CheckCircle2 aria-hidden className="size-4.5 shrink-0" />
          {t('smy.assistant.ready', { tail: data.keyTail ?? '' })}
        </p>
      ) : (
        <ol className="flex list-decimal flex-col gap-1.5 rounded-xl border border-border bg-surface-2 py-3 pr-3 pl-8 text-sm text-2">
          <li>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-2 hover:underline"
            >
              aistudio.google.com/apikey
              <ExternalLink aria-hidden className="size-3.5" />
            </a>{' '}
            {t('smy.assistant.step1')}
          </li>
          <li>{t('smy.assistant.step2')}</li>
          <li>{t('smy.assistant.step3')}</li>
        </ol>
      )}

      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <PasswordInput
          label={t('smy.assistant.key')}
          hint={data.configured ? t('smy.assistant.keyKeep') : t('smy.assistant.keyHint')}
          value={apiKey}
          onChange={(e) => {
            setApiKey(e.target.value);
          }}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label={t('smy.assistant.model')}
            hint={t('smy.assistant.modelHint')}
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
            }}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          <Input
            label={t('smy.assistant.limit')}
            hint={t('smy.assistant.limitHint')}
            inputMode="numeric"
            value={limit}
            onChange={(e) => {
              setLimit(e.target.value.replace(/\D/g, '').slice(0, 5));
            }}
          />
        </div>
        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" fullWidth loading={save.isPending}>
          {t('smy.assistant.save')}
        </Button>
      </form>

      {data.configured ? (
        <>
          <div className="flex flex-col gap-1 text-sm">
            <span className="font-semibold text-1">{t('smy.assistant.today')}</span>
            {used.length ? (
              used.map((u) => (
                <span key={u.slug} className="flex justify-between text-2">
                  <span>{u.slug}</span>
                  <span className="font-medium tabular-nums text-1">
                    {u.count} / {data.dailyLimit}
                  </span>
                </span>
              ))
            ) : (
              <span className="text-3">{t('smy.assistant.noUsage')}</span>
            )}
          </div>
          <AssistantTester />
          <Button
            variant="ghost"
            className="text-danger"
            onClick={() => {
              setClearOpen(true);
            }}
          >
            {t('smy.assistant.clear')}
          </Button>
        </>
      ) : null}

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title={t('smy.assistant.clearConfirm')}
        description={t('smy.assistant.clearText')}
        confirmLabel={t('smy.assistant.clear')}
        cancelLabel={t('common.cancel')}
        tone="danger"
        onConfirm={async () => {
          await clear.mutateAsync();
        }}
      />
    </div>
  );
}
