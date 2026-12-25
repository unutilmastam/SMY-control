import { errorMessage, formatTashkentDate, useSession } from '@smy/core';
import {
  Button,
  ConfirmDialog,
  ErrorState,
  IconButton,
  ListButtonRow,
  ListGroup,
  ListRow,
  Sheet,
  Skeleton,
  Switch,
  toast,
} from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Grid3x3, ScanFace, Smartphone, Trash2, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  faceIdSupported,
  isCancel,
  passkeysQuery,
  prepareFaceIdRegister,
  registerFaceId,
  removePasskey,
  setFaceIdOnDevice,
} from './passkey';
import { Keypad, PinDots, type UnlockState } from './PinPad';
import { PIN_LENGTH, clearPin, hasPin, setPin } from './pin';
import { setSoundOn, soundOn, sfxDenied, sfxGranted, sfxTap, unlockAudio } from './sfx';
import '../smy.css';

/** Qurilma Face ID'ni qo'llaydimi (null — hali tekshirilmoqda). */
function useFaceSupport(): boolean | null {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    void faceIdSupported().then((v) => {
      if (alive) setOk(v);
    });
    return () => {
      alive = false;
    };
  }, []);
  return ok;
}

function useRegister(onDone?: () => void) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => registerFaceId(session),
    onSuccess: () => {
      toast.success(t('smy.ui.enabled'));
      void qc.invalidateQueries({ queryKey: ['vendor', 'passkeys'] });
      onDone?.();
    },
    onError: (e) => {
      if (!isCancel(e)) toast.error(errorMessage(t, e));
      void prepareFaceIdRegister(session).catch(() => undefined);
    },
  });
}

/** S5: PIN-kod o'rnatish / almashtirish (ikki marta kiritiladi) yoki o'chirish. */
function PinSheet({
  open,
  onOpenChange,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t('smy.s5.pinTitle')}>
      {open ? <PinFlow onOpenChange={onOpenChange} onChanged={onChanged} /> : null}
    </Sheet>
  );
}

function PinFlow({
  onOpenChange,
  onChanged,
}: {
  onOpenChange: (o: boolean) => void;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const [step, setStep] = useState<'menu' | 'new' | 'confirm'>(() => (hasPin() ? 'menu' : 'new'));
  const [first, setFirst] = useState('');
  const [pin, setPinValue] = useState('');
  const [state, setState] = useState<UnlockState>('idle');
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);

  const complete = async (value: string) => {
    if (step === 'new') {
      setFirst(value);
      setTimeout(() => {
        setPinValue('');
        setStep('confirm');
      }, 180);
      return;
    }
    if (value !== first) {
      setState('bad');
      sfxDenied();
      setMsg(t('smy.s5.pinMismatch'));
      setTimeout(() => {
        setPinValue('');
        setFirst('');
        setState('idle');
        setStep('new');
      }, 700);
      return;
    }
    await setPin(value);
    setState('ok');
    sfxGranted();
    toast.success(t('smy.s5.pinSaved'));
    onChanged();
    setTimeout(() => {
      onOpenChange(false);
    }, 500);
  };

  const digit = (d: string) => {
    if (state !== 'idle') return;
    unlockAudio();
    sfxTap();
    setMsg(null);
    const next = (pin + d).slice(0, PIN_LENGTH);
    setPinValue(next);
    if (next.length === PIN_LENGTH) void complete(next);
  };

  return (
    <>
      {step === 'menu' ? (
        <div className="flex flex-col gap-3 pb-2">
          <p className="text-sm text-3">{t('smy.s5.pinOnHint')}</p>
          <Button
            fullWidth
            onClick={() => {
              setStep('new');
            }}
          >
            {t('smy.s5.pinChange')}
          </Button>
          <Button
            fullWidth
            variant="secondary"
            onClick={() => {
              setConfirmOff(true);
            }}
          >
            {t('smy.s5.pinRemove')}
          </Button>
          <ConfirmDialog
            open={confirmOff}
            onOpenChange={setConfirmOff}
            title={t('smy.s5.pinRemoveTitle')}
            description={t('smy.s5.pinRemoveText')}
            confirmLabel={t('smy.s5.pinRemove')}
            tone="danger"
            onConfirm={() => {
              clearPin();
              onChanged();
              setConfirmOff(false);
              onOpenChange(false);
              toast.success(t('smy.s5.pinRemoved'));
            }}
          />
        </div>
      ) : (
        <div className="flex flex-col items-center gap-6 pt-2 pb-4">
          <div className="flex flex-col items-center gap-1.5 text-center" aria-live="polite">
            <h3 className="text-lg font-semibold text-1">
              {step === 'new' ? t('smy.s5.pinNew') : t('smy.s5.pinRepeat')}
            </h3>
            <p className={msg ? 'min-h-5 text-sm text-danger' : 'min-h-5 text-sm text-3'}>
              {msg ?? t('smy.s5.pinNewHint')}
            </p>
          </div>
          <PinDots filled={pin.length} state={state} />
          <Keypad
            onDigit={digit}
            onBack={() => {
              setPinValue((p) => p.slice(0, -1));
            }}
            disabled={state === 'ok'}
          />
        </div>
      )}
    </>
  );
}

/** Face ID qurilmalari ro'yxati va qo'shish (Sozlamalar → Xavfsizlik → Face ID). */
function FacePanel({ supported }: { supported: boolean | null }) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const list = useQuery(passkeysQuery(session));
  const reg = useRegister();
  const [removing, setRemoving] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-4 pb-2">
      <p className="text-sm text-3">{t('smy.ui.faceHint')}</p>
      {list.isPending ? (
        <div className="flex flex-col gap-2" aria-busy>
          <Skeleton className="h-14 rounded-xl" />
          <Skeleton className="h-14 rounded-xl" />
        </div>
      ) : list.isError ? (
        <ErrorState
          title={t('smy.ui.loadError')}
          onRetry={() => void list.refetch()}
          retrying={list.isFetching}
        />
      ) : list.data.items.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl bg-surface-2 px-4 py-3 text-sm text-3">
          <Smartphone aria-hidden className="size-4.5 shrink-0" />
          {t('smy.ui.faceNone')}
        </p>
      ) : (
        <ul className="ui-list flex flex-col divide-y divide-(--divider) overflow-hidden rounded-xl border border-(--border) bg-surface">
          {list.data.items.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
              <Smartphone aria-hidden className="size-5 shrink-0 text-(--primary)" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold text-1">{p.label}</span>
                <span className="text-xs text-3">
                  {p.lastUsedAt
                    ? t('smy.ui.faceUsed', { date: formatTashkentDate(p.lastUsedAt) })
                    : t('smy.ui.faceAdded', { date: formatTashkentDate(p.createdAt) })}
                </span>
              </div>
              <IconButton
                label={t('smy.ui.faceRemove')}
                variant="ghost"
                icon={<Trash2 aria-hidden />}
                onClick={() => {
                  setRemoving(p.id);
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {supported === false ? (
        <p className="text-sm text-3">{t('smy.ui.faceUnsupported')}</p>
      ) : (
        <Button
          fullWidth
          loading={reg.isPending}
          disabled={supported === null}
          iconLeft={<ScanFace aria-hidden />}
          onClick={() => {
            reg.mutate();
          }}
        >
          {t('smy.ui.faceAdd')}
        </Button>
      )}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => {
          if (!o) setRemoving(null);
        }}
        title={t('smy.ui.faceRemoveTitle')}
        description={t('smy.ui.faceRemoveText')}
        confirmLabel={t('smy.ui.faceRemove')}
        tone="danger"
        onConfirm={async () => {
          if (!removing) return;
          try {
            await removePasskey(session, removing);
          } catch (e) {
            toast.error(errorMessage(t, e));
            throw e;
          }
          const left = (list.data?.items.length ?? 1) - 1;
          if (left <= 0) setFaceIdOnDevice(false);
          setRemoving(null);
          await qc.invalidateQueries({ queryKey: ['vendor', 'passkeys'] });
        }}
      />
    </div>
  );
}

/**
 * S5: Sozlamalar → Xavfsizlik — ixcham ro'yxat: PIN-kod, Face ID, ovozlar. Tafsilotlar pastdan
 * chiqadigan oynada (bosh sahifadagi katta Face ID kartasi olib tashlandi).
 */
export function FaceIdSettings() {
  const { t } = useTranslation();
  const session = useSession();
  const supported = useFaceSupport();
  const list = useQuery({ ...passkeysQuery(session), enabled: supported === true });
  const [pinOpen, setPinOpen] = useState(false);
  const [faceOpen, setFaceOpen] = useState(false);
  const [pinOn, setPinOn] = useState(hasPin);
  const [sound, setSound] = useState(soundOn);

  useEffect(() => {
    if (supported) void prepareFaceIdRegister(session).catch(() => undefined);
  }, [supported, session]);

  const faceCount = list.data?.items.length ?? 0;
  const chevron = <ChevronRight aria-hidden className="size-4.5" />;

  return (
    <>
      <ListGroup title={t('smy.s5.security')}>
        <ListButtonRow
          icon={<Grid3x3 aria-hidden />}
          iconTone="violet"
          title={t('smy.s5.pinTitle')}
          subtitle={pinOn ? t('smy.s5.pinOn') : t('smy.s5.pinOff')}
          trailing={chevron}
          onClick={() => {
            setPinOpen(true);
          }}
        />
        <ListButtonRow
          icon={<ScanFace aria-hidden />}
          iconTone="info"
          title={t('smy.ui.faceTitle')}
          subtitle={
            supported === false
              ? t('smy.s5.faceNo')
              : faceCount > 0
                ? t('smy.s5.faceCount', { n: faceCount })
                : t('smy.s5.pinOff')
          }
          trailing={chevron}
          onClick={() => {
            setFaceOpen(true);
          }}
        />
        <ListRow
          icon={<Volume2 aria-hidden />}
          iconTone="warning"
          title={t('smy.ui.con.sound')}
          subtitle={t('smy.ui.con.soundHint')}
          trailing={
            <Switch
              aria-label={t('smy.ui.con.sound')}
              checked={sound}
              onCheckedChange={(on) => {
                setSoundOn(on);
                setSound(on);
                if (on) {
                  unlockAudio();
                  sfxGranted();
                }
              }}
            />
          }
        />
      </ListGroup>
      <PinSheet
        open={pinOpen}
        onOpenChange={setPinOpen}
        onChanged={() => {
          setPinOn(hasPin());
        }}
      />
      <Sheet open={faceOpen} onOpenChange={setFaceOpen} title={t('smy.ui.faceTitle')}>
        {faceOpen ? <FacePanel supported={supported} /> : null}
      </Sheet>
    </>
  );
}
