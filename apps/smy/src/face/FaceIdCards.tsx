import { errorMessage, formatTashkentDate, useSession } from '@smy/core';
import {
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  IconButton,
  Skeleton,
  Switch,
  toast,
} from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ScanFace, Smartphone, Trash2, Volume2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  faceIdAsked,
  faceIdOnDevice,
  faceIdSupported,
  isCancel,
  passkeysQuery,
  prepareFaceIdRegister,
  registerFaceId,
  removePasskey,
  setFaceIdAsked,
  setFaceIdOnDevice,
} from './passkey';
import { setSoundOn, soundOn, sfxGranted, unlockAudio } from './sfx';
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

/** B98/B99: bosh sahifada bir marta — "Face ID yoqilsinmi?" (parol bilan kirgandan keyin). */
export function FaceIdPrompt() {
  const { t } = useTranslation();
  const session = useSession();
  const supported = useFaceSupport();
  const [hidden, setHidden] = useState(() => faceIdOnDevice() || faceIdAsked());
  const reg = useRegister(() => {
    setFaceIdAsked();
    setHidden(true);
  });
  useEffect(() => {
    if (supported && !hidden) void prepareFaceIdRegister(session).catch(() => undefined);
  }, [supported, hidden, session]);
  if (hidden || !supported) return null;
  const dismiss = () => {
    setFaceIdAsked();
    setHidden(true);
  };
  return (
    <section className="relative flex items-start gap-4 rounded-2xl border border-(--smy-neon-line) bg-(--smy-neon-soft) p-4 pr-12">
      <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl border border-(--smy-neon-line) bg-(--bg) text-(--smy-neon) [&_svg]:size-6">
        <ScanFace aria-hidden />
      </span>
      <div className="flex min-w-0 flex-col gap-2">
        <h2 className="font-semibold text-1">{t('smy.ui.enableTitle')}</h2>
        <p className="text-sm text-2">{t('smy.ui.enableText')}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            loading={reg.isPending}
            iconLeft={<ScanFace aria-hidden />}
            onClick={() => {
              reg.mutate();
            }}
          >
            {t('smy.ui.enable')}
          </Button>
          <Button size="sm" variant="ghost" onClick={dismiss}>
            {t('smy.ui.later')}
          </Button>
        </div>
      </div>
      <IconButton
        label={t('smy.ui.later')}
        variant="ghost"
        className="absolute top-2 right-2"
        icon={<X aria-hidden />}
        onClick={dismiss}
      />
    </section>
  );
}

/** B98: Sozlamalar → Face ID: qurilmalar ro'yxati, qo'shish, o'chirish. */
export function FaceIdSettings() {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const supported = useFaceSupport();
  const list = useQuery(passkeysQuery(session));
  const reg = useRegister();
  const [removing, setRemoving] = useState<string | null>(null);
  const [sound, setSound] = useState(soundOn);

  useEffect(() => {
    if (supported) void prepareFaceIdRegister(session).catch(() => undefined);
  }, [supported, session]);

  return (
    <Card padding="lg" className="smy-card flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-(--border-strong) bg-(--surface-2) text-(--smy-neon) [&_svg]:size-5">
          <ScanFace aria-hidden />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-lg font-semibold text-1">{t('smy.ui.faceTitle')}</h2>
          <p className="text-sm text-3">{t('smy.ui.faceHint')}</p>
        </div>
      </div>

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
        <ul className="flex flex-col gap-2">
          {list.data.items.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-3 rounded-xl border border-(--border) bg-surface-2 px-3 py-2.5"
            >
              <Smartphone aria-hidden className="size-5 shrink-0 text-(--smy-neon)" />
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

      <label className="flex min-h-11 items-center gap-3 rounded-xl border border-(--border) bg-surface-2 px-3 py-2.5">
        <Volume2 aria-hidden className="size-5 shrink-0 text-(--smy-neon)" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-medium text-1">{t('smy.ui.con.sound')}</span>
          <span className="text-xs text-3">{t('smy.ui.con.soundHint')}</span>
        </span>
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
      </label>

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
          // Oxirgi qurilma o'chsa — kirish oynasida Face ID tugmasi ko'rinmasin.
          if (left <= 0) setFaceIdOnDevice(false);
          setRemoving(null);
          await qc.invalidateQueries({ queryKey: ['vendor', 'passkeys'] });
        }}
      />
    </Card>
  );
}
