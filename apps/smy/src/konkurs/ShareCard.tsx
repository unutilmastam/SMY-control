import { useSession } from '@smy/core';
import { setupControlsOf, vendorSetupControlsSchema, type SetupControls } from '@smy/shared';
import { Card, Skeleton, Switch, toast } from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MonitorSmartphone } from 'lucide-react';
import { projectsQuery } from '../api';

const path = (slug: string) => `/vendor/p/${encodeURIComponent(slug)}/setup-controls`;

/** Bitta loyiha: "admin ilovasida ko'rsatish" almashtirgichi. */
function ProjectRow({ slug, name }: { slug: string; name: string }) {
  const session = useSession();
  const qc = useQueryClient();
  const key = ['vendor', slug, 'setup-controls'];
  const q = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => session.request(path(slug), vendorSetupControlsSchema, { signal }),
  });
  const save = useMutation({
    mutationFn: (next: SetupControls) =>
      session.request(path(slug), vendorSetupControlsSchema, { method: 'PUT', body: next }),
    onSuccess: (next) => {
      qc.setQueryData(key, next);
      void qc.invalidateQueries({ queryKey: ['vendor'] });
      toast.success(
        next.konkurs
          ? `${name}: admin ilovasida Konkurs bo‘limi ochildi (1 daqiqada chiqadi)`
          : `${name}: admin ilovasidan olib tashlandi`,
      );
    },
    onError: (e) => {
      toast.error(e.message);
    },
  });
  if (q.isPending) return <Skeleton className="h-11 w-full rounded-xl" />;
  if (q.isError)
    return (
      <p className="text-sm text-danger">
        {name}: sozlama olinmadi{' '}
        <button type="button" className="font-semibold underline" onClick={() => void q.refetch()}>
          qayta
        </button>
      </p>
    );
  const on = save.isPending ? save.variables.konkurs : q.data.konkurs;
  return (
    <label className="flex min-h-11 items-center justify-between gap-3">
      <span className="min-w-0">
        <span className="block truncate font-medium text-1">{name}</span>
        <span className="block text-xs text-2">
          {on ? 'Admin ilovasida ko‘rinmoqda' : 'Ko‘rinmaydi'}
        </span>
      </span>
      <Switch
        aria-label={`${name}: admin ilovasida ko‘rsatish`}
        checked={on}
        disabled={save.isPending}
        onCheckedChange={(v) => {
          save.mutate({ ...setupControlsOf(q.data), konkurs: v });
        }}
      />
    </label>
  );
}

/**
 * S22: Konkursni loyiha (BARFF) admin ilovasiga chiqarish. Yoqilsa admin ilovasida "Konkurs"
 * bo'limi paydo bo'ladi: holat, ishtirokchilar va ularning rasmlari, sovg'alar (rasm qo'yish mumkin).
 */
export function ShareCard() {
  const session = useSession();
  const projects = useQuery(projectsQuery(session));
  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-info-soft text-info">
          <MonitorSmartphone aria-hidden className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-1">Admin ilovasiga chiqarish</h2>
          <p className="text-sm text-2">
            Yoqilsa, loyiha admin ilovasida “Konkurs” bo‘limi chiqadi: ishtirokchilar va rasmlari
            (tasdiqlash, rad etish, o‘chirish), sovg‘alar, e’lon, konkurs nomi, sanalari, matnlari
            va to‘xtatish. Bot tokeni va AI kaliti faqat shu yerda.
          </p>
        </div>
      </div>
      {projects.isPending ? (
        <Skeleton className="h-11 w-full rounded-xl" />
      ) : projects.isError ? (
        <p className="text-sm text-danger">Loyihalar ro‘yxati olinmadi</p>
      ) : projects.data.items.length === 0 ? (
        <p className="text-sm text-2">Hali loyiha yo‘q.</p>
      ) : (
        <div className="flex flex-col gap-2 divide-y divide-border">
          {projects.data.items.map((p) => (
            <ProjectRow key={p.slug} slug={p.slug} name={p.name} />
          ))}
        </div>
      )}
    </Card>
  );
}
