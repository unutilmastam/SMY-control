import { useSession } from '@smy/core';
import { SegmentedControl } from '@smy/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { projectsQuery } from '../api';
import { setCurrentProject, useCurrentProject } from '../project';

/**
 * Boshqaruv sahifasi tepasidagi loyiha tanlagichi (ilovaning standart SegmentedControl'i — klassik va
 * yumshoq dizaynda bir xil uslub). Tanlangan loyihaning sozlamalari pastda chiqadi.
 */
export function ProjectPicker() {
  const { t } = useTranslation();
  const session = useSession();
  const current = useCurrentProject();
  const projects = useQuery(projectsQuery(session));
  const items = projects.data?.items ?? [];
  if (items.length < 2) return null;
  return (
    <SegmentedControl
      aria-label={t('smy.projects.pickTitle')}
      fullWidth
      className="[&>*]:flex-auto [&>*]:px-3 [&>*]:whitespace-nowrap"
      items={items.map((p) => ({ value: p.slug, label: p.name }))}
      value={current ?? items[0]?.slug ?? ''}
      onValueChange={(v) => {
        setCurrentProject(v);
      }}
    />
  );
}
