import { useSession } from '@smy/core';
import type { MonitorProject } from '@smy/shared/control';
import { Button, cn, toast } from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { projectsQuery } from '../api';
import { setCurrentProject } from '../project';
import { MONITOR_KEY, monitorQuery, runMonitor } from './api';

const timeFmt = new Intl.DateTimeFormat('uz-UZ', {
  timeZone: 'Asia/Tashkent',
  hour: '2-digit',
  minute: '2-digit',
});

/** Oxirgi tekshiruvlar chizig'i: yashil — ishladi (balandligi — tezlik), qizil — javob yo'q. */
function Sparkline({ history }: { history: readonly (number | null)[] }) {
  const max = Math.max(300, ...history.map((v) => v ?? 0));
  return (
    <div aria-hidden className="flex h-8 items-end gap-[2px]">
      {history.map((v, i) => (
        <span
          key={i}
          className={cn(
            'w-1.5 min-w-[3px] flex-1 rounded-[3px]',
            v === null ? 'h-full bg-danger/70' : 'bg-(--smy-ok)/70',
          )}
          style={v === null ? undefined : { height: `${String(Math.max(12, (v / max) * 100))}%` }}
        />
      ))}
    </div>
  );
}

function Row({
  name,
  m,
  onOpen,
}: {
  name: string;
  m: MonitorProject | undefined;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const state = m?.up === true ? 'up' : m?.up === false ? 'down' : 'unknown';
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full flex-col gap-2 rounded-xl px-3 py-3 text-left transition-colors hover:bg-(--surface-2) focus-visible:outline-2 focus-visible:outline-(--primary)"
      >
        <span className="flex w-full items-center gap-3">
          <span
            aria-hidden
            className={cn(
              'size-2.5 shrink-0 rounded-full',
              state === 'up' && 'smy-pulse bg-(--smy-ok)',
              state === 'down' && 'bg-danger motion-safe:animate-pulse',
              state === 'unknown' && 'bg-(--smy-track)',
            )}
          />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-1">{name}</span>
          <span
            className={cn(
              'text-xs font-semibold',
              state === 'up' && 'text-(--smy-ok-text)',
              state === 'down' && 'text-danger',
              state === 'unknown' && 'text-3',
            )}
          >
            {t(`smy.s3.monitor.${state}`)}
          </span>
        </span>
        <span className="flex w-full items-center gap-3 text-xs text-3 tabular-nums">
          <span>{m?.ms != null ? `${String(m.ms)} ms` : '—'}</span>
          <span>
            {t('smy.s3.monitor.uptime')}: {m?.uptime != null ? `${String(m.uptime)}%` : '—'}
          </span>
          {m?.checkedAt ? (
            <span className="ml-auto">{timeFmt.format(new Date(m.checkedAt))}</span>
          ) : null}
        </span>
        {m && m.history.length > 0 ? <Sparkline history={m.history} /> : null}
        {state === 'down' && m?.error ? (
          <span className="text-xs text-danger">{m.error}</span>
        ) : null}
      </button>
    </li>
  );
}

/**
 * S3: barcha loyihalar monitoringi — ishlayaptimi, javob vaqti, 24 soatlik ishlash foizi.
 * Server har ~5 daqiqada o'zi tekshiradi; "Hozir tekshirish" — darhol.
 */
export function MonitorCard() {
  const { t } = useTranslation();
  const session = useSession();
  const qc = useQueryClient();
  const projects = useQuery(projectsQuery(session));
  const mon = useQuery(monitorQuery(session));
  const run = useMutation({
    mutationFn: () => runMonitor(session),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: MONITOR_KEY });
      toast.success(t('smy.s3.monitor.checked'));
    },
    onError: () => {
      toast.error(t('smy.s3.monitor.checkFailed'));
    },
  });
  const list = projects.data?.items ?? [];
  if (list.length === 0) return null;
  const bySlug = new Map((mon.data?.items ?? []).map((m) => [m.slug, m]));
  const down = list.filter((p) => bySlug.get(p.slug)?.up === false).length;
  return (
    <section aria-labelledby="smy-mon" className="smy-card smy-rise flex flex-col gap-3 p-5">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 id="smy-mon" className="flex items-center gap-2 text-base font-bold text-1">
          <Activity aria-hidden className="size-5 text-primary" />
          {t('smy.s3.monitor.title')}
        </h2>
        <Button
          size="sm"
          variant="secondary"
          loading={run.isPending}
          iconLeft={<RefreshCw aria-hidden />}
          onClick={() => {
            run.mutate();
          }}
        >
          {t('smy.s3.monitor.checkNow')}
        </Button>
      </div>
      <p className={cn('text-sm', down > 0 ? 'font-semibold text-danger' : 'text-3')}>
        {down > 0
          ? t('smy.s3.monitor.someDown', { count: down })
          : t('smy.s3.monitor.allUp', { count: list.length })}
      </p>
      <ul className="-mx-3 grid gap-1 md:grid-cols-2">
        {list.map((p) => (
          <Row
            key={p.slug}
            name={p.name}
            m={bySlug.get(p.slug)}
            onOpen={() => {
              setCurrentProject(p.slug);
            }}
          />
        ))}
      </ul>
    </section>
  );
}
