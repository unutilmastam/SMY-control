import { useEffect } from 'react';
import { Toaster as Sonner } from 'sonner';
import { MQ_PHONE, useMediaQuery } from '../lib/useMediaQuery';
import { useTheme } from '../theme/ThemeProvider';

/** B28: bildirishnoma 3 soniya ko'rinadi (R9). */
export const TOAST_DURATION_MS = 3000;
/** Chapga yoki o'ngga surib yopiladi (SAVOLLAR 137). */
export const TOAST_SWIPE: ('left' | 'right')[] = ['left', 'right'];

/** Sonner Toaster (alohida chunk — `Toast.tsx` dangasa yuklaydi). */
export function ToasterImpl({ onReady }: { onReady: () => void }) {
  // Sonner obunasi bola effektida — bu effekt undan keyin ishlaydi: endi toast yo'qolmaydi.
  useEffect(onReady, [onReady]);
  const isPhone = useMediaQuery(MQ_PHONE);
  const { resolved } = useTheme();
  return (
    <Sonner
      theme={resolved}
      // B28 (docs/16 R9): tepadan tushadi; 3 s da o'zi yo'qoladi yoki yon tomonga surib yopiladi.
      // Pastga surish yopmaydi (u sahifani aylantiradi). Kamaytirilgan harakat — Sonner o'zi.
      position={isPhone ? 'top-center' : 'top-right'}
      offset={24}
      mobileOffset={{ top: 'calc(var(--safe-top) + 8px)', left: 12, right: 12 }}
      swipeDirections={TOAST_SWIPE}
      duration={TOAST_DURATION_MS}
      closeButton={!isPhone}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-full items-start gap-3 rounded-lg border border-border bg-bg-elevated p-4 text-sm text-1 shadow-lg font-body',
          title: 'font-semibold',
          description: 'text-2',
          icon: 'mt-0.5',
          success: '[&_[data-icon]]:text-success',
          error: '[&_[data-icon]]:text-danger',
          warning: '[&_[data-icon]]:text-warning',
          info: '[&_[data-icon]]:text-info',
          actionButton:
            'ml-auto rounded-sm bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary',
          cancelButton: 'rounded-sm bg-surface-2 px-3 py-1.5 text-xs font-semibold text-2',
          closeButton: 'bg-surface border-border text-2',
        },
      }}
    />
  );
}
