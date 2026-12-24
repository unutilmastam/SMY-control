import { errorMessage, http, useSession } from '@smy/core';
import { Link } from '@tanstack/react-router';
import {
  authTokenResponseSchema,
  parseLoginIdentifier,
  toE164UzPhone,
  type AuthTokenResponse,
} from '@smy/shared';
import { Button, Input, PasswordInput, PhoneInput } from '@smy/ui';
import { KeyRound, Lock, ScanFace, Server, ShieldCheck } from 'lucide-react';
import { SmyLogo } from '../brand/SmyLogo';
import { useEffect, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { lockStore } from '../face/lock';
import { faceIdOnDevice, faceIdSupported } from '../face/passkey';
import { SecureAccess } from '../face/SecureAccess';
import { sfxGranted, unlockAudio } from '../face/sfx';
import '../smy.css';

type Mode = 'phone' | 'login';

/** Chap qora panel: himoya belgilari (haqiqiy holat — TLS, server, qurilma). */
function TrustList({ dark }: { dark?: boolean }) {
  const { t } = useTranslation();
  const items = [
    { icon: <ShieldCheck aria-hidden />, text: t('smy.ui.con.bootTls') },
    {
      icon: <Server aria-hidden />,
      text: t('smy.ui.con.bootServer', { host: window.location.host }),
    },
    { icon: <KeyRound aria-hidden />, text: t('smy.ui.con.onlyStaff') },
  ];
  return (
    <ul className="flex flex-col gap-3">
      {items.map((it) => (
        <li key={it.text} className="flex items-center gap-3 text-sm">
          <span
            className={
              dark
                ? 'inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-(--smy-ink-2) text-(--smy-neon) [&_svg]:size-[18px]'
                : 'inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-(--smy-neon-soft) text-(--smy-neon) [&_svg]:size-[18px]'
            }
          >
            {it.icon}
          </span>
          <span className={dark ? 'text-(--smy-ink-muted)' : 'text-2'}>{it.text}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * B108: SMY Control kirish oynasi — Premium Corporate (kompyuterda chapda qora brend paneli,
 * o'ngda oq forma). Shu qurilmada Face ID yoqilgan bo'lsa, skaner avtomatik ishga tushadi.
 */
export function SmyLoginPage() {
  const { t } = useTranslation();
  const session = useSession();
  const [view, setView] = useState<'face' | 'form'>(() => (faceIdOnDevice() ? 'face' : 'form'));
  const [faceReady, setFaceReady] = useState(false);
  const [mode, setMode] = useState<Mode>('phone');
  const [phone, setPhone] = useState('');
  const [loginName, setLoginName] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ ident?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [errorTick, setErrorTick] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let alive = true;
    if (faceIdOnDevice()) {
      void faceIdSupported().then((ok) => {
        if (!alive) return;
        setFaceReady(ok);
        if (!ok) setView('form');
      });
    }
    return () => {
      alive = false;
    };
  }, []);

  /** Hozirgina kirgan foydalanuvchi qulf ekranini qayta ko'rmaydi. */
  const enter = (res: AuthTokenResponse) => {
    lockStore.unlock();
    session.apply(res);
  };

  const onSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    unlockAudio();
    setFormError(null);
    const ident = mode === 'phone' ? toE164UzPhone(phone) : loginName.trim();
    const next: typeof errors = {};
    if (!ident) next.ident = t(mode === 'phone' ? 'auth.phoneRequired' : 'auth.loginRequired');
    else if (mode === 'login' && !parseLoginIdentifier(ident)) next.ident = t('auth.invalid');
    if (!password) next.password = t('auth.passwordRequired');
    setErrors(next);
    if (!ident || Object.keys(next).length > 0) return;
    setSubmitting(true);
    try {
      const res = await http('/auth/login', authTokenResponseSchema, {
        method: 'POST',
        body: { login: ident, password, app: 'smy' },
      });
      if (res.user.role !== 'VENDOR') {
        setFormError(t('auth.invalid'));
        setErrorTick((n) => n + 1);
        return;
      }
      sfxGranted();
      enter(res);
    } catch (err) {
      setFormError(errorMessage(t, err));
      setErrorTick((n) => n + 1);
    } finally {
      setSubmitting(false);
    }
  };

  if (view === 'face') {
    return (
      <SecureAccess
        title="SMY Control"
        subtitle={t('smy.ui.con.privacy')}
        onGranted={enter}
        onPassword={() => {
          setView('form');
        }}
      />
    );
  }

  return (
    <main className="flex min-h-dvh overflow-x-clip bg-(--bg)">
      <aside className="relative hidden w-[44%] max-w-xl flex-col justify-between overflow-hidden bg-(--smy-ink) p-12 text-(--smy-ink-fg) lg:flex">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full bg-(--smy-neon) opacity-25 blur-3xl"
        />
        <div className="relative flex items-center gap-3">
          <SmyLogo className="size-12" />
          <span className="text-lg font-extrabold tracking-[0.02em]">SMY CONTROL</span>
        </div>
        <div className="relative flex flex-col gap-5">
          <h2 className="text-4xl leading-tight font-bold">{t('smy.s3.login.hero')}</h2>
          <p className="text-base text-(--smy-ink-muted)">{t('smy.ui.pro.slogan')}</p>
        </div>
        <div className="relative">
          <TrustList dark />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 justify-center px-5 pt-[max(env(safe-area-inset-top),1.5rem)] pb-[max(env(safe-area-inset-bottom),1.25rem)] lg:items-center">
        <div className="smy-rise flex w-full max-w-sm min-w-0 flex-col gap-6">
          <header className="flex flex-col items-center gap-4 pt-6 text-center lg:items-start lg:pt-0 lg:text-left">
            <SmyLogo className="size-20 lg:hidden" />
            <div className="flex flex-col gap-1.5">
              <h1 className="text-3xl font-bold tracking-tight text-1">SMY Control</h1>
              <p className="text-sm text-3">{t('smy.ui.loginTitle')}</p>
            </div>
          </header>

          <section className="smy-card flex flex-col gap-4 p-5 sm:p-6">
            <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4">
              {mode === 'phone' ? (
                <PhoneInput
                  key="phone"
                  label={t('auth.phone')}
                  name="phone"
                  value={phone}
                  onValueChange={setPhone}
                  error={errors.ident}
                  autoComplete="username webauthn"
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
                  autoComplete="username webauthn"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={32}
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
                  className="rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger motion-safe:animate-shake"
                >
                  {formError}
                </p>
              ) : null}
              <Button
                type="submit"
                size="lg"
                fullWidth
                loading={submitting}
                iconLeft={<Lock aria-hidden />}
              >
                {t('smy.ui.submit')}
              </Button>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center px-1 text-sm font-semibold text-(--link) underline-offset-2 hover:underline"
                  onClick={() => {
                    setMode((m) => (m === 'phone' ? 'login' : 'phone'));
                    setErrors({});
                  }}
                >
                  {mode === 'phone' ? t('smy.s3.login.byLogin') : t('smy.s3.login.byPhone')}
                </button>
                <Link
                  to="/forgot-password"
                  className="inline-flex min-h-11 items-center px-1 text-sm font-semibold text-(--link) underline-offset-2 hover:underline"
                >
                  {t('smy.s3.login.forgot')}
                </Link>
              </div>
            </form>
          </section>

          {faceReady ? (
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                setView('face');
              }}
              className="flex h-14 items-center justify-center gap-2.5 rounded-2xl bg-(--smy-ink) text-base font-semibold text-(--smy-ink-fg) shadow-md transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary)"
            >
              <ScanFace aria-hidden className="size-6 text-(--smy-neon)" />
              {t('smy.ui.faceId')}
            </button>
          ) : null}

          <div className="lg:hidden">
            <TrustList />
          </div>

          <p className="mt-auto flex items-center justify-center gap-2 text-xs text-3">
            <Lock aria-hidden className="size-3.5" />
            {t('smy.ui.secure')}
          </p>
        </div>
      </div>
    </main>
  );
}
