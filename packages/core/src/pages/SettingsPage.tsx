import { formatUzPhone, LOCALES, type Locale } from '@smy/shared';
import {
  ConfirmDialog,
  Icon,
  IconButton,
  ListButtonRow,
  ListGroup,
  ListRow,
  PageBody,
  PageHeader,
  Sheet,
  Skeleton,
  ThemeToggle,
  UserAvatar,
  toast,
} from '@smy/ui';
import { useNavigate } from '@tanstack/react-router';
import { ChevronRight, ChevronsUpDown, Pencil } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/context';
import { useAppDefinition } from '../router/definition';
import { isLocale, LOCALE_LABELS, setLocale } from '../i18n';
import { isStandalone } from '../pwa/env';
import { checkForUpdateNow, hasPendingUpdate, reopenUpdateDialog } from '../pwa/update-check';
import { APP_VERSION } from '../version';
import { NotificationSettings } from '../notifications/NotificationSettings';
import { ColleaguesSection } from '../staff/StaffDirectory';
import { AboutSection } from './AboutSection';
import { canArchiveDocs, docsAutoEnabled } from '../archive/prefs';

// B63: hujjatlar arxivi oynasi — faqat ochilganda yuklanadi.
const DocArchivePanel = lazy(() =>
  import('../archive/DocArchivePanel').then((m) => ({ default: m.DocArchivePanel })),
);
import { ChangePasswordForm } from './ChangePasswordForm';
import { ProfileEditForm, SELF_PROFILE_ROLES } from './ProfileEditForm';

/**
 * /settings (docs/06 "Umumiy"): iOS uslubidagi guruhlangan ro'yxat — ixcham qatorlar,
 * til (tizim ro'yxati), mavzu (kichik ikonka tugmalar), parol, chiqish.
 */
export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { user, session } = useAuth();
  const navigate = useNavigate();
  const [pwOpen, setPwOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveOn, setArchiveOn] = useState(docsAutoEnabled);
  const [checking, setChecking] = useState(false);
  const [updateReady, setUpdateReady] = useState(hasPendingUpdate);
  const def = useAppDefinition();
  const SettingsExtra = def.settingsExtra;
  // B77: ilovada "Nakladnoylar" sahifasi bo'lsa — Sozlamalarda ham kirish qatori.
  const hasInvoices = [
    ...def.groups.flatMap((g) => g.items.map((i) => i.to)),
    ...(def.routes ?? []).map((r) => r.path),
  ].includes('/invoices');
  const canEditProfile =
    user !== null && (SELF_PROFILE_ROLES as readonly string[]).includes(user.role);
  const locale: Locale = isLocale(i18n.language) ? i18n.language : 'uz';

  const changeLocale = async (next: Locale) => {
    await setLocale(i18n, next);
    try {
      await session.updateLocale(next);
      toast.success(t('settings.languageSaved'));
    } catch {
      // Tarmoq bo'lmasa ham lokal til o'zgaradi; serverga keyin saqlanadi.
    }
  };

  // B74: yangilanish oynasi yo'qolib qolsa — shu yerdan qayta ochiladi.
  const checkUpdate = async () => {
    if (checking) return;
    if (reopenUpdateDialog(t)) return;
    setChecking(true);
    try {
      const res = await checkForUpdateNow();
      if (res === 'ready') {
        setUpdateReady(true);
        reopenUpdateDialog(t);
      } else if (res === 'offline') {
        toast.error(t('pwa.offline'));
      } else {
        const m = await import('../pwa/UpdateDialog');
        m.mountUpToDate(t, APP_VERSION);
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      <PageHeader title={t('settings.title')} />
      <PageBody className="mx-auto grid w-full max-w-2xl grid-cols-[minmax(0,1fr)] gap-6">
        {user ? (
          <section
            aria-label={t('settings.account')}
            className="flex items-center gap-4 rounded-lg border border-border/70 bg-surface p-4 shadow-xs"
          >
            <UserAvatar
              name={user.fullName}
              src={user.avatarUrl}
              className="size-14 font-heading text-lg"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-heading text-lg font-semibold tracking-tight">
                {user.fullName}
              </p>
              <p className="truncate text-sm text-3">
                {[t(`roles.${user.role}`), user.phone ? formatUzPhone(user.phone) : user.login]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            {canEditProfile ? (
              <IconButton
                variant="ghost"
                label={t('profile.edit')}
                icon={<Pencil aria-hidden />}
                onClick={() => {
                  setProfileOpen(true);
                }}
              />
            ) : null}
          </section>
        ) : null}

        <ListGroup title={t('settings.appearance')}>
          <ListRow
            icon={<Icon.SetLanguage />}
            iconTone="sky"
            title={t('settings.language')}
            trailing={
              <label className="relative flex min-h-11 cursor-pointer items-center gap-1 pl-2 text-2 focus-within:text-1">
                <select
                  aria-label={t('settings.language')}
                  value={locale}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (isLocale(v)) void changeLocale(v);
                  }}
                  className="cursor-pointer appearance-none bg-transparent pr-5 text-right text-[15px] text-inherit focus-visible:outline-none"
                >
                  {LOCALES.map((l) => (
                    <option key={l} value={l}>
                      {LOCALE_LABELS[l]}
                    </option>
                  ))}
                </select>
                <ChevronsUpDown
                  aria-hidden
                  className="pointer-events-none absolute right-0 size-4 text-3"
                />
              </label>
            }
          />
          <ListRow
            icon={<Icon.SetTheme />}
            iconTone="warning"
            title={t('settings.theme')}
            trailing={
              <ThemeToggle
                compact
                size="sm"
                labels={{
                  group: t('settings.theme'),
                  light: t('settings.themeLight'),
                  dark: t('settings.themeDark'),
                  system: t('settings.themeSystem'),
                }}
              />
            }
          />
        </ListGroup>

        <NotificationSettings />

        <ColleaguesSection />

        <ListGroup>
          <ListButtonRow
            icon={<Icon.SetUpdate className={checking ? 'motion-safe:animate-spin' : undefined} />}
            iconTone="success"
            title={t('pwa.checkUpdate')}
            subtitle={
              checking
                ? t('pwa.checking')
                : updateReady
                  ? t('pwa.checkUpdateReady')
                  : t('pwa.checkUpdateHint')
            }
            trailing={
              updateReady ? (
                <span
                  aria-hidden
                  className="size-2.5 rounded-full bg-danger motion-safe:animate-pulse"
                />
              ) : (
                <ChevronRight aria-hidden className="size-4.5" />
              )
            }
            onClick={() => {
              void checkUpdate();
            }}
          />
        </ListGroup>

        {isStandalone() ? null : (
          <ListGroup>
            <ListButtonRow
              icon={<Icon.SetInstall />}
              iconTone="primary"
              title={t('pwa.link')}
              trailing={<ChevronRight aria-hidden className="size-4.5" />}
              onClick={() => {
                void navigate({ to: '/install' });
              }}
            />
          </ListGroup>
        )}

        {hasInvoices ? (
          <ListGroup>
            <ListButtonRow
              icon={<Icon.SetInvoice />}
              iconTone="indigo"
              title={t('invoices.title')}
              subtitle={t('invoices.rowHint')}
              trailing={<ChevronRight aria-hidden className="size-4.5" />}
              onClick={() => {
                void navigate({ to: '/invoices' });
              }}
            />
          </ListGroup>
        ) : null}

        {canArchiveDocs(user?.role) ? (
          <ListGroup>
            <ListButtonRow
              icon={<Icon.SetArchive />}
              iconTone="teal"
              title={t('archive.title')}
              subtitle={archiveOn ? t('archive.rowOn') : t('archive.rowOff')}
              trailing={<ChevronRight aria-hidden className="size-4.5" />}
              onClick={() => {
                setArchiveOpen(true);
              }}
            />
          </ListGroup>
        ) : null}

        {SettingsExtra ? <SettingsExtra /> : null}

        <ListGroup title={t('settings.security')}>
          <ListButtonRow
            icon={<Icon.SetKey />}
            iconTone="violet"
            title={t('password.title')}
            trailing={<ChevronRight aria-hidden className="size-4.5" />}
            onClick={() => {
              setPwOpen(true);
            }}
          />
          <ListButtonRow
            icon={<Icon.SetLogout />}
            danger
            title={t('settings.logout')}
            onClick={() => {
              setLogoutOpen(true);
            }}
          />
        </ListGroup>

        <AboutSection />

        {user && canEditProfile ? (
          <Sheet open={profileOpen} onOpenChange={setProfileOpen} title={t('profile.edit')}>
            <ProfileEditForm
              user={user}
              onDone={() => {
                setProfileOpen(false);
              }}
            />
          </Sheet>
        ) : null}

        <Sheet open={archiveOpen} onOpenChange={setArchiveOpen} title={t('archive.title')}>
          {archiveOpen ? (
            <Suspense fallback={<Skeleton className="h-40 w-full" />}>
              <DocArchivePanel onAutoChange={setArchiveOn} />
            </Suspense>
          ) : null}
        </Sheet>

        <Sheet open={pwOpen} onOpenChange={setPwOpen} title={t('password.title')}>
          <ChangePasswordForm
            onDone={() => {
              setPwOpen(false);
              toast.success(t('password.success'));
            }}
          />
        </Sheet>

        <ConfirmDialog
          open={logoutOpen}
          onOpenChange={setLogoutOpen}
          title={t('settings.logoutConfirm')}
          confirmLabel={t('settings.logout')}
          cancelLabel={t('common.cancel')}
          tone="danger"
          onConfirm={async () => {
            await session.logout();
            await navigate({ to: '/login', replace: true });
          }}
        />
      </PageBody>
    </>
  );
}
