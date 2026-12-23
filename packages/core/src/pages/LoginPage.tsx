import { canUseApp, ErrorCode, parseLoginIdentifier, toE164UzPhone } from '@smy/shared';
import { AuthLayout, Button, Input, PasswordInput, PhoneInput, SegmentedControl } from '@smy/ui';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { Download } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiRequestError } from '../api/errors';
import { errorMessage } from '../api/messages';
import { AccessGate, isAccessCodeApp } from './AccessGate';
import { useAppInfo, useSession } from '../auth/context';
import { safeRedirect } from '../router/guards';
import { useAppDefinition } from '../router/definition';
import { isStandalone } from '../pwa/env';
import { hideSplash, showSplash } from '../pwa/splash';

/** B60: login'dan keyin yuklanish ekrani kamida shuncha (bosh sahifa ma'lumoti ham ulguradi). */
const AFTER_LOGIN_SPLASH_MS = 1400;

/**
 * Avtomatik fokus faqat sichqoncha/trackpad'da: telefonda klaviatura darhol ochilib sahifani
 * yopadi va birinchi chizishda majburiy layout beradi (docs/15 §C).
 */
const FINE_POINTER =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(pointer: fine)').matches;

type Mode = 'phone' | 'login';
const MODE_KEY = 'barff.loginMode';

function initialMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'login' ? 'login' : 'phone';
  } catch {
    return 'phone';
  }
}

/**
 * /login (docs/06 "Umumiy"): logo, telefon (+998 maska) yoki login (telefonsiz xodim — admin
 * beradi), parol, "Kirish". Oxirgi tanlangan usul eslab qolinadi.
 */
export function LoginPage() {
  const { t } = useTranslation();
  const app = useAppInfo();
  const def = useAppDefinition();
  const appId = app.id;
  return (
    <AuthLayout
      appName={app.name}
      appIcon={def.icon}
      tagline={def.tagline}
      title={t('auth.title')}
      subtitle={t('auth.subtitle')}
      footer={
        <div className="flex flex-col items-center gap-2 text-center text-3">
          {appId === 'admin' ? (
            // B61: admin parolini pochta orqali tiklaydi; xodimlarnikini admin tiklaydi.
            <Link
              to="/forgot-password"
              className="inline-flex min-h-11 items-center font-semibold text-primary underline-offset-2 hover:underline"
            >
              {t('auth.forgotLink')}
            </Link>
          ) : (
            <p>{t('auth.forgot')}</p>
          )}
          {isStandalone() ? null : (
            <Link
              to="/install"
              className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary underline-offset-2 hover:underline"
            >
              <Download aria-hidden className="size-4" />
              {t('pwa.link')}
            </Link>
          )}
        </div>
      }
    >
      {isAccessCodeApp(appId) ? (
        <AccessGate app={appId}>
          {(deviceToken, resetDevice) => (
            <LoginForm deviceToken={deviceToken} onResetDevice={resetDevice} />
          )}
        </AccessGate>
      ) : (
        <LoginForm />
      )}
    </AuthLayout>
  );
}

function LoginForm({
  deviceToken,
  onResetDevice,
}: {
  deviceToken?: string | undefined;
  onResetDevice?: () => void;
}) {
  const { t } = useTranslation();
  const session = useSession();
  const app = useAppInfo();
  const navigate = useNavigate();
  const search: { redirect?: string } = useSearch({ strict: false });
  const [mode, setMode] = useState<Mode>(initialMode);
  const [phone, setPhone] = useState('');
  const [loginName, setLoginName] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ ident?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  // B60: har bir xatoda xabar qayta "silkinadi" (key o'zgaradi).
  const [errorTick, setErrorTick] = useState(0);
  const [deviceDenied, setDeviceDenied] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setDeviceDenied(false);
    const ident = mode === 'phone' ? toE164UzPhone(phone) : loginName.trim();
    const next: typeof errors = {};
    if (!ident) next.ident = t(mode === 'phone' ? 'auth.phoneRequired' : 'auth.loginRequired');
    else if (mode === 'login' && !parseLoginIdentifier(ident)) next.ident = t('auth.invalid');
    if (!password) next.password = t('auth.passwordRequired');
    setErrors(next);
    if (!ident || Object.keys(next).length > 0) return;
    setSubmitting(true);
    try {
      const user = await session.login({
        login: ident,
        password,
        app: app.id,
        ...(deviceToken ? { deviceToken } : {}),
      });
      // B60: server rad etadi; eski server bo'lsa ham — boshqa ilova hisobi oshkor qilinmaydi.
      if (!canUseApp(app.id, user.role)) {
        await session.logout();
        setFormError(t('auth.invalid'));
        setErrorTick((n) => n + 1);
        return;
      }
      // B60: ilova oynasi ochilguncha — ilovaning o'z yuklanish ekrani.
      showSplash();
      try {
        if (user.mustChangePassword) await navigate({ to: '/change-password' });
        else await navigate({ href: safeRedirect(search.redirect), replace: true });
      } finally {
        hideSplash(AFTER_LOGIN_SPLASH_MS);
      }
    } catch (err) {
      if (err instanceof ApiRequestError && err.code === ErrorCode.DEVICE_NOT_VERIFIED) {
        setDeviceDenied(true);
      }
      setFormError(errorMessage(t, err));
      setErrorTick((n) => n + 1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4">
      <SegmentedControl
        aria-label={t('auth.mode')}
        fullWidth
        value={mode}
        onValueChange={(v) => {
          const m: Mode = v === 'login' ? 'login' : 'phone';
          setMode(m);
          setErrors({});
          try {
            localStorage.setItem(MODE_KEY, m);
          } catch {
            // private rejim — eslab qolinmaydi
          }
        }}
        items={[
          { value: 'phone', label: t('auth.modePhone') },
          { value: 'login', label: t('auth.modeLogin') },
        ]}
      />
      {mode === 'phone' ? (
        <PhoneInput
          key="phone"
          label={t('auth.phone')}
          name="phone"
          value={phone}
          onValueChange={(formatted) => {
            setPhone(formatted);
          }}
          error={errors.ident}
          autoComplete="username"
          autoFocus={FINE_POINTER}
          required
        />
      ) : (
        <Input
          key="login"
          label={t('auth.login')}
          name="login"
          value={loginName}
          onChange={(e) => {
            setLoginName(e.target.value);
          }}
          error={errors.ident}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={32}
          autoFocus={FINE_POINTER}
          required
        />
      )}
      <PasswordInput
        label={t('auth.password')}
        showLabel={t('auth.showPassword')}
        hideLabel={t('auth.hidePassword')}
        autoComplete="current-password"
        required
        name="password"
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
        }}
        error={errors.password}
      />
      {formError ? (
        <p
          key={errorTick}
          role="alert"
          className="rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger motion-safe:animate-shake"
        >
          {formError}
        </p>
      ) : null}
      {deviceDenied && onResetDevice ? (
        <Button type="button" variant="secondary" fullWidth onClick={onResetDevice}>
          {t('access.otherUser')}
        </Button>
      ) : null}
      <Button type="submit" size="lg" fullWidth loading={submitting} className="mt-1">
        {t('auth.submit')}
      </Button>
    </form>
  );
}
