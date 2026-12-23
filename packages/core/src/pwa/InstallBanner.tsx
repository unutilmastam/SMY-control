import { IconButton } from '@smy/ui';
import { Link } from '@tanstack/react-router';
import { Share, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { snoozeInstallBanner } from './env';

/**
 * iPhone o'rnatish banneri (docs/08 §5): iOS o'zi taklif qilmaydi — "Ulashish → Bosh ekranga".
 * Pastki menyu ustida, "Keyinroq" — 7 kun ko'rinmaydi.
 */
export function InstallBanner() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const close = () => {
    snoozeInstallBanner();
    setOpen(false);
  };
  return (
    <div
      role="region"
      aria-label={t('pwa.bannerTitle')}
      className="fixed inset-x-3 bottom-[calc(var(--tabbar-h)+var(--safe-bottom)+10px)] z-30 flex items-center gap-3 rounded-lg border border-border/60 bg-surface p-3 shadow-xl motion-safe:animate-rise md:inset-x-auto md:right-6 md:bottom-6 md:w-96"
    >
      <span
        aria-hidden
        className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary [&_svg]:size-5.5"
      >
        <Share />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] leading-tight font-bold">{t('pwa.bannerTitle')}</p>
        <p className="mt-0.5 text-[13px] text-2">
          {t('pwa.bannerText')} ·{' '}
          <Link
            to="/install"
            onClick={close}
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            {t('pwa.how')}
          </Link>
        </p>
      </div>
      <IconButton
        variant="ghost"
        label={t('pwa.later')}
        icon={<X aria-hidden />}
        onClick={close}
        className="shrink-0"
      />
    </div>
  );
}
