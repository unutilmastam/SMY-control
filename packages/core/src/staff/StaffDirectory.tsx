import {
  ROLE_VALUES,
  dmThreadKey,
  formatUzPhone,
  staffDirectorySchema,
  type Role,
  type StaffDirectoryEntry,
} from '@smy/shared';
import {
  EmptyState,
  ErrorState,
  Input,
  ListButtonRow,
  ListGroup,
  PlateBadge,
  Sheet,
  Skeleton,
  UserAvatar,
  Icon,
} from '@smy/ui';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ChevronRight, MessageCircle, Phone, Search, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/messages';
import { useAuth } from '../auth/context';
import type { AuthSession } from '../auth/session';
import { chatHref } from '../chat/api';

/** B53: hamkasblar (rasm, ism, rol) — barcha ilovalarda; B54 chat ham shundan oladi. */
export const staffDirectoryQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: ['staff-directory'],
    queryFn: ({ signal }) => session.request('/staff/directory', staffDirectorySchema, { signal }),
    staleTime: 5 * 60_000,
  });

/** Rol tartibi: boshqaruv, ombor, kuryer, agent. */
const ROLE_ORDER: readonly Role[] = [
  'OWNER',
  'ADMIN',
  'MANAGER',
  'ACCOUNTANT',
  'WAREHOUSE',
  'COURIER',
  'AGENT',
];

export function groupByRole(
  items: readonly StaffDirectoryEntry[],
): { role: Role; items: StaffDirectoryEntry[] }[] {
  return ROLE_ORDER.filter((r) => ROLE_VALUES.includes(r))
    .map((role) => ({ role, items: items.filter((i) => i.role === role) }))
    .filter((g) => g.items.length > 0);
}

/** Sozlamalar → "Xodimlar": suratlar qatori, bosilganda — to'liq ro'yxat. */
export function ColleaguesSection() {
  const { t } = useTranslation();
  const { session, user } = useAuth();
  const [open, setOpen] = useState(false);
  // SMY (VENDOR) — zavod xodimlarini ko'rmaydi (docs/09).
  const allowed = user !== null && user.role !== 'VENDOR';
  const q = useQuery({ ...staffDirectoryQuery(session), enabled: allowed });
  const others = (q.data?.items ?? []).filter((i) => i.id !== user?.id);
  const preview = others.filter((i) => i.avatarUrl).slice(0, 4);
  if (!allowed) return null;
  return (
    <>
      <ListGroup title={t('colleagues.title')}>
        <ListButtonRow
          icon={<Icon.SetPeople />}
          iconTone="indigo"
          title={t('colleagues.open')}
          subtitle={q.data ? t('colleagues.count', { count: others.length }) : null}
          trailing={
            <span className="flex items-center gap-2">
              {preview.length ? (
                <span className="flex -space-x-2" aria-hidden>
                  {preview.map((p) => (
                    <UserAvatar
                      key={p.id}
                      name={p.name}
                      src={p.avatarUrl}
                      className="size-7 text-[10px] ring-2 ring-surface"
                    />
                  ))}
                </span>
              ) : null}
              <ChevronRight aria-hidden className="size-4.5" />
            </span>
          }
          onClick={() => {
            setOpen(true);
          }}
        />
      </ListGroup>
      <Sheet open={open} onOpenChange={setOpen} title={t('colleagues.title')}>
        <DirectoryBody />
      </Sheet>
    </>
  );
}

function DirectoryBody() {
  const { t } = useTranslation();
  const { session, user } = useAuth();
  const q = useQuery(staffDirectoryQuery(session));
  const [search, setSearch] = useState('');
  const needle = search.trim().toLowerCase();
  const digits = needle.replace(/\D/g, '');
  const groups = useMemo(() => {
    const items = (q.data?.items ?? []).filter(
      (i) =>
        i.id !== user?.id &&
        (!needle ||
          i.name.toLowerCase().includes(needle) ||
          (digits.length >= 3 && (i.phone ?? '').includes(digits))),
    );
    return groupByRole(items);
  }, [q.data, needle, digits, user?.id]);

  if (q.isPending) {
    return (
      <div className="grid gap-2" aria-busy="true">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }
  if (q.isError) {
    return (
      <ErrorState
        title={t('colleagues.loadError')}
        description={errorMessage(t, q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4 pb-2">
      <Input
        type="search"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
        }}
        placeholder={t('colleagues.search')}
        aria-label={t('colleagues.search')}
        iconLeft={<Search aria-hidden />}
      />
      {groups.length === 0 ? (
        <EmptyState icon={<Users aria-hidden />} title={t('colleagues.empty')} />
      ) : (
        groups.map((g) => (
          <section key={g.role} aria-label={t(`roles.${g.role}`)}>
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-3 uppercase">
              {t(`roles.${g.role}`)} · {g.items.length}
            </h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {g.items.map((p) => (
                <ColleagueRow key={p.id} person={p} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

function ColleagueRow({ person }: { person: StaffDirectoryEntry }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <li
      data-colleague={person.id}
      className="flex items-center gap-3 rounded-lg border border-border bg-surface p-2.5"
    >
      <UserAvatar name={person.name} src={person.avatarUrl} className="size-12 text-sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-1">{person.name}</p>
        <p className="truncate text-xs text-3">{t(`roles.${person.role}`)}</p>
        {person.vehicle ? <PlateBadge value={person.vehicle} className="mt-1 text-[10px]" /> : null}
      </div>
      {user ? (
        // B54: shu xodimga chatda yozish.
        <Link
          to={chatHref(dmThreadKey(user.id, person.id))}
          aria-label={t('chat.writeTo', { name: person.name })}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary focus-visible:shadow-ring focus-visible:outline-none"
        >
          <MessageCircle aria-hidden className="size-5" />
        </Link>
      ) : null}
      {person.phone ? (
        <a
          href={`tel:${person.phone}`}
          aria-label={t('colleagues.call', {
            name: person.name,
            phone: formatUzPhone(person.phone),
          })}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-success-soft text-success focus-visible:shadow-ring focus-visible:outline-none"
        >
          <Phone aria-hidden className="size-5" />
        </a>
      ) : null}
    </li>
  );
}
