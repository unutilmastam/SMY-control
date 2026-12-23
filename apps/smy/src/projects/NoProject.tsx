import { PageFallback, useSession } from '@smy/core';
import { Button, EmptyState, ErrorState, PageBody } from '@smy/ui';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Layers } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { projectsQuery } from '../api';
import { setCurrentProject } from '../project';

/** Loyiha tanlanmagan: ro'yxat yuklanguncha skeleton, loyiha yo'q bo'lsa — "Loyiha qo'shish". */
export function NoProject() {
  const { t } = useTranslation();
  const session = useSession();
  const navigate = useNavigate();
  const projects = useQuery(projectsQuery(session));
  const first = projects.data?.items[0]?.slug ?? null;

  useEffect(() => {
    if (first) setCurrentProject(first);
  }, [first]);

  if (projects.isPending || first) return <PageFallback />;
  if (projects.isError) {
    return (
      <PageBody>
        <ErrorState onRetry={() => void projects.refetch()} />
      </PageBody>
    );
  }
  return (
    <PageBody>
      <EmptyState
        icon={<Layers aria-hidden />}
        title={t('smy.projects.empty')}
        description={t('smy.projects.emptyText')}
        action={
          <Button onClick={() => void navigate({ to: '/projects' })}>
            {t('smy.projects.add')}
          </Button>
        }
      />
    </PageBody>
  );
}
