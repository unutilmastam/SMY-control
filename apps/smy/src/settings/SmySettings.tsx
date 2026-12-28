import { errorMessage, formatTashkentDate, useAuth } from '@smy/core';
import { describeDevice } from '@smy/shared/control';
import {
  Button,
  ConfirmDialog,
  ListButtonRow,
  ListGroup,
  ListRow,
  Sheet,
  Skeleton,
  Switch,
  toast,
} from '@smy/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import {
  BellRing,
  ChevronRight,
  History,
  Laptop,
  Mail,
  MailCheck,
  Mic,
  MonitorSmartphone,
  Smartphone,
} from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaceIdSettings } from '../face/FaceIdCards';
import { MailForm } from './MailForm';
import { assistantQuery } from '../assistant/api';
import { mailQuery, revokeAllSessions, sendTestPush, sessionsQuery } from '../monitor/api';

/** S13: kalit oynasi va sinov (mikrofon) — faqat ochilganda yuklanadi. */
const AssistantPanel = lazy(() =>
  import('../assistant/AssistantPanel').then((m) => ({ default: m.AssistantPanel })),
);

function SessionsPanel({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const { session } = useAuth();
  const navigate = useNavigate();
  const list = useQuery(sessionsQuery(session));
  const [confirm, setConfirm] = useState(false);
  const revoke = useMutation({
    mutationFn: () => revokeAllSessions(session),
    onSuccess: async () => {
      toast.success(t('smy.s3.sessions.revoked'));
      onDone();
      await session.logout().catch(() => undefined);
      await navigate({ to: '/login', replace: true });
    },
    onError: (e) => {
      toast.error(errorMessage(t, e));
    },
  });
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-3">{t('smy.s3.sessions.hint')}</p>
      {list.isPending ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-14 rounded-xl" />
          <Skeleton className="h-14 rounded-xl" />
        </div>
      ) : list.isError ? (
        <p className="text-sm text-danger">{errorMessage(t, list.error)}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.data.items.map((s) => {
            const dev = describeDevice(s.userAgent);
            const phone = /iPhone|Android|iPad/.test(dev);
            return (
              <li
                key={s.id}
                className="flex items-center gap-3 rounded-xl border border-border bg-surface-2 px-3 py-2.5"
              >
                {phone ? (
                  <Smartphone aria-hidden className="size-5 shrink-0 text-primary" />
                ) : (
                  <Laptop aria-hidden className="size-5 shrink-0 text-primary" />
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold text-1">{dev}</span>
                  <span className="text-xs text-3">
                    {formatTashkentDate(s.createdAt)}
                    {s.ip ? ` · ${s.ip}` : ''}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <Button
        variant="secondary"
        className="text-danger"
        onClick={() => {
          setConfirm(true);
        }}
      >
        {t('smy.s3.sessions.revokeAll')}
      </Button>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t('smy.s3.sessions.revokeConfirm')}
        description={t('smy.s3.sessions.revokeText')}
        confirmLabel={t('smy.s3.sessions.revokeAll')}
        cancelLabel={t('common.cancel')}
        tone="danger"
        onConfirm={async () => {
          await revoke.mutateAsync();
        }}
      />
    </div>
  );
}

/**
 * S3: Sozlamalar → SMY Control bo'limlari: faoliyat jurnali, pochta (SMTP), faol qurilmalar,
 * push sinovi, muhim hodisalarni pochtaga yuborish; keyin Face ID va ovoz effektlari.
 */
export function SmySettings() {
  const { t } = useTranslation();
  const { session, user } = useAuth();
  const navigate = useNavigate();
  const mail = useQuery(mailQuery(session));
  const [mailOpen, setMailOpen] = useState(false);
  const assistant = useQuery(assistantQuery(session));
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const emailAlerts = user?.prefs.emailAlerts !== false;

  const push = useMutation({
    mutationFn: () => sendTestPush(session),
    onSuccess: (r) => {
      if (r.devices > 0) toast.success(t('smy.s3.push.sent', { count: r.devices }));
      else toast.warning(t('smy.s3.push.noDevices'));
    },
    onError: (e) => {
      toast.error(errorMessage(t, e));
    },
  });
  const alerts = useMutation({
    mutationFn: (on: boolean) => session.updatePrefs({ emailAlerts: on }),
    onError: (e) => {
      toast.error(errorMessage(t, e));
    },
  });

  const mailSubtitle = mail.data
    ? mail.data.configured
      ? (mail.data.user ?? t('smy.s3.mail.on'))
      : t('smy.s3.mail.off')
    : t('common.loading');

  return (
    <>
      <ListGroup title={t('smy.s3.settings.title')}>
        <ListButtonRow
          icon={<History aria-hidden />}
          iconTone="indigo"
          title={t('smy.s3.activity.title')}
          subtitle={t('smy.s3.activity.rowHint')}
          trailing={<ChevronRight aria-hidden className="size-4.5" />}
          onClick={() => void navigate({ to: '/activity' })}
        />
        <ListButtonRow
          icon={<Mail aria-hidden />}
          iconTone="pink"
          title={t('smy.s3.mail.title')}
          subtitle={mailSubtitle}
          trailing={<ChevronRight aria-hidden className="size-4.5" />}
          onClick={() => {
            setMailOpen(true);
          }}
        />
        <ListButtonRow
          icon={<Mic aria-hidden />}
          iconTone="violet"
          title={t('smy.assistant.title')}
          subtitle={
            assistant.data
              ? assistant.data.configured
                ? t('smy.assistant.on')
                : t('smy.assistant.off')
              : t('common.loading')
          }
          trailing={<ChevronRight aria-hidden className="size-4.5" />}
          onClick={() => {
            setAssistantOpen(true);
          }}
        />
        <ListRow
          icon={<MailCheck aria-hidden />}
          iconTone="teal"
          title={t('smy.s3.mail.alerts')}
          subtitle={user?.email ?? t('smy.s3.mail.alertsNoEmail')}
          trailing={
            <Switch
              aria-label={t('smy.s3.mail.alerts')}
              checked={emailAlerts && Boolean(user?.email)}
              disabled={!user?.email || alerts.isPending}
              onCheckedChange={(v) => {
                alerts.mutate(v);
              }}
            />
          }
        />
        <ListButtonRow
          icon={<BellRing aria-hidden />}
          iconTone="warning"
          title={t('smy.s3.push.test')}
          subtitle={t('smy.s3.push.testHint')}
          trailing={
            push.isPending ? (
              <span className="text-sm text-3">…</span>
            ) : (
              <ChevronRight aria-hidden className="size-4.5" />
            )
          }
          onClick={() => {
            if (!push.isPending) push.mutate();
          }}
        />
        <ListButtonRow
          icon={<MonitorSmartphone aria-hidden />}
          iconTone="sky"
          title={t('smy.s3.sessions.title')}
          subtitle={t('smy.s3.sessions.rowHint')}
          trailing={<ChevronRight aria-hidden className="size-4.5" />}
          onClick={() => {
            setSessionsOpen(true);
          }}
        />
      </ListGroup>

      <FaceIdSettings />

      <Sheet open={mailOpen} onOpenChange={setMailOpen} title={t('smy.s3.mail.title')}>
        {mail.data ? (
          <MailForm
            data={mail.data}
            onDone={() => {
              setMailOpen(false);
            }}
          />
        ) : (
          <Skeleton className="h-64 w-full" />
        )}
      </Sheet>
      <Sheet open={assistantOpen} onOpenChange={setAssistantOpen} title={t('smy.assistant.title')}>
        {assistant.data && assistantOpen ? (
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <AssistantPanel data={assistant.data} />
          </Suspense>
        ) : (
          <Skeleton className="h-64 w-full" />
        )}
      </Sheet>
      <Sheet open={sessionsOpen} onOpenChange={setSessionsOpen} title={t('smy.s3.sessions.title')}>
        {sessionsOpen ? (
          <SessionsPanel
            onDone={() => {
              setSessionsOpen(false);
            }}
          />
        ) : null}
      </Sheet>
    </>
  );
}
