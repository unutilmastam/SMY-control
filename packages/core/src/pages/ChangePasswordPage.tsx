import { AuthLayout, toast } from '@smy/ui';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useAppInfo } from '../auth/context';
import { useAppDefinition } from '../router/definition';
import { ChangePasswordForm } from './ChangePasswordForm';

/** Majburiy parol almashtirish (docs/07: admin tiklagandan keyin birinchi kirish). */
export function ChangePasswordPage() {
  const { t } = useTranslation();
  const app = useAppInfo();
  const def = useAppDefinition();
  const navigate = useNavigate();
  return (
    <AuthLayout
      appName={app.name}
      appIcon={def.icon}
      tagline={def.tagline}
      title={t('password.forcedTitle')}
      subtitle={t('password.forcedText')}
    >
      <ChangePasswordForm
        onDone={() => {
          toast.success(t('password.success'));
          void navigate({ to: '/', replace: true });
        }}
      />
    </AuthLayout>
  );
}
