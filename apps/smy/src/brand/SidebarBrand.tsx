import { Crown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SmyLogo } from './SmyLogo';

export { SmyLogo };

/** B108: kompyuter yon menyusi tepasi — SMY CONTROL logosi va yozuvi. */
export function SidebarBrand() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-2 pt-2 pb-3 text-center">
      <SmyLogo className="size-14" />
      <span className="font-heading text-lg leading-tight font-extrabold tracking-[0.02em] text-sidebar-fg">
        SMY CONTROL
      </span>
      <span className="text-xs text-sidebar-muted">{t('smy.ui.pro.brandSub')}</span>
    </div>
  );
}

/** B108: yon menyu pastidagi "Premium" paneli (brend bloki, amal emas). */
export function SidebarPremium() {
  const { t } = useTranslation();
  return (
    <div className="relative mb-3 flex items-center gap-3 overflow-hidden rounded-xl bg-(--smy-ink-2) px-3.5 py-3">
      <span
        aria-hidden
        className="pointer-events-none absolute -right-8 -bottom-10 size-28 rounded-full bg-(--smy-neon) opacity-25 blur-2xl"
      />
      <Crown aria-hidden className="size-6 shrink-0 fill-(--smy-orange) text-(--smy-orange)" />
      <span className="relative min-w-0">
        <span className="block truncate text-sm font-bold text-sidebar-fg">SMY CONTROL</span>
        <span className="block truncate text-xs text-sidebar-muted">{t('smy.ui.pro.premium')}</span>
      </span>
    </div>
  );
}
