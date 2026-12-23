import { changePasswordRequestSchema, ErrorCode } from '@smy/shared';
import { Button, PasswordInput } from '@smy/ui';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { isApiError } from '../api/errors';
import { errorMessage } from '../api/messages';
import { useSession } from '../auth/context';

interface FormValues {
  currentPassword: string;
  newPassword: string;
  confirm: string;
}

/** Parolni almashtirish formasi — sozlamalar va majburiy almashtirish sahifasida. */
export function ChangePasswordForm({ onDone }: { onDone?: () => void }) {
  const { t } = useTranslation();
  const session = useSession();
  const [formError, setFormError] = useState<string | null>(null);

  const schema = changePasswordRequestSchema
    .and(z.object({ confirm: z.string() }))
    .refine((v) => v.newPassword === v.confirm, {
      path: ['confirm'],
      error: t('password.mismatch'),
    });

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
  });

  const onSubmit = handleSubmit(async ({ currentPassword, newPassword }) => {
    setFormError(null);
    try {
      await session.changePassword({ currentPassword, newPassword });
      reset();
      onDone?.();
    } catch (e) {
      if (isApiError(e, ErrorCode.VALIDATION_ERROR)) {
        setError('currentPassword', { message: t('password.wrongCurrent') });
        return;
      }
      setFormError(errorMessage(t, e));
    }
  });

  const pw = { showLabel: t('auth.showPassword'), hideLabel: t('auth.hidePassword') };
  return (
    <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4">
      <PasswordInput
        {...pw}
        label={t('password.current')}
        autoComplete="current-password"
        required
        error={errors.currentPassword?.message}
        {...register('currentPassword')}
      />
      <PasswordInput
        {...pw}
        label={t('password.new')}
        hint={t('password.hint')}
        autoComplete="new-password"
        required
        error={errors.newPassword?.message}
        {...register('newPassword')}
      />
      <PasswordInput
        {...pw}
        label={t('password.confirm')}
        autoComplete="new-password"
        required
        error={errors.confirm?.message}
        {...register('confirm')}
      />
      {formError ? (
        <p
          role="alert"
          className="rounded-md bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger"
        >
          {formError}
        </p>
      ) : null}
      <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
        {t('password.submit')}
      </Button>
    </form>
  );
}
