import type { ChatMessage, ChatThread } from '@smy/shared';
import { cn, UserAvatar } from '@smy/ui';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import { MessageCircle, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/context';
import { playNotify } from '../notifications/sound';
import { chatAllowed, chatHref, chatThreadsQuery, threadTitle } from './api';

/** Banner necha soniyada o'zi yopiladi. */
export const CHAT_BANNER_MS = 6_000;

/** Sarlavhadagi chat belgisi: o'qilmaganlar soni (qizil raqam) + /chat ga havola (B54). */
export function ChatButton() {
  const { t } = useTranslation();
  const { session, user } = useAuth();
  const allowed = chatAllowed(user?.role);
  const q = useQuery(chatThreadsQuery(session, allowed));
  if (!allowed) return null;
  const unread = q.data?.unread ?? 0;
  const label = unread > 0 ? t('chat.buttonUnread', { count: unread }) : t('chat.title');
  return (
    <Link
      to="/chat"
      aria-label={label}
      title={label}
      data-header-chip
      className={cn(
        'relative grid size-11 shrink-0 place-items-center rounded-full text-2',
        'transition-colors duration-(--dur-fast) hover:bg-surface-2 hover:text-1 active:bg-surface-3',
        'focus-visible:shadow-ring focus-visible:outline-none',
      )}
    >
      <MessageCircle aria-hidden className="size-5.5" />
      {unread > 0 ? (
        <span
          aria-hidden
          data-testid="chat-badge"
          className="absolute top-1 right-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-danger px-1 text-[11px] leading-none font-semibold text-on-status tabular-nums ring-2 ring-bg motion-safe:animate-pop-in"
        >
          {unread > 99 ? '99+' : unread}
        </span>
      ) : null}
    </Link>
  );
}

/** Eng yangi kelgan (o'zimniki emas, o'qilmagan) xabar. */
export function latestIncoming(
  items: readonly ChatThread[],
): { thread: ChatThread; msg: ChatMessage } | null {
  let best: { thread: ChatThread; msg: ChatMessage } | null = null;
  for (const th of items) {
    const m = th.last;
    if (!m || m.mine || th.unread === 0) continue;
    if (!best || m.id > best.msg.id) best = { thread: th, msg: m };
  }
  return best;
}

/**
 * B54: yangi xabar kelganda ekran tepasidan tushadigan oyna (har sahifada ishlaydi).
 * Birinchi yuklashdagi eski xabarlar uchun chiqmaydi; ochiq suhbatning o'zida ham chiqmaydi.
 * Yopilgach — chat belgisida qizil raqam qoladi.
 */
export function ChatWatcher() {
  const { session, user } = useAuth();
  const allowed = chatAllowed(user?.role);
  const q = useQuery(chatThreadsQuery(session, allowed));
  const { pathname } = useLocation();
  // Birinchi yuklashdagi eng katta id — undan eskilari uchun oyna chiqmaydi.
  const [baseline, setBaseline] = useState<number | null>(null);
  const [dismissed, setDismissed] = useState(0);
  if (q.data && baseline === null) {
    setBaseline(q.data.items.reduce((n, th) => Math.max(n, th.last?.id ?? 0), 0));
  }
  const latest = q.data ? latestIncoming(q.data.items) : null;
  const banner =
    baseline !== null &&
    latest &&
    latest.msg.id > baseline &&
    latest.msg.id > dismissed &&
    !pathname.endsWith(chatHref(latest.thread.key))
      ? latest
      : null;
  const bannerId = banner?.msg.id ?? 0;

  useEffect(() => {
    if (!bannerId) return;
    playNotify();
    const id = window.setTimeout(() => {
      setDismissed((d) => Math.max(d, bannerId));
    }, CHAT_BANNER_MS);
    return () => {
      window.clearTimeout(id);
    };
  }, [bannerId]);

  if (!allowed || !banner) return null;
  return (
    <ChatBanner
      key={banner.msg.id}
      thread={banner.thread}
      msg={banner.msg}
      onClose={() => {
        setDismissed((d) => Math.max(d, bannerId));
      }}
    />
  );
}

export function ChatBanner({
  thread,
  msg,
  onClose,
}: {
  thread: ChatThread;
  msg: ChatMessage;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const group = thread.kind === 'user' ? null : threadTitle(t, thread);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-60 flex justify-center px-3 pt-[max(var(--safe-top),10px)]"
    >
      <div className="pointer-events-auto flex w-full max-w-md items-start gap-1 rounded-xl border border-border bg-surface p-1 shadow-lg motion-safe:animate-drop-in">
        <button
          type="button"
          onClick={() => {
            onClose();
            void navigate({ to: chatHref(thread.key) });
          }}
          className="flex min-h-11 min-w-0 flex-1 items-start gap-3 rounded-lg p-2 text-left focus-visible:shadow-ring focus-visible:outline-none"
        >
          <UserAvatar
            name={msg.sender.name}
            src={msg.sender.avatarUrl}
            className="size-10 shrink-0 text-sm"
          />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 text-xs text-3">
              <MessageCircle aria-hidden className="size-3.5 text-primary" />
              <span className="truncate">{group ?? t('chat.personal')}</span>
            </span>
            <span className="block truncate text-sm font-semibold text-1">{msg.sender.name}</span>
            <span className="line-clamp-2 text-sm text-2">{msg.body}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('chat.dismiss')}
          className="grid size-11 shrink-0 place-items-center rounded-full text-3 hover:bg-surface-2 focus-visible:shadow-ring focus-visible:outline-none"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>
    </div>
  );
}
