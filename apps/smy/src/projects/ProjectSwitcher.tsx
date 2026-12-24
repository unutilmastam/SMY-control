import { useSession } from '@smy/core';
import { useQuery } from '@tanstack/react-query';
import { useRouterState } from '@tanstack/react-router';
import { ChevronsUpDown } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { projectsQuery } from '../api';
import { setCurrentProject, useCurrentProject } from '../project';

/**
 * Sarlavhadagi loyiha tanlagichi. Tanlangan loyiha yo'q (yoki o'chirilgan) bo'lsa — birinchisi
 * avtomatik tanlanadi; bitta loyiha bo'lsa ham nomi ko'rinib turadi.
 */
export function ProjectSwitcher() {
  const { t } = useTranslation();
  const session = useSession();
  const current = useCurrentProject();
  const projects = useQuery(projectsQuery(session));
  const items = projects.data?.items ?? [];

  // S3: bildirishnoma havolasi `/?p=barff` — shu loyiha tanlanadi.
  const wanted = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get('p'),
  });
  useEffect(() => {
    if (!projects.data) return;
    const list = projects.data.items;
    if (wanted && wanted !== current && list.some((p) => p.slug === wanted)) {
      setCurrentProject(wanted);
      return;
    }
    if (!list.some((p) => p.slug === current)) setCurrentProject(list[0]?.slug ?? null);
  }, [projects.data, current, wanted]);

  if (items.length === 0) return null;
  return (
    <label className="relative inline-flex min-h-11 max-w-44 items-center gap-1 rounded-md border border-border bg-surface pr-2 pl-3 text-sm font-semibold text-1 focus-within:outline-2 focus-within:outline-primary">
      <span className="sr-only">{t('smy.projects.pick')}</span>
      <select
        value={current ?? ''}
        onChange={(e) => {
          setCurrentProject(e.target.value);
        }}
        className="min-w-0 flex-1 appearance-none truncate bg-transparent py-2 pr-5 text-base outline-none md:text-sm"
      >
        {items.map((p) => (
          <option key={p.slug} value={p.slug}>
            {p.name}
          </option>
        ))}
      </select>
      <ChevronsUpDown aria-hidden className="pointer-events-none absolute right-2 size-4 text-3" />
    </label>
  );
}
