import { emailSchema } from '@smy/shared';
import { AuthLayout, Button, Input } from '@smy/ui';
import { Link } from '@tanstack/react-router';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/messages';
import { useAppInfo, useSession } from '../auth/context';
import { useAppDefinition } from '../router/definition';

const BACK =
  'inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary underline-offset-2 hover:underline';

/** B61: "Parolni unutdingizmi?" — pochtaga tiklash havolasi yuboriladi. */
export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const app = useAppInfo();
  const def = useAppDefinition();
  const session = useSession();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const onSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError(t('profile.emailInvalid'));
      return;
    }
    setError(null);
    setSending(true);
    try {
      await session.forgotPassword(parsed.data);
      setSentTo(parsed.data);
    } catch (err) {
      setFormError(errorMessage(t, err));
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthLayout
      appName={app.name}
      appIcon={def.icon}
      tagline={def.tagline}
      title={t('recover.forgotTitle')}
      subtitle={sentTo ? undefined : t('recover.forgotText')}
      footer={
        <div className="flex justify-center">
          <Link to="/login" className={BACK}>
            <ArrowLeft aria-hidden className="size-4" />
            {t('recover.backToLogin')}
          </Link>
        </div>
      }
    >
      {sentTo ? (
        <div role="status" className="flex flex-col items-center gap-3 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-success-soft text-success">
            <MailCheck aria-hidden className="size-7" />
          </span>
          <p className="font-heading text-lg font-semibold">{t('recover.sentTitle')}</p>
          <p className="text-sm text-2">{t('recover.sentText', { email: sentTo })}</p>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSentTo(null);
            }}
          >
            {t('recover.again')}
          </Button>
        </div>
      ) : (
        <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4">
          <Input
            label={t('profile.email')}
            type="email"
            inputMode="email"
            name="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
            }}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={254}
            error={error ?? undefined}
            required
          />
          {formError ? (
            <p
              role="alert"
              className="rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger motion-safe:animate-shake"
            >
              {formError}
            </p>
          ) : null}
          <Button type="submit" size="lg" fullWidth loading={sending}>
            {t('recover.send')}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
