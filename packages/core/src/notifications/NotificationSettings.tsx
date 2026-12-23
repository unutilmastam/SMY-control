import type { MeTelegramLink } from '@smy/shared';
import {
  Button,
  buttonClass,
  ConfirmDialog,
  ListButtonRow,
  ListGroup,
  ListRow,
  Switch,
  toast,
  Icon,
} from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/messages';
import { useAuth } from '../auth/context';
import {
  createTelegramLink,
  currentPushSubscription,
  disablePush,
  enablePush,
  ME_TELEGRAM_KEY,
  meTelegramQuery,
  PushError,
  pushSupport,
  unlinkTelegram,
} from './api';

function PushRow() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const support = pushSupport();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void currentPushSubscription()
      .then((s) => {
        if (alive) setOn(s !== null);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const toggle = async (next: boolean) => {
    setBusy(true);
    try {
      if (next) {
        await enablePush(session);
        toast.success(t('notify.pushEnabled'));
      } else {
        await disablePush(session);
        toast.success(t('notify.pushDisabled'));
      }
      setOn(next);
    } catch (e) {
      if (e instanceof PushError) toast.error(t(`notify.pushError.${e.code}`));
      else toast.error(errorMessage(t, e));
    } finally {
      setBusy(false);
    }
  };

  let subtitle: string;
  if (support === 'ios-install') subtitle = t('notify.pushIosInstall');
  else if (support === 'unsupported') subtitle = t('notify.pushError.unsupported');
  else subtitle = on ? t('notify.pushOn') : t('notify.pushOff');

  return (
    <ListRow
      icon={<Icon.SetPush />}
      iconTone="primary"
      title={t('notify.push')}
      subtitle={subtitle}
      trailing={
        <Switch
          aria-label={t('notify.push')}
          checked={on}
          disabled={busy || support !== 'ok'}
          onCheckedChange={(v) => void toggle(v)}
        />
      }
    />
  );
}

function TelegramRow() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const qc = useQueryClient();
  const me = useQuery(meTelegramQuery(session));
  const [link, setLink] = useState<MeTelegramLink | null>(null);
  const [unlinkOpen, setUnlinkOpen] = useState(false);

  const create = useMutation({
    mutationFn: () => createTelegramLink(session),
    onSuccess: setLink,
    onError: (e) => {
      toast.error(errorMessage(t, e));
    },
  });

  if (me.isPending) {
    return (
      <ListRow
        icon={<Icon.SetTelegram />}
        iconTone="sky"
        title="Telegram"
        subtitle={t('common.loading')}
      />
    );
  }
  if (me.isError) {
    return (
      <ListButtonRow
        icon={<Icon.SetTelegram />}
        iconTone="sky"
        title="Telegram"
        subtitle={t('notify.tgLoadError')}
        trailing={<span className="text-sm text-primary">{t('common.retry')}</span>}
        onClick={() => void me.refetch()}
      />
    );
  }
  const data = me.data;
  if (!data.available) {
    return (
      <ListRow
        icon={<Icon.SetTelegram />}
        iconTone="sky"
        title="Telegram"
        subtitle={t('notify.tgNotAvailable')}
      />
    );
  }
  if (data.connected) {
    return (
      <>
        <ListRow
          icon={<Icon.SetTelegram />}
          iconTone="sky"
          title="Telegram"
          subtitle={data.username ? `@${data.username}` : t('notify.tgConnected')}
          trailing={
            <Button
              size="sm"
              variant="ghost"
              className="text-danger"
              onClick={() => {
                setUnlinkOpen(true);
              }}
            >
              {t('notify.tgUnlink')}
            </Button>
          }
        />
        <ConfirmDialog
          open={unlinkOpen}
          onOpenChange={setUnlinkOpen}
          title={t('notify.tgUnlinkConfirm')}
          description={t('notify.tgUnlinkText')}
          confirmLabel={t('notify.tgUnlink')}
          cancelLabel={t('common.cancel')}
          tone="danger"
          onConfirm={async () => {
            await unlinkTelegram(session);
            setLink(null);
            toast.success(t('notify.tgUnlinked'));
            await qc.invalidateQueries({ queryKey: ME_TELEGRAM_KEY });
          }}
        />
      </>
    );
  }
  if (link) {
    return (
      <ListRow
        icon={<Icon.SetTelegram />}
        iconTone="sky"
        title={t('notify.tgConnect')}
        subtitle={t('notify.tgOpenHint')}
        trailing={
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass('primary', 'sm', false)}
            onClick={() => {
              setTimeout(() => void qc.invalidateQueries({ queryKey: ME_TELEGRAM_KEY }), 4000);
            }}
          >
            {t('notify.tgOpen')}
          </a>
        }
      />
    );
  }
  return (
    <ListButtonRow
      icon={<Icon.SetTelegram />}
      iconTone="sky"
      title={t('notify.tgConnect')}
      subtitle={t('notify.tgConnectText')}
      disabled={create.isPending}
      trailing={<ChevronRight aria-hidden className="size-4.5" />}
      onClick={() => {
        create.mutate();
      }}
    />
  );
}

/** Sozlamalar → Bildirishnomalar: ro'yxat, push, shaxsiy Telegram (docs/12 §4–5). */
export function NotificationSettings() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <ListGroup title={t('settings.notifications')}>
      <ListButtonRow
        icon={<Icon.SetBell />}
        iconTone="pink"
        title={t('notify.title')}
        trailing={<ChevronRight aria-hidden className="size-4.5" />}
        onClick={() => void navigate({ to: '/notifications' })}
      />
      <PushRow />
      <TelegramRow />
    </ListGroup>
  );
}
