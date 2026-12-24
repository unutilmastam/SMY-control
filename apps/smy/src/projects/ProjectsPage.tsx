import { useSession } from '@smy/core';
import {
  createProjectSchema,
  formatMoney,
  type CreateProjectInput,
  isPublicSiteUrl,
  type ProjectConnect,
  type ProjectSummary,
} from '@smy/shared';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  MoneyInput,
  PageBody,
  PageHeader,
  Sheet,
  Skeleton,
  SkeletonGroup,
  toast,
} from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, ExternalLink, FolderPlus, KeyRound, Link2, Pencil, Plus } from 'lucide-react';
import { useState, type SyntheticEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PROJECTS_KEY,
  createProject,
  projectConnectQuery,
  projectsQuery,
  rotateConnectKey,
  updateProject,
} from '../api';
import { Card, CardHead, StatusPill } from '../home/parts';
import { setCurrentProject, useCurrentProject } from '../project';

const timeFmt = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Tashkent',
});

/** SMY Control → Loyihalar: barcha boshqariladigan tizimlar, qo'shish va ulash. */
export function ProjectsPage() {
  const { t } = useTranslation();
  const session = useSession();
  const projects = useQuery(projectsQuery(session));
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ProjectSummary | null>(null);
  const [connecting, setConnecting] = useState<{
    slug: string;
    fresh: ProjectConnect | null;
  } | null>(null);

  const addButton = (
    <Button
      size="sm"
      iconLeft={<Plus aria-hidden className="size-4" />}
      onClick={() => {
        setAdding(true);
      }}
    >
      {t('smy.projects.add')}
    </Button>
  );

  return (
    <>
      <PageHeader
        title={t('smy.projects.title')}
        subtitle={t('smy.projects.sub')}
        actions={addButton}
      />
      <PageBody className="max-w-4xl">
        {projects.isPending ? (
          <SkeletonGroup className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </SkeletonGroup>
        ) : projects.isError ? (
          <ErrorState
            title={t('license.loadError')}
            onRetry={() => void projects.refetch()}
            retrying={projects.isFetching}
          />
        ) : projects.data.items.length === 0 ? (
          <EmptyState
            icon={<FolderPlus aria-hidden />}
            title={t('smy.projects.empty')}
            description={t('smy.projects.emptyText')}
            action={addButton}
          />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {projects.data.items.map((p) => (
              <li key={p.id}>
                <ProjectCard
                  project={p}
                  onConnect={() => {
                    setConnecting({ slug: p.slug, fresh: null });
                  }}
                  onEdit={() => {
                    setEditing(p);
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </PageBody>
      <AddProjectSheet
        open={adding}
        onOpenChange={setAdding}
        onCreated={(info) => {
          setAdding(false);
          setConnecting({ slug: info.slug, fresh: info });
        }}
      />
      {editing ? (
        <EditProjectSheet
          key={editing.id}
          project={editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      ) : null}
      {connecting ? (
        <ConnectSheet
          slug={connecting.slug}
          fresh={connecting.fresh}
          onClose={() => {
            setConnecting(null);
          }}
        />
      ) : null}
    </>
  );
}

function ProjectCard({
  project: p,
  onConnect,
  onEdit,
}: {
  project: ProjectSummary;
  onConnect: () => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const current = useCurrentProject();
  const selected = current === p.slug;
  const titleId = `project-${p.slug}`;
  return (
    <Card labelledBy={titleId} className="flex h-full flex-col gap-3">
      <CardHead
        id={titleId}
        title={p.name}
        action={
          <StatusPill on={p.online}>
            {p.online ? t('smy.projects.online') : t('smy.projects.offline')}
          </StatusPill>
        }
      />
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <dt className="text-2">{t('smy.projects.client')}</dt>
        <dd className="truncate text-right font-medium text-1">{p.clientName}</dd>
        <dt className="text-2">{t('smy.projects.fee')}</dt>
        <dd className="text-right font-medium text-1">{formatMoney(p.monthlyFee)}</dd>
        <dt className="text-2">{t('smy.ui.pro.subscriptionCard')}</dt>
        <dd className="text-right font-medium text-1">
          {t('license.paidUntil', { date: timeFmt.format(new Date(p.paidUntil)).slice(0, 10) })}
        </dd>
      </dl>
      <p className="text-xs text-3">
        {p.lastSyncAt
          ? t('smy.projects.lastSync', { time: timeFmt.format(new Date(p.lastSyncAt)) })
          : t('smy.projects.never')}
        {p.appVersion ? ` · ${t('smy.projects.version', { v: p.appVersion })}` : ''}
      </p>
      <div className="mt-auto flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={selected ? 'secondary' : 'primary'}
          disabled={selected}
          iconLeft={selected ? <Check aria-hidden className="size-4" /> : undefined}
          onClick={() => {
            setCurrentProject(p.slug);
          }}
        >
          {selected ? t('smy.projects.current') : t('smy.projects.choose')}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          iconLeft={<Link2 aria-hidden className="size-4" />}
          onClick={onConnect}
        >
          {t('smy.projects.connect')}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          iconLeft={<Pencil aria-hidden className="size-4" />}
          onClick={onEdit}
        >
          {t('smy.projects.edit')}
        </Button>
        {p.url ? (
          <a
            href={p.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ExternalLink aria-hidden className="size-4" />
            {t('smy.projects.openSite')}
          </a>
        ) : null}
      </div>
    </Card>
  );
}

/** S3: loyiha nomi, manzili va mijozini o'zgartirish (manzil xato bo'lsa monitoring ishlamaydi). */
function EditProjectSheet({ project, onClose }: { project: ProjectSummary; onClose: () => void }) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const [name, setName] = useState(project.name);
  const [url, setUrl] = useState(project.url ?? '');
  const [clientName, setClientName] = useState(project.clientName);
  const [touched, setTouched] = useState(false);
  const cleanUrl = url.trim();
  const urlOk =
    cleanUrl === '' ||
    (cleanUrl.startsWith('https://') && cleanUrl.length <= 255 && isPublicSiteUrl(cleanUrl));
  const nameOk = name.trim().length >= 2;
  const clientOk = clientName.trim().length >= 2;

  const mutation = useMutation({
    mutationFn: () =>
      updateProject(session, project.slug, {
        name: name.trim(),
        url: cleanUrl === '' ? null : cleanUrl.replace(/\/+$/, ''),
        clientName: clientName.trim(),
      }),
    onSuccess: () => {
      toast.success(t('smy.projects.saved'));
      void qc.invalidateQueries({ queryKey: PROJECTS_KEY });
      void qc.invalidateQueries({ queryKey: ['monitor'] });
      onClose();
    },
    onError: (e) => {
      toast.error(e.message);
    },
  });

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    setTouched(true);
    if (urlOk && nameOk && clientOk) mutation.mutate();
  };

  return (
    <Sheet
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={t('smy.projects.editTitle')}
    >
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <Input
          label={t('smy.projects.name')}
          value={name}
          maxLength={120}
          error={touched && !nameOk ? t('smy.projects.name') : undefined}
          onChange={(e) => {
            setName(e.target.value);
          }}
          required
        />
        <Input
          type="url"
          inputMode="url"
          label={t('smy.projects.url')}
          value={url}
          placeholder="https://"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          error={touched && !urlOk ? t('smy.projects.urlBad') : undefined}
          onChange={(e) => {
            setUrl(e.target.value);
          }}
        />
        <Input
          label={t('smy.projects.client')}
          value={clientName}
          maxLength={160}
          error={touched && !clientOk ? t('smy.projects.client') : undefined}
          onChange={(e) => {
            setClientName(e.target.value);
          }}
          required
        />
        <Button type="submit" size="lg" fullWidth loading={mutation.isPending}>
          {t('smy.s3.mail.save')}
        </Button>
      </form>
    </Sheet>
  );
}

const EMPTY_FORM: CreateProjectInput = {
  slug: '',
  name: '',
  url: null,
  clientName: '',
  plan: 'Standart',
  monthlyFee: 0,
  trialDays: 30,
};

function AddProjectSheet({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (info: ProjectConnect) => void;
}) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const [form, setForm] = useState<CreateProjectInput>(EMPTY_FORM);
  const [touched, setTouched] = useState(false);
  const parsed = createProjectSchema.safeParse(form);
  const errorOf = (field: keyof CreateProjectInput) =>
    touched && !parsed.success
      ? parsed.error.issues.find((i) => i.path[0] === field)?.message
      : undefined;
  const set = (patch: Partial<CreateProjectInput>) => {
    setForm((f) => ({ ...f, ...patch }));
  };

  const mutation = useMutation({
    mutationFn: (body: CreateProjectInput) => createProject(session, body),
    onSuccess: (info) => {
      toast.success(t('smy.projects.created'));
      void qc.invalidateQueries({ queryKey: PROJECTS_KEY });
      setForm(EMPTY_FORM);
      setTouched(false);
      onCreated(info);
    },
    onError: (e) => {
      toast.error(e.message);
    },
  });

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    setTouched(true);
    if (parsed.success) mutation.mutate(parsed.data);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t('smy.projects.add')}>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <Input
          label={t('smy.projects.name')}
          value={form.name}
          maxLength={120}
          error={errorOf('name')}
          onChange={(e) => {
            set({ name: e.target.value });
          }}
          required
        />
        <Input
          label={t('smy.projects.slug')}
          hint={t('smy.projects.slugHint')}
          value={form.slug}
          maxLength={40}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          error={errorOf('slug')}
          onChange={(e) => {
            set({ slug: e.target.value.toLowerCase() });
          }}
          required
        />
        <Input
          type="url"
          inputMode="url"
          label={t('smy.projects.url')}
          value={form.url ?? ''}
          placeholder="https://"
          error={errorOf('url')}
          onChange={(e) => {
            set({ url: e.target.value.trim() === '' ? null : e.target.value.trim() });
          }}
        />
        <Input
          label={t('smy.projects.client')}
          value={form.clientName}
          maxLength={160}
          error={errorOf('clientName')}
          onChange={(e) => {
            set({ clientName: e.target.value });
          }}
          required
        />
        <Input
          label={t('smy.projects.plan')}
          value={form.plan}
          maxLength={40}
          error={errorOf('plan')}
          onChange={(e) => {
            set({ plan: e.target.value });
          }}
        />
        <MoneyInput
          label={t('smy.projects.fee')}
          value={form.monthlyFee}
          onValueChange={(v) => {
            set({ monthlyFee: v ?? 0 });
          }}
        />
        <Input
          type="number"
          inputMode="numeric"
          label={t('smy.projects.trial')}
          value={String(form.trialDays)}
          min={0}
          max={365}
          error={errorOf('trialDays')}
          onChange={(e) => {
            set({ trialDays: Math.max(0, Math.min(365, Math.trunc(Number(e.target.value) || 0))) });
          }}
        />
        <Button type="submit" size="lg" fullWidth loading={mutation.isPending}>
          {t('smy.projects.create')}
        </Button>
      </form>
    </Sheet>
  );
}

function ConnectSheet({
  slug,
  fresh,
  onClose,
}: {
  slug: string;
  fresh: ProjectConnect | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const info = useQuery({ ...projectConnectQuery(session, slug), enabled: fresh === null });
  const [rotated, setRotated] = useState<ProjectConnect | null>(null);
  const [confirm, setConfirm] = useState(false);
  const data = rotated ?? fresh ?? info.data;

  const rotate = useMutation({
    mutationFn: () => rotateConnectKey(session, slug),
    onSuccess: (next) => {
      setRotated(next);
      void qc.invalidateQueries({ queryKey: PROJECTS_KEY });
    },
    onError: (e) => {
      toast.error(e.message);
    },
  });

  const lines = data
    ? [
        `SMY_URL=${data.smyUrl}`,
        `SMY_PROJECT=${data.slug}`,
        `SMY_PUBLIC_KEY=${data.publicKey}`,
        ...(data.connectKey ? [`SMY_CONNECT_KEY=${data.connectKey}`] : []),
      ]
    : [];

  return (
    <Sheet
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={t('smy.projects.connectTitle')}
      description={t('smy.projects.connectText')}
    >
      {!data ? (
        info.isError ? (
          <ErrorState
            title={t('license.loadError')}
            onRetry={() => void info.refetch()}
            retrying={info.isFetching}
          />
        ) : (
          <Skeleton className="h-40" />
        )
      ) : (
        <div className="flex flex-col gap-4">
          <pre className="overflow-x-auto rounded-md bg-(--smy-ink) p-4 font-mono text-xs leading-6 text-(--smy-ink-fg) select-all">
            {lines.join('\n')}
          </pre>
          <CopyButton text={lines.join('\n')} />
          {data.connectKey ? null : (
            <p className="rounded-md bg-warning-soft px-4 py-3 text-sm text-1" role="note">
              {t('smy.projects.keyHidden')}
            </p>
          )}
          <Button
            variant="secondary"
            iconLeft={<KeyRound aria-hidden className="size-4" />}
            onClick={() => {
              setConfirm(true);
            }}
          >
            {t('smy.projects.newKey')}
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t('smy.projects.newKey')}
        description={t('smy.projects.newKeyConfirm')}
        confirmLabel={t('smy.projects.newKey')}
        tone="danger"
        onConfirm={async () => {
          await rotate.mutateAsync();
        }}
      />
    </Sheet>
  );
}

function CopyButton({ text }: { text: string }) {
  const { t } = useTranslation();
  const [done, setDone] = useState(false);
  return (
    <Button
      iconLeft={
        done ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />
      }
      onClick={() => {
        void navigator.clipboard
          .writeText(text)
          .then(() => {
            setDone(true);
            toast.success(t('smy.projects.copied'));
          })
          .catch(() => {
            toast.error(t('smy.projects.copy'));
          });
      }}
    >
      {t('smy.projects.copy')}
    </Button>
  );
}
