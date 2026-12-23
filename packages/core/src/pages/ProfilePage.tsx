import { formatUzPhone } from '@smy/shared';
import { Card, PageBody, PageHeader, UserAvatar, cn } from '@smy/ui';
import { Link } from '@tanstack/react-router';
import { ChevronRight, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/context';
import { useAppDefinition } from '../router/definition';

const LINK =
  'flex min-h-13 items-center gap-3 px-4 py-2 text-[15px] font-medium text-1 transition-colors duration-(--dur-fast) hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none';
const ICON =
  'grid size-8 shrink-0 place-items-center rounded-sm bg-primary-soft text-primary [&>svg]:size-4.5';

/** Profil (Diler, Kuryer): hisob ma'lumoti + sozlamalarga havola. To'liq mazmuni keyingi bosqichlarda. */
export function ProfilePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const def = useAppDefinition();
  if (!user) return null;
  return (
    <>
      <PageHeader title={t('nav.profile')} />
      <PageBody className="mx-auto grid w-full max-w-2xl grid-cols-[minmax(0,1fr)] gap-6">
        <Card padding="md" elevation="sm" className="flex items-center gap-4">
          <UserAvatar
            name={user.fullName}
            src={user.avatarUrl}
            className="size-16 font-heading text-lg ring-2 ring-surface-solid"
          />
          <div className="min-w-0">
            <p className="truncate font-heading text-lg font-semibold tracking-tight">
              {user.fullName}
            </p>
            <p className="truncate text-sm text-3 tabular-nums">
              {[t(`roles.${user.role}`), user.phone ? formatUzPhone(user.phone) : user.login]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {user.email ? <p className="truncate text-sm text-3">{user.email}</p> : null}
          </div>
        </Card>
        <nav className="divide-y divide-border/70 overflow-hidden rounded-lg border border-border/70 bg-surface shadow-xs">
          {def.profileLinks?.map((l) => (
            <Link key={l.to} to={l.to} className={LINK}>
              <span aria-hidden className={ICON}>
                {l.icon}
              </span>
              <span className="flex-1">{t(l.label)}</span>
              {l.badge ? <l.badge /> : null}
              <ChevronRight aria-hidden className="size-4.5 text-3" />
            </Link>
          ))}
          <Link to="/settings" className={LINK}>
            <span aria-hidden className={cn(ICON, 'bg-surface-2 text-2')}>
              <Settings />
            </span>
            <span className="flex-1">{t('settings.title')}</span>
            <ChevronRight aria-hidden className="size-4.5 text-3" />
          </Link>
        </nav>
      </PageBody>
    </>
  );
}
