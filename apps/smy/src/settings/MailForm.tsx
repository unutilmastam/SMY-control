import { errorMessage, useAuth } from '@smy/core';
import type { MailSettings } from '@smy/shared';
import { Button, ConfirmDialog, Input, PasswordInput, Switch, toast } from '@smy/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MAIL_KEY, clearMail, saveMail, testMail } from '../monitor/api';

/** Tez sozlash: mashhur pochta xizmatlari (Gmail — "ilova paroli" kerak). */
const PRESETS = [
  { label: 'Gmail', host: 'smtp.gmail.com', port: 465, secure: true },
  { label: 'Yandex', host: 'smtp.yandex.ru', port: 465, secure: true },
  { label: 'Mail.ru', host: 'smtp.mail.ru', port: 465, secure: true },
  { label: 'cPanel', host: '', port: 465, secure: true },
] as const;

/**
 * S3: elektron pochta (SMTP) — parolni tiklash xatlari va muhim ogohlantirishlar shu manzildan
 * yuboriladi. Parol serverda shifrlanadi va qaytib ko'rsatilmaydi.
 */
export function MailForm({ data, onDone }: { data: MailSettings; onDone: () => void }) {
  const { t } = useTranslation();
  const { session, user } = useAuth();
  const qc = useQueryClient();
  const [host, setHost] = useState(data.host ?? '');
  const [port, setPort] = useState(String(data.port ?? 465));
  const [secure, setSecure] = useState(data.secure);
  const [login, setLogin] = useState(data.user ?? '');
  const [password, setPassword] = useState('');
  const [fromName, setFromName] = useState(data.fromName ?? 'SMY Control');
  const [testTo, setTestTo] = useState(user?.email ?? data.user ?? '');
  const [error, setError] = useState<string | null>(null);
  const [clearOpen, setClearOpen] = useState(false);

  const save = useMutation({
    mutationFn: () =>
      saveMail(session, {
        host: host.trim(),
        port: Number(port),
        secure,
        user: login.trim(),
        ...(password ? { password } : {}),
        fromName: fromName.trim() || 'SMY Control',
      }),
    onSuccess: (next) => {
      qc.setQueryData(MAIL_KEY, next);
      setPassword('');
      toast.success(t('smy.s3.mail.saved'));
    },
    onError: (e) => {
      setError(errorMessage(t, e));
    },
  });
  const test = useMutation({
    mutationFn: () => testMail(session, testTo.trim()),
    onSuccess: () => {
      toast.success(t('smy.s3.mail.testSent', { to: testTo.trim() }));
    },
    onError: (e) => {
      toast.error(errorMessage(t, e));
    },
  });
  const clear = useMutation({
    mutationFn: () => clearMail(session),
    onSuccess: (next) => {
      qc.setQueryData(MAIL_KEY, next);
      toast.success(t('smy.s3.mail.cleared'));
      onDone();
    },
  });

  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const p = Number(port);
    if (!host.trim() || !login.trim() || !Number.isInteger(p) || p < 1 || p > 65535) {
      setError(t('smy.s3.mail.fillAll'));
      return;
    }
    if (!data.hasPassword && !password) {
      setError(t('smy.s3.mail.needPassword'));
      return;
    }
    save.mutate();
  };

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-3">{t('smy.s3.mail.hint')}</p>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <Button
            key={p.label}
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              if (p.host) setHost(p.host);
              setPort(String(p.port));
              setSecure(p.secure);
            }}
          >
            {p.label}
          </Button>
        ))}
      </div>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <Input
          label={t('smy.s3.mail.host')}
          placeholder="smtp.gmail.com"
          value={host}
          onChange={(e) => {
            setHost(e.target.value);
          }}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
        />
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          <Input
            label={t('smy.s3.mail.port')}
            inputMode="numeric"
            value={port}
            onChange={(e) => {
              setPort(e.target.value.replace(/\D/g, '').slice(0, 5));
            }}
            required
          />
          <label className="flex min-h-11 items-center gap-2 pb-1 text-sm text-2">
            <Switch checked={secure} onCheckedChange={setSecure} aria-label="SSL" />
            SSL
          </label>
        </div>
        <Input
          label={t('smy.s3.mail.user')}
          type="email"
          inputMode="email"
          placeholder="nom@gmail.com"
          value={login}
          onChange={(e) => {
            setLogin(e.target.value);
          }}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
        />
        <PasswordInput
          label={t('smy.s3.mail.password')}
          hint={data.hasPassword ? t('smy.s3.mail.passwordKeep') : t('smy.s3.mail.passwordHint')}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
          }}
          autoComplete="new-password"
        />
        <Input
          label={t('smy.s3.mail.fromName')}
          value={fromName}
          onChange={(e) => {
            setFromName(e.target.value);
          }}
          maxLength={80}
        />
        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" fullWidth loading={save.isPending}>
          {t('smy.s3.mail.save')}
        </Button>
      </form>

      {data.configured ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface-2 p-4">
          <Input
            label={t('smy.s3.mail.testTo')}
            type="email"
            inputMode="email"
            value={testTo}
            onChange={(e) => {
              setTestTo(e.target.value);
            }}
            autoCapitalize="none"
          />
          <Button
            variant="secondary"
            iconLeft={<Send aria-hidden />}
            loading={test.isPending}
            disabled={!testTo.trim()}
            onClick={() => {
              test.mutate();
            }}
          >
            {t('smy.s3.mail.test')}
          </Button>
          <Button
            variant="ghost"
            className="text-danger"
            onClick={() => {
              setClearOpen(true);
            }}
          >
            {t('smy.s3.mail.clear')}
          </Button>
        </div>
      ) : null}
      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title={t('smy.s3.mail.clearConfirm')}
        confirmLabel={t('smy.s3.mail.clear')}
        cancelLabel={t('common.cancel')}
        tone="danger"
        onConfirm={async () => {
          await clear.mutateAsync();
        }}
      />
    </div>
  );
}
