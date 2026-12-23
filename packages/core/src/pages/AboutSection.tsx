import { appAboutSchema, type AppAbout } from '@smy/shared';
import { Icon, IconTile3D, ListGroup, ListRow } from '@smy/ui';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { ExternalLink, MessageCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CREATOR_TELEGRAM, telegramUrl } from '../about';
import type { AuthSession } from '../auth/session';
import { useSession } from '../auth/context';
import { APP_VERSION } from '../version';

/** B50: "Ilova haqida" matni serverdan (faqat SMY/VENDOR o'zgartiradi). */
export const appAboutQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: ['app-about'],
    queryFn: ({ signal }) => session.request('/about', appAboutSchema, { signal }),
    staleTime: 5 * 60_000,
    retry: 1,
  });

export interface AboutContent {
  title?: string | null;
  text?: string | null;
  telegram?: string | null;
}

/**
 * Ko'rinish: sarlavha, matn, Telegram havolasi, versiya. null/undefined — standart matn
 * (i18n) va yaratuvchi Telegrami.
 */
export function AboutCard({ title, text, telegram }: AboutContent) {
  const { t } = useTranslation();
  const tg = telegram === undefined ? CREATOR_TELEGRAM : telegram;
  return (
    <ListGroup title={t('settings.about')}>
      <div className="flex gap-3 px-4 py-3.5">
        <IconTile3D tone="primary">
          <MessageCircle />
        </IconTile3D>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold text-1">{title ?? t('settings.aboutTitle')}</p>
          <p className="mt-1 text-sm leading-snug whitespace-pre-line text-2">
            {text ?? t('settings.aboutText')}
          </p>
        </div>
      </div>
      {tg ? (
        <a
          href={telegramUrl(tg)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-13 items-center gap-3 px-4 py-2 transition-colors duration-(--dur-fast) hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none active:bg-surface-3"
        >
          <IconTile3D tone="sky">
            <Icon.SetTelegram />
          </IconTile3D>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-medium text-1">
              {t('settings.aboutTelegram')}
            </span>
            <span className="block truncate text-[13px] text-link">@{tg.replace(/^@/, '')}</span>
          </span>
          <ExternalLink aria-hidden className="size-4.5 shrink-0 text-3" />
        </a>
      ) : null}
      <ListRow
        icon={<Icon.SetAbout />}
        iconTone="teal"
        title={t('settings.version')}
        trailing={<span className="figure">{APP_VERSION}</span>}
      />
    </ListGroup>
  );
}

function contentOf(about: AppAbout | undefined): AboutContent {
  if (!about) return {};
  return {
    title: about.title,
    text: about.text,
    // null — standart (yaratuvchi); faqat SMY bergan nom ustun.
    ...(about.telegram ? { telegram: about.telegram } : {}),
  };
}

/**
 * B35/B50: Sozlamalar → "Ilova haqida". Server javobi kelguncha yoki xato bo'lsa — standart
 * matn (bo'lim bo'sh qolmaydi; kontakt doim ko'rinadi).
 */
export function AboutSection() {
  const session = useSession();
  const about = useQuery(appAboutQuery(session));
  return <AboutCard {...contentOf(about.data)} />;
}
