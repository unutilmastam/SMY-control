import { passwordSchema, RESET_TOKEN_RE } from '@smy/shared';
import { AuthLayout, Button, PasswordInput } from '@smy/ui';
import { Link, useSearch } from '@tanstack/react-router';
import { CircleCheck, LinkIcon } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiRequestError } from '../api/errors';
import { errorMessage } from '../api/messages';
import { useAppInfo, useSession } from '../auth/context';
import { useAppDefinition } from '../router/definition';

const LINK =
  'inline-flex min-h-11 items-center justify-center gap-1.5 font-semibold text-primary underline-offset-2 hover:underline';

type State = 'form' | 'done' | 'invalid';

/** B61: pochtadagi havola → yangi parol. Token bir marta, 30 daqiqa. */
export function ResetPasswordPage() {
  const { t } = useTranslation();
  const app = useAppInfo();
  const def = useAppDefinition();
  const session = useSession();
  const search: { token?: string } = useSearch({ strict: false });
  const token = search.token ?? '';
  const [state, setState] = useState<State>(RESET_TOKEN_RE.test(token) ? 'form' : 'invalid');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const next: typeof errors = {};
    if (!passwordSchema.safeParse(password).success) next.password = t('password.hint');
    else if (password !== confirm) next.confirm = t('password.mismatch');
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setSaving(true);
    try {
      await session.resetPassword(token, password);
      setState('done');
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 400) setState('invalid');
      else setFormError(errorMessage(t, err));
    } finally {
      setSaving(false);
    }
  };

  const pw = { showLabel: t('auth.showPassword'), hideLabel: t('auth.hidePassword') };
  return (
    <AuthLayout
      appName={app.name}
      appIcon={def.icon}
      tagline={def.tagline}
      title={t('recover.newTitle')}
      subtitle={state === 'form' ? t('recover.newText') : undefined}
    >
      {state === 'done' ? (
        <div role="status" className="flex flex-col items-center gap-3 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-success-soft text-success">
            <CircleCheck aria-hidden className="size-7" />
          </span>
          <p className="font-heading text-lg font-semibold">{t('recover.doneTitle')}</p>
          <p className="text-sm text-2">{t('recover.doneText')}</p>
          <Link to="/login" replace className={LINK}>
            {t('recover.toLogin')}
          </Link>
        </div>
      ) : state === 'invalid' ? (
        <div role="alert" className="flex flex-col items-center gap-3 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-danger-soft text-danger">
            <LinkIcon aria-hidden className="size-7" />
          </span>
          <p className="font-heading text-lg font-semibold">{t('recover.invalidTitle')}</p>
          <p className="text-sm text-2">{t('recover.invalidText')}</p>
          <Link to="/forgot-password" replace className={LINK}>
            {t('recover.requestNew')}
          </Link>
        </div>
      ) : (
        <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4">
          <PasswordInput
            {...pw}
            label={t('password.new')}
            hint={t('password.hint')}
            autoComplete="new-password"
            name="newPassword"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
            }}
            error={errors.password}
          />
          <PasswordInput
            {...pw}
            label={t('password.confirm')}
            autoComplete="new-password"
            name="confirm"
            required
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
            }}
            error={errors.confirm}
          />
          {formError ? (
            <p
              role="alert"
              className="rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger motion-safe:animate-shake"
            >
              {formError}
            </p>
          ) : null}
          <Button type="submit" size="lg" fullWidth loading={saving}>
            {t('password.submit')}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
