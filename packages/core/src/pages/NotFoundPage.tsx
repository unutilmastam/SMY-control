import { buttonClass, EmptyState, PageBody } from '@smy/ui';
import { Link } from '@tanstack/react-router';
import { MapPinOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <PageBody className="grid min-h-[60dvh] place-items-center">
      <EmptyState
        icon={<MapPinOff aria-hidden strokeWidth={1.75} />}
        title={t('common.notFoundTitle')}
        description={t('common.notFoundText')}
        action={
          <Link to="/" className={buttonClass('secondary')}>
            {t('common.toHome')}
          </Link>
        }
      />
    </PageBody>
  );
}
