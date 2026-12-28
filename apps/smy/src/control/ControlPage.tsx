import { AboutCard, useSession } from '@smy/core';
import {
  MAX_GRACE_DAYS,
  updateAppAboutSchema,
  type AppAbout,
  type VendorSubscription,
} from '@smy/shared';
import {
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  Input,
  MoneyInput,
  PageBody,
  PageHeader,
  SkeletonCard,
  SkeletonGroup,
  Switch,
  Textarea,
  toast,
} from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, LockOpen } from 'lucide-react';
import { useState, type SyntheticEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  VENDOR_KEY,
  lockSubscription,
  saveAppAbout,
  setSubscriptionNav,
  unlockSubscription,
  updateSubscription,
  vendorAboutQuery,
  vendorSubscriptionQuery,
} from '../api';
import { CleanupCard } from './CleanupCard';
import { SinoCard } from './SinoCard';
import { AssistantCard } from './AssistantCard';
import { NewYearCard } from './NewYearCard';
import { SoftDesignCard } from './SoftDesignCard';
import { DesignsCard } from './DesignsCard';
import { RegionCard } from './RegionCard';
import { projectFeatures } from '../projects/features';
import { ProjectPicker } from '../projects/ProjectPicker';
import { useCurrentProject } from '../project';

function SettingsForm({ sub }: { sub: VendorSubscription }) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const [fee, setFee] = useState<number | null>(sub.monthlyFee);
  const [grace, setGrace] = useState(String(sub.graceDays));
  const [plan, setPlan] = useState(sub.plan);

  const graceNum = Number(grace);
  const graceOk =
    grace !== '' && Number.isInteger(graceNum) && graceNum >= 0 && graceNum <= MAX_GRACE_DAYS;
  const feeOk = fee !== null && fee >= 0;
  const planOk = plan.trim().length > 0;

  const mutation = useMutation({
    mutationFn: () =>
      updateSubscription(session, {
        monthlyFee: fee ?? 0,
        graceDays: graceNum,
        plan: plan.trim(),
      }),
    onSuccess: (next) => {
      qc.setQueryData(vendorSubscriptionQuery(session).queryKey, next);
      toast.success(t('smy.saved'));
    },
    onError: (e) => {
      toast.error(e.message);
    },
  });

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    if (graceOk && feeOk && planOk) mutation.mutate();
  };

  return (
    <Card padding="lg">
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <h2 className="text-lg font-semibold text-1">{t('smy.settingsTitle')}</h2>
        <MoneyInput
          label={t('license.monthlyFee')}
          value={fee}
          onValueChange={setFee}
          error={feeOk ? null : t('smy.invalidAmount')}
        />
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          max={MAX_GRACE_DAYS}
          label={t('smy.graceDays')}
          hint={t('smy.graceDaysHint')}
          value={grace}
          onChange={(e) => {
            setGrace(e.target.value);
          }}
          error={graceOk ? null : t('smy.graceDaysHint')}
        />
        <Input
          label={t('smy.planName')}
          value={plan}
          maxLength={40}
          onChange={(e) => {
            setPlan(e.target.value);
          }}
        />
        <Button
          type="submit"
          className="self-start"
          loading={mutation.isPending}
          disabled={!graceOk || !feeOk || !planOk}
        >
          {t('smy.save')}
        </Button>
      </form>
    </Card>
  );
}

function DangerZone({ sub }: { sub: VendorSubscription }) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const locked = sub.manualLock;

  const confirm = async () => {
    const r = reason.trim();
    if (r.length < 3) {
      setError(t('smy.reasonRequired'));
      throw new Error('reason');
    }
    try {
      const next = locked
        ? await unlockSubscription(session, r)
        : await lockSubscription(session, r);
      qc.setQueryData(vendorSubscriptionQuery(session).queryKey, next);
      void qc.invalidateQueries({ queryKey: VENDOR_KEY });
      toast.success(t('smy.saved'));
      setReason('');
      setError(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
      throw e;
    }
  };

  return (
    <Card padding="lg" className="flex flex-col gap-3 border-danger">
      <h2 className="text-lg font-semibold text-danger">{t('smy.danger')}</h2>
      <p className="text-sm text-2">{locked ? t('smy.unlockText') : t('smy.lockText')}</p>
      {locked ? (
        <p className="text-sm font-semibold text-danger">
          {t('smy.locked', { reason: sub.lockReason ?? '—' })}
        </p>
      ) : null}
      <ConfirmDialog
        title={locked ? t('smy.unlock') : t('smy.lock')}
        description={locked ? t('smy.unlockText') : t('smy.lockText')}
        confirmLabel={locked ? t('smy.unlock') : t('smy.lock')}
        tone={locked ? 'primary' : 'danger'}
        onConfirm={confirm}
        onOpenChange={(o) => {
          if (!o) setError(null);
        }}
        trigger={
          <Button
            variant={locked ? 'success' : 'danger'}
            className="self-start"
            iconLeft={locked ? <LockOpen aria-hidden /> : <Lock aria-hidden />}
          >
            {locked ? t('smy.unlock') : t('smy.lock')}
          </Button>
        }
      >
        <Textarea
          label={t('smy.reason')}
          value={reason}
          rows={2}
          maxLength={255}
          required
          error={error}
          onChange={(e) => {
            setReason(e.target.value);
            setError(null);
          }}
        />
      </ConfirmDialog>
    </Card>
  );
}

/**
 * B50: "Ilova haqida" matni — barcha ilovalarda Sozlamalarda ko'rinadi, faqat shu yerda
 * (VENDOR) o'zgartiriladi. Bo'sh maydon — standart matn.
 */
function AboutForm({ about }: { about: AppAbout }) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const [title, setTitle] = useState(about.title ?? '');
  const [text, setText] = useState(about.text ?? '');
  const [telegram, setTelegram] = useState(about.telegram ? `@${about.telegram}` : '');

  const body = {
    title: title.trim() || null,
    text: text.trim() || null,
    telegram: telegram.trim() || null,
  };
  const parsed = updateAppAboutSchema.safeParse(body);
  const telegramOk = !body.telegram || parsed.success || !telegramErr(parsed.error.issues);

  const mutation = useMutation({
    mutationFn: () => saveAppAbout(session, body),
    onSuccess: (next) => {
      qc.setQueryData(vendorAboutQuery(session).queryKey, next);
      toast.success(t('smy.saved'));
    },
    onError: (e) => {
      toast.error(e.message);
    },
  });

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    if (parsed.success) mutation.mutate();
  };

  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <div>
          <h2 className="text-lg font-semibold text-1">{t('smy.aboutTitle')}</h2>
          <p className="mt-1 text-sm text-2">{t('smy.aboutHint')}</p>
        </div>
        <Input
          label={t('smy.aboutFieldTitle')}
          placeholder={t('settings.aboutTitle')}
          value={title}
          maxLength={120}
          onChange={(e) => {
            setTitle(e.target.value);
          }}
        />
        <Textarea
          label={t('smy.aboutFieldText')}
          placeholder={t('settings.aboutText')}
          value={text}
          maxLength={1000}
          rows={5}
          onChange={(e) => {
            setText(e.target.value);
          }}
        />
        <Input
          label={t('smy.aboutFieldTelegram')}
          placeholder="@ITcoDe_Uz"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={telegram}
          maxLength={33}
          onChange={(e) => {
            setTelegram(e.target.value);
          }}
          error={telegramOk ? null : t('smy.aboutTelegramInvalid')}
        />
        <Button
          type="submit"
          className="self-start"
          loading={mutation.isPending}
          disabled={!parsed.success}
        >
          {t('smy.save')}
        </Button>
      </form>
      <div>
        <p className="mb-2 text-sm font-medium text-2">{t('smy.aboutPreview')}</p>
        <AboutCard
          title={body.title}
          text={body.text}
          {...(parsed.success && parsed.data.telegram ? { telegram: parsed.data.telegram } : {})}
        />
      </div>
    </Card>
  );
}

function telegramErr(issues: readonly { path: readonly PropertyKey[] }[]): boolean {
  return issues.some((i) => i.path[0] === 'telegram');
}

function AboutBlock() {
  const { t } = useTranslation();
  const session = useSession();
  const about = useQuery(vendorAboutQuery(session));
  if (about.isPending) return <SkeletonCard className="h-96" />;
  if (about.isError) {
    return (
      <ErrorState
        title={t('license.loadError')}
        onRetry={() => void about.refetch()}
        retrying={about.isFetching}
      />
    );
  }
  return <AboutForm key={about.data.updatedAt ?? 'new'} about={about.data} />;
}

/** B64: admin ilovasidagi "Obuna" tugmasi — ko'rsatish/yashirish. */
function NavToggle({ sub }: { sub: VendorSubscription }) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (hidden: boolean) => setSubscriptionNav(session, hidden),
    onSuccess: (next) => {
      qc.setQueryData(vendorSubscriptionQuery(session).queryKey, next);
      toast.success(t(next.subscriptionNavHidden ? 'smy.navHidden' : 'smy.navShown'));
    },
    onError: (e) => {
      toast.error(e.message);
    },
  });
  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-1">{t('smy.navTitle')}</h2>
      <p className="text-sm text-2">{t('smy.navText')}</p>
      <label className="flex min-h-11 items-center justify-between gap-3">
        <span className="font-medium">{t('smy.navShow')}</span>
        <Switch
          aria-label={t('smy.navShow')}
          checked={!sub.subscriptionNavHidden}
          disabled={m.isPending}
          onCheckedChange={(on) => {
            m.mutate(!on);
          }}
        />
      </label>
    </Card>
  );
}

/** SMY Control → Boshqaruv: summa, imtiyozli kunlar, tarif; davlat/domen cheklovi (B95); bloklash (docs/09 §7). */
export function ControlPage() {
  const { t } = useTranslation();
  const session = useSession();
  const sub = useQuery(vendorSubscriptionQuery(session));
  const slug = useCurrentProject();
  const f = projectFeatures(slug);

  return (
    <>
      <PageHeader title={t('nav.control')} />
      <PageBody className="flex max-w-3xl flex-col gap-6">
        <ProjectPicker />
        {sub.isPending ? (
          <SkeletonGroup className="flex flex-col gap-4">
            <SkeletonCard className="h-72" />
            <SkeletonCard className="h-36" />
          </SkeletonGroup>
        ) : sub.isError ? (
          <ErrorState
            title={t('license.loadError')}
            onRetry={() => void sub.refetch()}
            retrying={sub.isFetching}
          />
        ) : (
          <>
            <div key={slug ?? '-'} className="flex flex-col gap-6">
              <SettingsForm key={sub.data.updatedAt} sub={sub.data} />
              {f.region ? <RegionCard /> : null}
              {f.cleanup ? <CleanupCard /> : null}
              {f.nav ? <NavToggle sub={sub.data} /> : null}
              {f.sino ? <SinoCard /> : null}
              {f.softDesign ? <SoftDesignCard /> : null}
              {f.assistantApps.length ? <AssistantCard apps={f.assistantApps} /> : null}
              <NewYearCard />
              {f.designs ? <DesignsCard /> : null}
              <AboutBlock />
              <DangerZone sub={sub.data} />
              {f.designs ? null : (
                <p className="px-1 text-sm text-3">{t('smy.projects.basicNote')}</p>
              )}
            </div>
          </>
        )}
      </PageBody>
    </>
  );
}
