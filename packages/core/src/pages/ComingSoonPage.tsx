import { EmptyState, Icon, PageBody, PageHeader } from '@smy/ui';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/context';

export interface ComingSoonPageProps {
  title: string;
  /** Bosh sahifa — salomlashuv bilan. */
  greet?: boolean;
}

/** B04: menyu bo'limlari tayyor, mazmuni keyingi bosqichlarda (ROADMAP). */
export function ComingSoonPage({ title, greet = false }: ComingSoonPageProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const firstName = user?.fullName.split(' ')[0] ?? '';
  return (
    <>
      <PageHeader
        title={greet && user ? t('common.greeting', { name: firstName }) : title}
        subtitle={greet ? title : undefined}
      />
      <PageBody>
        <EmptyState
          icon={<Icon.Factory aria-hidden />}
          title={t('common.comingSoonTitle')}
          description={t('common.comingSoonText')}
        />
      </PageBody>
    </>
  );
}
