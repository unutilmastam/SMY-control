import { errorMessage } from '@smy/core';
import type { AuthTokenResponse } from '@smy/shared';
import { cn } from '@smy/ui';
import { KeyRound } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SmyLogo } from '../brand/SmyLogo';
import { faceIdOnDevice, isCancel, loginWithFaceId, prepareFaceIdLogin } from './passkey';
import { FaceGlyph, Keypad, PinDots, ThemePill, UnlockRing, type UnlockState } from './PinPad';
import { PIN_LENGTH, hasPin, verifyPin } from './pin';
import { sfxDenied, sfxGranted, sfxTap, unlockAudio } from './sfx';

const wait = (ms: number) =>
  new Promise<void>((r) => {
    setTimeout(r, ms);
  });
const reduced = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Bosishsiz Face ID'ni Safari darhol rad etadi — bu xato emas, jim kutish holati. */
const GESTURE_BLOCK_MS = 700;

/**
 * S5: minimal qulf/kirish ekrani (videodagi uslub): halqa, PIN nuqtalari, raqam paneli, chapda
 * pastda Face ID. `lock` — sessiya bor, PIN yoki Face ID bilan ochiladi; `face` — kirish oynasida
 * faqat Face ID (sessiya yo'q). "Parol bilan kirish" — chiqish va login/parol oynasi.
 */
export function UnlockScreen({
  mode,
  onGranted,
  onPassword,
}: {
  mode: 'lock' | 'face';
  onGranted: (res: AuthTokenResponse | null) => void | Promise<void>;
  onPassword: () => void;
}) {
  const { t } = useTranslation();
  const usePin = mode === 'lock' && hasPin();
  const useFace = faceIdOnDevice();
  const [state, setState] = useState<UnlockState>('idle');
  const [pin, setPin] = useState('');
  const pinRef = useRef('');
  const [msg, setMsg] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const busy = useRef(false); // Face ID
  const pinBusy = useRef(false);

  const finish = useCallback(
    async (res: AuthTokenResponse | null) => {
      setState('ok');
      sfxGranted();
      await wait(reduced() ? 120 : 700);
      setLeaving(true);
      await wait(reduced() ? 0 : 320);
      await onGranted(res);
    },
    [onGranted],
  );

  const runFace = useCallback(
    async (fromTap: boolean) => {
      if (busy.current) return;
      busy.current = true;
      if (fromTap) unlockAudio();
      setMsg(null);
      setState('busy');
      const started = performance.now();
      try {
        const res = await loginWithFaceId();
        await finish(res);
      } catch (e) {
        if (!fromTap && isCancel(e) && performance.now() - started < GESTURE_BLOCK_MS) {
          setState('idle');
        } else if (isCancel(e)) {
          setState('idle');
          setMsg(t('smy.ui.faceCancel'));
        } else {
          setState('bad');
          sfxDenied();
          setMsg(errorMessage(t, e));
          setTimeout(() => {
            setState('idle');
          }, 900);
        }
        void prepareFaceIdLogin().catch(() => undefined);
      } finally {
        busy.current = false;
      }
    },
    [finish, t],
  );

  const submitPin = useCallback(
    async (value: string) => {
      pinBusy.current = true;
      setState('busy');
      const r = await verifyPin(value);
      if (r.result === 'ok') {
        pinBusy.current = false;
        await finish(null);
        return;
      }
      setState('bad');
      sfxDenied();
      if (r.result === 'locked') {
        setMsg(t('smy.s5.pinLocked'));
        await wait(1400);
        pinBusy.current = false;
        onPassword();
        return;
      }
      setMsg(t('smy.s5.pinWrong', { n: r.left }));
      await wait(650);
      pinRef.current = '';
      setPin('');
      setState('idle');
      pinBusy.current = false;
    },
    [finish, onPassword, t],
  );

  const digit = useCallback(
    (d: string) => {
      if (pinBusy.current || state === 'ok') return;
      unlockAudio();
      sfxTap();
      setMsg(null);
      // Yon ta'sir (submit) setState ichida emas — StrictMode'da ikki marta chaqirilmasin.
      if (pinRef.current.length >= PIN_LENGTH) return;
      const next = pinRef.current + d;
      pinRef.current = next;
      setPin(next);
      if (next.length === PIN_LENGTH) void submitPin(next);
    },
    [state, submitPin],
  );
  const back = useCallback(() => {
    if (pinBusy.current) return;
    pinRef.current = pinRef.current.slice(0, -1);
    setPin(pinRef.current);
  }, []);

  // Kompyuter klaviaturasi: raqamlar va Backspace.
  useEffect(() => {
    if (!usePin) return;
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) digit(e.key);
      else if (e.key === 'Backspace') back();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [usePin, digit, back]);

  // Face ID o'rnatilgan bo'lsa — ochilishi bilan bir marta so'raladi.
  useEffect(() => {
    if (!useFace) return;
    let alive = true;
    void prepareFaceIdLogin()
      .then(() => {
        if (alive) void runFace(false);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
    // Faqat ochilganda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const title =
    state === 'ok' ? t('smy.s5.unlocked') : usePin ? t('smy.s5.enterPin') : t('smy.s5.faceTitle');
  const subtitle = msg ?? (usePin ? t('smy.s5.pinHint') : t('smy.s5.faceHint'));

  const faceKey = useFace ? (
    <button
      type="button"
      className="u-key u-key-accent"
      aria-label={t('smy.ui.faceId')}
      disabled={state === 'ok'}
      onClick={() => void runFace(true)}
    >
      <FaceGlyph className="size-8" />
    </button>
  ) : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('smy.s5.lockLabel')}
      className={cn(
        'u-screen fixed inset-0 z-50 flex justify-center overflow-y-auto',
        leaving && 'smy-exit',
      )}
    >
      <div className="flex min-h-full w-full max-w-sm flex-col px-6 pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)]">
        <header className="flex items-center justify-between pt-2">
          <span className="flex items-center gap-2.5">
            <SmyLogo className="size-9" />
            <span className="text-[15px] font-bold tracking-tight text-1">SMY Control</span>
          </span>
          <ThemePill />
        </header>

        <div className="flex flex-1 flex-col items-center justify-center gap-6 py-6">
          <UnlockRing state={state} icon={usePin ? undefined : <FaceGlyph className="size-12" />} />
          <div className="flex flex-col items-center gap-1.5 text-center" aria-live="polite">
            <h1 className="text-2xl font-bold text-1">{title}</h1>
            <p
              className={cn(
                'min-h-5 max-w-72 text-sm',
                msg && state !== 'ok' ? 'text-danger' : 'text-3',
              )}
            >
              {subtitle}
            </p>
          </div>
          {usePin ? <PinDots filled={pin.length} state={state} /> : null}
        </div>

        <div className="flex flex-col items-center gap-6">
          {usePin ? (
            <Keypad onDigit={digit} onBack={back} left={faceKey} disabled={state === 'ok'} />
          ) : useFace ? (
            <button
              type="button"
              className="u-key u-key-accent !size-20"
              aria-label={t('smy.ui.faceId')}
              disabled={state === 'ok' || state === 'busy'}
              onClick={() => void runFace(true)}
            >
              <FaceGlyph className="size-10" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onPassword}
            disabled={state === 'ok'}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-(--primary) focus-visible:outline-2 focus-visible:outline-(--primary) disabled:opacity-50"
          >
            <KeyRound aria-hidden className="size-4" />
            {t('smy.ui.con.passwordLogin')}
          </button>
        </div>
      </div>
    </div>
  );
}
