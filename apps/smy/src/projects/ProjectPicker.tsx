import { useSession } from '@smy/core';
import { cn } from '@smy/ui';
import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { projectsQuery } from '../api';
import { setCurrentProject, useCurrentProject } from '../project';

/** Boshqaruv sahifasi tepasidagi katta loyiha tanlagichi: tanlangan loyihaning sozlamalari pastda chiqadi. */
export function ProjectPicker() {
  const { t } = useTranslation();
  const session = useSession();
  const current = useCurrentProject();
  const projects = useQuery(projectsQuery(session));
  const items = projects.data?.items ?? [];
  if (items.length < 2) return null;
  return (
    <section aria-label={t('smy.projects.pickTitle')} className="flex flex-col gap-2">
      <p className="px-1 text-sm font-semibold text-2">{t('smy.projects.pickTitle')}</p>
      <div
        role="radiogroup"
        aria-label={t('smy.projects.pickTitle')}
        className="grid grid-cols-2 gap-2.5 md:grid-cols-3"
      >
        {items.map((p) => {
          const on = p.slug === current;
          return (
            <button
              key={p.slug}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setCurrentProject(p.slug);
              }}
              className={cn(
                'relative flex min-h-14 min-w-0 items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-[background-color,box-shadow] focus-visible:outline-2 focus-visible:outline-primary',
                on
                  ? 'bg-primary text-on-primary shadow-md'
                  : 'bg-surface text-1 ring-1 ring-border hover:bg-surface-2',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-xl text-base font-extrabold',
                  on ? 'bg-white/20 text-on-primary' : 'bg-surface-2 text-1',
                )}
              >
                {on ? (
                  <Check aria-hidden className="size-5" />
                ) : (
                  p.name.trim().charAt(0).toUpperCase() || '?'
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] leading-tight font-bold line-clamp-2">
                  {p.name}
                </span>
                <span
                  className={cn('block truncate text-xs', on ? 'text-on-primary/80' : 'text-3')}
                >
                  {p.online ? t('smy.projects.online') : t('smy.projects.offline')}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
