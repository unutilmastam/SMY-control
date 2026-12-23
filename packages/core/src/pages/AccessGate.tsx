import {
  ACCESS_CODE_APPS,
  ErrorCode,
  toE164UzPhone,
  type AccessCodeApp,
  type AppId,
} from '@smy/shared';
import { Button, CodeInput, ErrorState, Input, PhoneInput, Skeleton, SkeletonGroup } from '@smy/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, LockKeyhole, RefreshCw, ShieldAlert } from 'lucide-react';
import { useState, type ReactNode, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiRequestError } from '../api/errors';
import { errorMessage } from '../api/messages';
import {
  forgetDevice,
  loadDevice,
  sendDeviceAppeal,
  unlockDevice,
  type DeviceState,
} from '../auth/device';

export function isAccessCodeApp(id: AppId): id is AccessCodeApp {
  return (ACCESS_CODE_APPS as readonly string[]).includes(id);
}

const deviceKey = (app: AccessCodeApp) => ['device', app] as const;

export interface AccessGateProps {
  app: AccessCodeApp;
  /** Qurilma tasdiqlangan (yoki talab yo'q) — login oynasi. */
  children: (deviceToken: string | undefined, resetDevice: () => void) => ReactNode;
}

/**
 * B25 (R17–R18): Agent / Ombor / Kuryer ilovasida login'dan OLDIN admin bergan maxfiy kod.
 * 3 xato — blok oynasi (adminga murojaat), admin ochgach yana kod oynasi.
 */
export function AccessGate({ app, children }: AccessGateProps) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: deviceKey(app),
    queryFn: () => loadDevice(app),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
    // Blokda: admin ochganini o'zi sezadi.
    refetchInterval: (query) => (query.state.data?.status === 'BLOCKED' ? 20_000 : false),
    refetchOnWindowFocus: (query) => query.state.data?.status === 'BLOCKED',
  });

  const set = (d: DeviceState) => {
    qc.setQueryData(deviceKey(app), d);
  };
  const reset = () => {
    forgetDevice(app);
    void qc.invalidateQueries({ queryKey: deviceKey(app) });
  };

  if (q.isPending) {
    return (
      <SkeletonGroup className="flex flex-col gap-4">
        <Skeleton className="h-11 w-3/4" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-12 w-full" />
      </SkeletonGroup>
    );
  }
  if (q.isError) {
    return (
      <ErrorState
        className="py-4"
        description={errorMessage(t, q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
      />
    );
  }
  const d = q.data;
  if (!d.required || d.status === 'ACTIVE')
    return <>{children(d.required ? d.token : undefined, reset)}</>;
  if (d.status === 'BLOCKED')
    return (
      <BlockedView
        device={d}
        onChange={set}
        onRecheck={() => void q.refetch()}
        checking={q.isFetching}
      />
    );
  return <CodeView device={d} onChange={set} />;
}

function CodeView({
  device,
  onChange,
}: {
  device: DeviceState;
  onChange: (d: DeviceState) => void;
}) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (value: string) => {
    if (busy) return;
    if (!/^\d{5}$/.test(value)) {
      setError(t('access.codeRequired'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const st = await unlockDevice(device.token, value);
      onChange({ ...st, token: device.token });
    } catch (e) {
      setCode('');
      if (e instanceof ApiRequestError && e.code === ErrorCode.DEVICE_BLOCKED) {
        onChange({ ...device, status: 'BLOCKED', attemptsLeft: 0 });
        return;
      }
      if (e instanceof ApiRequestError && e.code === ErrorCode.ACCESS_CODE_INVALID) {
        const left = (e.details as { attemptsLeft?: unknown } | undefined)?.attemptsLeft;
        const n = typeof left === 'number' ? left : device.attemptsLeft - 1;
        onChange({ ...device, attemptsLeft: n });
        setError(t('access.wrong', { count: n }));
        return;
      }
      setError(errorMessage(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        void submit(code);
      }}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
          <LockKeyhole className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="font-heading text-lg font-semibold">{t('access.title')}</h2>
          <p className="mt-0.5 text-sm text-2">{t('access.text')}</p>
        </div>
      </div>
      <CodeInput
        label={t('access.label')}
        value={code}
        onValueChange={(v) => {
          setCode(v);
          if (error) setError(null);
        }}
        onComplete={(v) => void submit(v)}
        error={error}
        disabled={busy}
      />
      {device.attemptsLeft < 3 && !error ? (
        <p className="text-sm text-warning">{t('access.left', { count: device.attemptsLeft })}</p>
      ) : null}
      <Button type="submit" size="lg" fullWidth loading={busy}>
        {t('access.submit')}
      </Button>
    </form>
  );
}

function BlockedView({
  device,
  onChange,
  onRecheck,
  checking,
}: {
  device: DeviceState;
  onChange: (d: DeviceState) => void;
  onRecheck: () => void;
  checking: boolean;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (name.trim().length < 2) {
      setError(t('access.nameRequired'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const e164 = toE164UzPhone(phone);
      const st = await sendDeviceAppeal({
        deviceToken: device.token,
        fullName: name.trim(),
        ...(e164 ? { phone: e164 } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      onChange({ ...st, token: device.token });
    } catch (e) {
      setError(errorMessage(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5" role="alert">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-danger-soft text-danger">
          <ShieldAlert className="size-8" aria-hidden />
        </span>
        <h2 className="font-heading text-lg font-semibold">{t('access.blockedTitle')}</h2>
        <p className="text-sm text-2">{t('access.blockedText')}</p>
      </div>
      {device.appealSent ? (
        <p className="flex items-center gap-2 rounded-md bg-success-soft px-3.5 py-3 text-sm font-medium text-success">
          <CheckCircle2 className="size-5 shrink-0" aria-hidden />
          {t('access.appealSent')}
        </p>
      ) : (
        <form
          noValidate
          className="flex flex-col gap-3"
          onSubmit={(e: SubmitEvent<HTMLFormElement>) => {
            e.preventDefault();
            void send();
          }}
        >
          <Input
            label={t('access.name')}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
            }}
            autoComplete="name"
            maxLength={120}
            required
          />
          <PhoneInput
            label={t('access.phone')}
            value={phone}
            onValueChange={(v) => {
              setPhone(v);
            }}
            autoComplete="tel"
          />
          <Input
            label={t('access.note')}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
            }}
            maxLength={300}
          />
          {error ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          ) : null}
          <Button type="submit" fullWidth loading={busy}>
            {t('access.appeal')}
          </Button>
        </form>
      )}
      <Button
        variant="secondary"
        fullWidth
        loading={checking}
        iconLeft={<RefreshCw className="size-4.5" aria-hidden />}
        onClick={onRecheck}
      >
        {t('access.recheck')}
      </Button>
    </div>
  );
}
