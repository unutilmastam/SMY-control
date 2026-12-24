import { emailSchema, formatUzPhone, toE164UzPhone, type AuthUser } from '@smy/shared';
import { Button, Input, PhoneInput, UserAvatar, compressImage, toast } from '@smy/ui';
import { useMutation } from '@tanstack/react-query';
import { Camera, Trash2 } from 'lucide-react';
import { useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/messages';
import { useAuth } from '../auth/context';

/** O'z rasmini o'zi qo'yadiganlar (server bilan bir xil, auth/routes SELF_AVATAR_ROLES). */
export const SELF_PROFILE_ROLES = ['ADMIN', 'MANAGER', 'OWNER', 'ACCOUNTANT', 'VENDOR'] as const;

interface ProfileBody {
  fullName?: string;
  phone?: string;
  email?: string | null;
}

/**
 * B25 (R16): admin o'z profilini o'zgartiradi — rasm, ism, telefon. Parol — alohida
 * ("Parolni almashtirish", joriy parol bilan). Boshqa admin-ilova rollari — faqat rasm.
 */
export function ProfileEditForm({ user, onDone }: { user: AuthUser; onDone: () => void }) {
  const { t } = useTranslation();
  const { session } = useAuth();
  const isAdmin = user.role === 'ADMIN' || user.role === 'VENDOR';
  const input = useRef<HTMLInputElement>(null);
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone ? formatUzPhone(user.phone) : '');
  const [email, setEmail] = useState(user.email ?? '');
  const [errors, setErrors] = useState<{
    fullName?: string;
    phone?: string;
    email?: string;
    form?: string;
  }>({});

  const avatar = useMutation({
    mutationFn: async (file: File | null) =>
      session.setAvatar(
        file
          ? await compressImage(file, {
              maxSize: 512,
              quality: 0.82,
              type: 'image/webp',
              square: true,
              maxBytes: 1024 * 1024,
            })
          : null,
      ),
    onSuccess: (_u, file) => {
      toast.success(t(file ? 'staff.photoSaved' : 'staff.photoRemoved'));
    },
    onError: (e) => {
      toast.error(errorMessage(t, e));
    },
  });

  const save = useMutation({
    mutationFn: (body: ProfileBody) => session.updateProfile(body),
    onSuccess: () => {
      toast.success(t('profile.saved'));
      onDone();
    },
    onError: (e) => {
      setErrors({ form: errorMessage(t, e) });
    },
  });

  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const next: typeof errors = {};
    const name = fullName.trim();
    const e164 = phone.trim() ? toE164UzPhone(phone) : null;
    if (name.length < 2) next.fullName = t('profile.nameRequired');
    if (phone.trim() && !e164) next.phone = t('auth.phoneRequired');
    // B61: pochta — parolni tiklash uchun; bo'sh qoldirsa olib tashlanadi.
    const mail = email.trim() ? emailSchema.safeParse(email) : null;
    if (mail && !mail.success) next.email = t('profile.emailInvalid');
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    const body: ProfileBody = {};
    if (name !== user.fullName) body.fullName = name;
    if (e164 && e164 !== user.phone) body.phone = e164;
    const nextEmail = mail?.success ? mail.data : null;
    if (nextEmail !== (user.email ?? null)) body.email = nextEmail;
    if (Object.keys(body).length === 0) {
      onDone();
      return;
    }
    save.mutate(body);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <UserAvatar
          name={user.fullName}
          src={user.avatarUrl}
          className="size-20 font-heading text-2xl"
        />
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) avatar.mutate(file);
            }}
          />
          <Button
            type="button"
            variant="secondary"
            iconLeft={<Camera aria-hidden />}
            loading={avatar.isPending && avatar.variables !== null}
            onClick={() => input.current?.click()}
          >
            {user.avatarUrl ? t('staff.photoChange') : t('staff.photoAdd')}
          </Button>
          {user.avatarUrl ? (
            <Button
              type="button"
              variant="ghost"
              className="text-danger"
              iconLeft={<Trash2 aria-hidden />}
              loading={avatar.isPending && avatar.variables === null}
              onClick={() => {
                avatar.mutate(null);
              }}
            >
              {t('staff.photoRemove')}
            </Button>
          ) : null}
        </div>
      </div>
      {isAdmin ? (
        <form noValidate onSubmit={submit} className="flex flex-col gap-4">
          <Input
            label={t('profile.name')}
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
            }}
            autoComplete="name"
            maxLength={120}
            error={errors.fullName}
            required
          />
          <PhoneInput
            label={t('auth.phone')}
            value={phone}
            onValueChange={setPhone}
            autoComplete="tel"
            error={errors.phone}
          />
          <Input
            label={t('profile.email')}
            hint={t('profile.emailHint')}
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
            }}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={254}
            error={errors.email}
          />
          {errors.form ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {errors.form}
            </p>
          ) : null}
          <Button type="submit" fullWidth loading={save.isPending}>
            {t('profile.save')}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
