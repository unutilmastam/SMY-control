import type { NotificationItem } from '@smy/shared';
import {
  accentTile,
  accentToneClass,
  tileToneClass,
  Button,
  cn,
  EmptyState,
  ErrorState,
  PageBody,
  PageHeader,
  Skeleton,
  SkeletonGroup,
  type AccentTone,
} from '@smy/ui';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import {
  AlarmClock,
  Ban,
  Bell,
  BellOff,
  CheckCheck,
  CircleCheck,
  ClipboardList,
  HandCoins,
  MapPin,
  Package,
  PackageCheck,
  PackageX,
  Truck,
  TriangleAlert,
  UserCheck,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/messages';
import { useAppInfo, useAuth } from '../auth/context';
import {
  markNotificationsRead,
  NOTIFICATIONS_KEY,
  notificationHref,
  notificationListQuery,
} from './api';

const KIND: Record<string, { icon: ReactNode; tone: AccentTone }> = {
  ORDER_NEW: { icon: <ClipboardList />, tone: 'new' },
  ORDER_CONFIRMED: { icon: <CircleCheck />, tone: 'confirmed' },
  ORDER_REJECTED: { icon: <Ban />, tone: 'rejected' },
  WAREHOUSE_TASK: { icon: <Package />, tone: 'picking' },
  PICK_ISSUE: { icon: <TriangleAlert />, tone: 'issue' },
  ORDER_READY: { icon: <PackageCheck />, tone: 'ready' },
  COURIER_ASSIGNED: { icon: <UserCheck />, tone: 'assigned' },
  ON_THE_WAY: { icon: <Truck />, tone: 'way' },
  COURIER_APPROACHING: { icon: <MapPin />, tone: 'way' },
  COURIER_ARRIVED: { icon: <MapPin />, tone: 'done' },
  DELIVERED: { icon: <CircleCheck />, tone: 'done' },
  FAILED: { icon: <TriangleAlert />, tone: 'failed' },
  ORDER_STALE: { icon: <AlarmClock />, tone: 'warning' },
  ACCEPT_LATE: { icon: <AlarmClock />, tone: 'warning' },
  LOW_STOCK: { icon: <TriangleAlert />, tone: 'danger' },
  SHORTAGE_REPORT: { icon: <PackageX />, tone: 'warning' },
  PAYMENT_RECEIVED: { icon: <HandCoins />, tone: 'done' },
  DEBT_COLLECTED: { icon: <HandCoins />, tone: 'warning' },
};
const DEFAULT_KIND = { icon: <Bell />, tone: 'primary' as AccentTone };

const timeFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  hour: '2-digit',
  minute: '2-digit',
});
const dayFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
});

function when(iso: string): string {
  const d = new Date(iso);
  const sameDay = dayFmt.format(d) === dayFmt.format(new Date());
  return sameDay ? timeFmt.format(d) : `${dayFmt.format(d)} ${timeFmt.format(d)}`;
}

function Row({ n, onOpen }: { n: NotificationItem; onOpen: (n: NotificationItem) => void }) {
  const { t } = useTranslation();
  const kind = KIND[n.type] ?? DEFAULT_KIND;
  const unread = n.readAt === null;
  return (
    <li>
      <button
        type="button"
        onClick={() => {
          onOpen(n);
        }}
        className={cn(
          'flex w-full cursor-pointer items-start gap-3.5 px-4 py-3.5 text-left',
          'transition-colors duration-(--dur-fast) hover:bg-surface-2 active:bg-surface-3',
          'focus-visible:bg-surface-2 focus-visible:outline-none',
          unread && 'bg-primary-soft/40',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'mt-0.5 grid size-11 shrink-0 place-items-center rounded-full [&>svg]:size-5.5 [&>svg]:stroke-[2.2]',
            accentTile[kind.tone]
              ? tileToneClass[accentTile[kind.tone] ?? 'green']
              : accentToneClass[kind.tone],
          )}
        >
          {kind.icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span
              className={cn(
                'min-w-0 flex-1 text-[15px] text-1',
                unread ? 'font-bold' : 'font-medium',
              )}
            >
              {n.title}
            </span>
            <time dateTime={n.createdAt} className="shrink-0 text-xs text-3 tabular-nums">
              {when(n.createdAt)}
            </time>
          </span>
          {n.body ? (
            <span className="mt-0.5 line-clamp-2 block text-sm text-2">{n.body}</span>
          ) : null}
        </span>
        {unread ? (
          <span className="mt-2 size-2 shrink-0 rounded-full bg-primary">
            <span className="sr-only">{t('notify.unread')}</span>
          </span>
        ) : null}
      </button>
    </li>
  );
}

/** /notifications — barcha ilovalarda (docs/12 §5): ro'yxat, o'qildi, buyurtmani ochish. */
export function NotificationsPage() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const app = useAppInfo();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const list = useInfiniteQuery(notificationListQuery(session));
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const unread = list.data?.pages[0]?.unread ?? 0;

  const markAll = useMutation({
    mutationFn: () => markNotificationsRead(session, { all: true }),
    onSettled: () => qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
  });

  const open = (n: NotificationItem) => {
    if (n.readAt === null) {
      void markNotificationsRead(session, { ids: [n.id] })
        .catch(() => undefined)
        .then(() => qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }));
    }
    const href = notificationHref(app.id, n.orderId);
    if (href) void navigate({ to: href });
  };

  let body: ReactNode;
  if (list.isPending) {
    body = (
      <SkeletonGroup className="grid gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </SkeletonGroup>
    );
  } else if (list.isError) {
    body = (
      <ErrorState
        title={t('notify.loadError')}
        description={errorMessage(t, list.error)}
        onRetry={() => void list.refetch()}
        retrying={list.isFetching}
        retryLabel={t('common.retry')}
      />
    );
  } else if (items.length === 0) {
    body = (
      <EmptyState
        icon={<BellOff aria-hidden />}
        title={t('notify.emptyTitle')}
        description={t('notify.emptyText')}
      />
    );
  } else {
    body = (
      <div className="grid gap-3">
        <ul
          aria-label={t('notify.title')}
          className="divide-y divide-border/70 overflow-hidden rounded-lg border border-border/60 bg-surface shadow-md"
        >
          {items.map((n) => (
            <Row key={n.id} n={n} onOpen={open} />
          ))}
        </ul>
        {list.hasNextPage ? (
          <Button
            variant="secondary"
            loading={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            {t('notify.loadMore')}
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={t('notify.title')}
        {...(unread > 0 ? { subtitle: t('notify.unreadCount', { count: unread }) } : {})}
        actions={
          unread > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              loading={markAll.isPending}
              iconLeft={<CheckCheck aria-hidden />}
              onClick={() => {
                markAll.mutate();
              }}
            >
              <span className="max-sm:sr-only">{t('notify.markAll')}</span>
            </Button>
          ) : undefined
        }
      />
      <PageBody className="mx-auto w-full max-w-2xl">{body}</PageBody>
    </>
  );
}
