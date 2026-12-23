import {
  CHAT_BODY_MAX,
  CHAT_ROLES,
  dmThreadKey,
  roleThreadKey,
  type ChatMessage,
  type ChatMessageList,
  type ChatRole,
  type ChatThread,
  type StaffDirectoryEntry,
} from '@smy/shared';
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  PageBody,
  PageHeader,
  Sheet,
  Skeleton,
  UserAvatar,
  buttonClass,
  cn,
  toast,
} from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import {
  ArrowLeft,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Search,
  SendHorizontal,
  SquarePen,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type SyntheticEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/messages';
import { useAuth } from '../auth/context';
import { groupByRole, staffDirectoryQuery } from '../staff/StaffDirectory';
import {
  CHAT_KEY,
  chatClock,
  chatDay,
  chatHref,
  chatMessagesQuery,
  chatThreadsQuery,
  chatTime,
  markChatRead,
  sendChatMessage,
  threadTitle,
} from './api';

/** B54: ichki chat — `/chat` (suhbatlar) va `/chat/$thread` (yozishma). */
export function ChatPage() {
  const params: unknown = useParams({ strict: false });
  const thread =
    params && typeof params === 'object' && 'thread' in params && typeof params.thread === 'string'
      ? decodeURIComponent(params.thread)
      : '';
  return thread ? <ThreadView key={thread} thread={thread} /> : <ThreadList />;
}

/* ------------------------------------------------------------------ suhbatlar */

function GroupIcon({ kind, className }: { kind: ChatThread['kind']; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-primary-soft text-primary [&_svg]:size-5',
        className,
      )}
    >
      {kind === 'all' ? <Megaphone /> : <Users />}
    </span>
  );
}

function ThreadList() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const q = useQuery(chatThreadsQuery(session));
  const [picker, setPicker] = useState(false);

  const newButton = (
    <Button
      size="sm"
      onClick={() => {
        setPicker(true);
      }}
    >
      <SquarePen aria-hidden className="size-4.5" />
      {t('chat.new')}
    </Button>
  );

  let body: ReactNode;
  if (q.isPending) {
    body = (
      <div className="grid gap-2" aria-busy="true">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-18 w-full" />
        ))}
      </div>
    );
  } else if (q.isError) {
    body = (
      <ErrorState
        title={t('chat.loadError')}
        description={errorMessage(t, q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
      />
    );
  } else if (q.data.items.length === 0) {
    body = (
      <EmptyState
        icon={<MessagesSquare aria-hidden />}
        title={t('chat.emptyTitle')}
        description={t('chat.emptyText')}
        action={newButton}
      />
    );
  } else {
    body = (
      <ul className="overflow-hidden rounded-lg border border-border bg-surface">
        {q.data.items.map((th) => (
          <ThreadRow key={th.key} thread={th} />
        ))}
      </ul>
    );
  }

  return (
    <>
      <PageHeader title={t('chat.title')} actions={newButton} />
      <PageBody>{body}</PageBody>
      <Sheet open={picker} onOpenChange={setPicker} title={t('chat.newTitle')}>
        <RecipientPicker
          onPick={() => {
            setPicker(false);
          }}
        />
      </Sheet>
    </>
  );
}

function ThreadRow({ thread }: { thread: ChatThread }) {
  const { t } = useTranslation();
  const title = threadTitle(t, thread);
  const last = thread.last;
  let preview = '';
  if (last) {
    const who = last.mine
      ? t('chat.you')
      : thread.kind === 'user'
        ? ''
        : (last.sender.name.split(' ').at(-1) ?? '');
    preview = who ? `${who}: ${last.body}` : last.body;
  }
  return (
    <li className="border-b border-border last:border-b-0">
      <Link
        to={chatHref(thread.key)}
        data-thread={thread.key}
        className="flex min-h-18 items-center gap-3 px-4 py-3 transition-colors duration-(--dur-fast) hover:bg-surface-2 focus-visible:shadow-ring focus-visible:outline-none active:bg-surface-3"
      >
        {thread.peer ? (
          <UserAvatar
            name={thread.peer.name}
            src={thread.peer.avatarUrl}
            className="size-12 text-sm"
          />
        ) : (
          <GroupIcon kind={thread.kind} className="size-12" />
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-1">
              {title}
            </span>
            {last ? (
              <span
                className={cn(
                  'shrink-0 text-xs tabular-nums',
                  thread.unread ? 'font-semibold text-primary' : 'text-3',
                )}
              >
                {chatTime(last.createdAt)}
              </span>
            ) : null}
          </span>
          <span className="flex items-center gap-2">
            <span
              className={cn('min-w-0 flex-1 truncate text-sm', thread.unread ? 'text-1' : 'text-3')}
            >
              {preview}
            </span>
            {thread.unread ? (
              <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-danger px-1.5 text-[11px] font-semibold text-on-status tabular-nums">
                {thread.unread > 99 ? '99+' : thread.unread}
                <span className="sr-only">{t('chat.unreadSr')}</span>
              </span>
            ) : null}
          </span>
        </span>
      </Link>
    </li>
  );
}

/* ------------------------------------------------------------------ kimga yozish */

const MAIN_GROUPS: readonly ChatRole[] = ['COURIER', 'WAREHOUSE', 'AGENT', 'MANAGER', 'ADMIN'];

function RecipientPicker({ onPick }: { onPick: () => void }) {
  const { t } = useTranslation();
  const { session, user } = useAuth();
  const navigate = useNavigate();
  const q = useQuery(staffDirectoryQuery(session));
  const [search, setSearch] = useState('');
  const needle = search.trim().toLowerCase();
  const groups = useMemo(
    () =>
      groupByRole(
        (q.data?.items ?? []).filter(
          (i) => i.id !== user?.id && (!needle || i.name.toLowerCase().includes(needle)),
        ),
      ),
    [q.data, needle, user?.id],
  );
  // Asosiy guruhlar doim; rahbariyat/buxgalteriya — shunday xodim bo'lsa.
  const roles = useMemo(
    () =>
      CHAT_ROLES.filter(
        (r) => MAIN_GROUPS.includes(r) || (q.data?.items ?? []).some((i) => i.role === r),
      ),
    [q.data],
  );

  const go = (key: string) => {
    onPick();
    void navigate({ to: chatHref(key) });
  };

  const option = (key: string, icon: ReactNode, title: string, subtitle: string) => (
    <li key={key}>
      <button
        type="button"
        data-recipient={key}
        onClick={() => {
          go(key);
        }}
        className="flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors duration-(--dur-fast) hover:bg-surface-2 focus-visible:shadow-ring focus-visible:outline-none active:bg-surface-3"
      >
        {icon}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-1">{title}</span>
          <span className="block truncate text-xs text-3">{subtitle}</span>
        </span>
        <MessageCircle aria-hidden className="size-4.5 text-3" />
      </button>
    </li>
  );

  return (
    <div className="flex flex-col gap-4 pb-2">
      <section aria-label={t('chat.groups')}>
        <h3 className="mb-1 text-xs font-semibold tracking-wide text-3 uppercase">
          {t('chat.groups')}
        </h3>
        <ul>
          {option(
            'all',
            <GroupIcon kind="all" className="size-11" />,
            t('chat.toAll'),
            t('chat.toAllHint'),
          )}
          {roles.map((r) =>
            option(
              roleThreadKey(r),
              <GroupIcon kind="role" className="size-11" />,
              t(`chat.roleGroup.${r}`),
              t('chat.roleHint'),
            ),
          )}
        </ul>
      </section>
      <section aria-label={t('chat.people')} className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-3 uppercase">{t('chat.people')}</h3>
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
        {q.isPending ? (
          <div className="grid gap-2" aria-busy="true">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : q.isError ? (
          <ErrorState
            title={t('colleagues.loadError')}
            description={errorMessage(t, q.error)}
            onRetry={() => void q.refetch()}
            retrying={q.isFetching}
          />
        ) : groups.length === 0 ? (
          <EmptyState icon={<Users aria-hidden />} title={t('colleagues.empty')} />
        ) : (
          groups.map((g) => (
            <div key={g.role}>
              <p className="mt-1 mb-1 text-xs text-3">{t(`roles.${g.role}`)}</p>
              <ul>
                {g.items.map((p: StaffDirectoryEntry) =>
                  option(
                    dmThreadKey(user?.id ?? '', p.id),
                    <UserAvatar name={p.name} src={p.avatarUrl} className="size-11 text-sm" />,
                    p.name,
                    t(`roles.${p.role}`),
                  ),
                )}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ yozishma */

function ThreadView({ thread }: { thread: string }) {
  const { t } = useTranslation();
  const { session } = useAuth();
  const qc = useQueryClient();
  const q = useQuery(chatMessagesQuery(session, thread));
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const readUpTo = useRef(0);
  const messagesKey = chatMessagesQuery(session, thread).queryKey;

  const lastId = q.data?.items.at(-1)?.id ?? 0;
  // Ochiq suhbat — o'qildi; belgi va ro'yxat yangilanadi.
  useEffect(() => {
    if (!lastId || lastId <= readUpTo.current) return;
    readUpTo.current = lastId;
    void markChatRead(session, { thread, upToId: lastId })
      .then(() => qc.invalidateQueries({ queryKey: [...CHAT_KEY, 'threads'] }))
      .catch(() => undefined);
  }, [lastId, session, thread, qc]);

  useEffect(() => {
    const el = endRef.current;
    // jsdom da scrollIntoView yo'q.
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'end' });
  }, [lastId]);

  const send = useMutation({
    mutationFn: (body: string) => sendChatMessage(session, { thread, body }),
    onSuccess: (msg) => {
      setText('');
      qc.setQueryData<ChatMessageList>(messagesKey, (old) =>
        old && !old.items.some((m) => m.id === msg.id)
          ? { ...old, items: [...old.items, msg] }
          : old,
      );
      void qc.invalidateQueries({ queryKey: [...CHAT_KEY, 'threads'] });
    },
    onError: (e) => {
      toast.error(t('chat.sendError'), { description: errorMessage(t, e) });
    },
  });

  const submit = (e?: SyntheticEvent) => {
    e?.preventDefault();
    const body = text.trim();
    if (!body || send.isPending) return;
    send.mutate(body);
  };

  const head = q.data?.thread;
  const title = head ? threadTitle(t, head) : '';
  let subtitle = '';
  if (head?.kind === 'all') subtitle = t('chat.toAllHint');
  else if (head?.kind === 'role') subtitle = t('chat.roleHint');
  else if (head?.peer) subtitle = t(`roles.${head.peer.role}`);

  const back = (
    <Link to="/chat" aria-label={t('chat.back')} className={buttonClass('ghost', 'sm')}>
      <ArrowLeft aria-hidden className="size-5" />
    </Link>
  );
  const avatar = head?.peer ? (
    <UserAvatar name={head.peer.name} src={head.peer.avatarUrl} className="size-10 text-sm" />
  ) : head ? (
    <GroupIcon kind={head.kind} className="size-10" />
  ) : null;

  let body: ReactNode;
  if (q.isPending) {
    body = (
      <div className="flex flex-col gap-3" aria-busy="true">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="ml-auto h-12 w-1/2" />
        <Skeleton className="h-16 w-3/5" />
      </div>
    );
  } else if (q.isError) {
    body = (
      <ErrorState
        title={t('chat.loadError')}
        description={errorMessage(t, q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
      />
    );
  } else if (q.data.items.length === 0) {
    body = (
      <EmptyState
        icon={<MessageCircle aria-hidden />}
        title={t('chat.threadEmptyTitle')}
        description={t('chat.threadEmptyText')}
      />
    );
  } else {
    body = <Messages items={q.data.items} group={q.data.thread.kind !== 'user'} />;
  }

  return (
    <div className="flex min-h-[calc(100dvh-var(--tabbar-h)-var(--safe-bottom))] flex-col md:min-h-dvh">
      <PageHeader
        leading={back}
        title={
          <span className="flex items-center gap-2.5">
            {avatar}
            <span className="min-w-0 truncate">{title || t('chat.title')}</span>
          </span>
        }
        subtitle={subtitle || undefined}
      />
      <PageBody className="flex flex-1 flex-col">
        <div className="flex-1">{body}</div>
        <div ref={endRef} />
      </PageBody>
      <form
        onSubmit={submit}
        className="sticky bottom-[calc(var(--tabbar-h)+var(--safe-bottom))] z-20 border-t border-border bg-header px-3 py-2 md:bottom-0"
      >
        <div className="mx-auto flex max-w-(--content-max) items-end gap-2">
          <label className="sr-only" htmlFor="chat-input">
            {t('chat.placeholder')}
          </label>
          <textarea
            id="chat-input"
            value={text}
            rows={1}
            maxLength={CHAT_BODY_MAX}
            onChange={(e) => {
              setText(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={t('chat.placeholder')}
            className="field-sizing-content max-h-32 min-h-11 flex-1 resize-none rounded-3xl border border-border bg-surface px-4 py-2.5 text-base text-1 placeholder:text-3 focus-visible:border-primary focus-visible:shadow-ring focus-visible:outline-none"
          />
          <button
            type="submit"
            aria-label={t('chat.send')}
            disabled={!text.trim() || send.isPending}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-on-primary transition-opacity duration-(--dur-fast) focus-visible:shadow-ring focus-visible:outline-none disabled:opacity-40"
          >
            <SendHorizontal aria-hidden className="size-5" />
          </button>
        </div>
      </form>
    </div>
  );
}

function Messages({ items, group }: { items: readonly ChatMessage[]; group: boolean }) {
  return (
    <ol className="flex flex-col gap-1.5" aria-live="polite">
      {items.map((m, i) => {
        const prev = items[i - 1];
        const newDay = !prev || chatDay(prev.createdAt) !== chatDay(m.createdAt);
        const firstOfRun = newDay || prev.sender.id !== m.sender.id;
        return (
          <li key={m.id} className="flex flex-col">
            {newDay ? (
              <span className="my-2 self-center rounded-full bg-surface-2 px-3 py-1 text-xs text-3 tabular-nums">
                {chatDay(m.createdAt)}
              </span>
            ) : null}
            <Bubble msg={m} showSender={group && !m.mine && firstOfRun} spaced={firstOfRun} />
          </li>
        );
      })}
    </ol>
  );
}

function Bubble({
  msg,
  showSender,
  spaced,
}: {
  msg: ChatMessage;
  showSender: boolean;
  spaced: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div
      data-message={msg.id}
      className={cn(
        'flex max-w-[85%] items-end gap-2',
        msg.mine ? 'self-end' : 'self-start',
        spaced && 'mt-1.5',
      )}
    >
      {!msg.mine ? (
        showSender || spaced ? (
          <UserAvatar
            name={msg.sender.name}
            src={msg.sender.avatarUrl}
            className="size-8 shrink-0 text-[11px]"
          />
        ) : (
          <span aria-hidden className="w-8 shrink-0" />
        )
      ) : null}
      <div
        className={cn(
          'min-w-0 rounded-2xl px-3.5 py-2',
          msg.mine
            ? 'rounded-br-md bg-primary text-on-primary'
            : 'rounded-bl-md border border-border bg-surface text-1',
        )}
      >
        {showSender ? (
          <p className="mb-0.5 truncate text-xs font-semibold text-primary">
            {msg.sender.name} · {t(`roles.${msg.sender.role}`)}
          </p>
        ) : null}
        <p className="text-[15px] break-words whitespace-pre-wrap">{msg.body}</p>
        <p
          className={cn(
            'mt-0.5 text-right text-[11px] tabular-nums',
            msg.mine ? 'text-on-primary/75' : 'text-3',
          )}
        >
          {chatClock(msg.createdAt)}
        </p>
      </div>
    </div>
  );
}
