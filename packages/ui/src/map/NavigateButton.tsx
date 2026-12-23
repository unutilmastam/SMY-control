import { useState } from 'react';
import { Button, type ButtonProps } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { Icon } from '../icons';
import { useUiStrings } from '../lib/ui-strings';
import { NAVIGATOR_STORE_URLS, openNavigation, type LatLon, type NavProvider } from './navigation';

export interface NavigateButtonProps extends Omit<ButtonProps, 'onClick'> {
  to: LatLon;
  provider?: NavProvider;
  /**
   * B26 (R20, agent va kuryer): faqat Yandex Navigator — brauzer xaritasi ochilmaydi.
   * Navigator o'rnatilmagan bo'lsa, o'rnatish oynasi chiqadi (har bosishda, o'rnatilguncha).
   */
  requireNavigator?: boolean;
  /** Navigatsiya ochilishidan oldin (masalan "Qabul qildi" holatini yuborish). */
  onBeforeNavigate?: () => void;
}

type Platform = 'ios' | 'android' | 'other';

function platform(): Platform {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent;
  const apple = ['iPhone', 'iPad', 'iPod'].some((d) => ua.includes(d));
  if (apple || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)) return 'ios';
  return ua.includes('Android') ? 'android' : 'other';
}

/** Yandex Navigator / Yandex Maps / Google Maps'da marshrut ochadi (docs/01 §7). */
export function NavigateButton({
  to,
  provider = 'navigator',
  requireNavigator = false,
  onBeforeNavigate,
  children = 'Yo‘lni ko‘rsatish',
  ...props
}: NavigateButtonProps) {
  const [missing, setMissing] = useState(false);
  return (
    <>
      <Button
        iconLeft={<Icon.RouteNavigate size={20} />}
        onClick={() => {
          onBeforeNavigate?.();
          if (requireNavigator) {
            openNavigation(to, 'navigator', {
              onMissing: () => {
                setMissing(true);
              },
            });
          } else {
            openNavigation(to, provider);
          }
        }}
        {...props}
      >
        {children}
      </Button>
      {requireNavigator ? (
        <NavigatorInstallDialog
          open={missing}
          onOpenChange={(o) => {
            setMissing(o);
          }}
        />
      ) : null}
    </>
  );
}

/** Navigator topilmadi — do'kondan o'rnatish (R20). Boshqa funksiyalarni bloklamaydi (#139). */
export function NavigatorInstallDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const ui = useUiStrings();
  const p = platform();
  const stores = [
    ...(p !== 'android'
      ? [{ key: 'appStore', href: NAVIGATOR_STORE_URLS.appStore, label: ui.navAppStore }]
      : []),
    ...(p !== 'ios'
      ? [{ key: 'googlePlay', href: NAVIGATOR_STORE_URLS.googlePlay, label: ui.navGooglePlay }]
      : []),
  ];
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={ui.navInstallTitle}
      description={ui.navInstallText}
    >
      <div className="flex flex-col gap-2 px-5 pb-5">
        {stores.map((s) => (
          <a
            key={s.key}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-on-primary transition-colors duration-(--dur) hover:bg-primary-hover focus-visible:shadow-ring focus-visible:outline-none"
          >
            <Icon.RouteNavigate size={20} aria-hidden />
            {s.label}
          </a>
        ))}
      </div>
    </Dialog>
  );
}
