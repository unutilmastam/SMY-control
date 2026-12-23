import { IconButton, useTheme } from '@smy/ui';
import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * Dizayn v5 (docs/17 §1, topbar): kompyuter/planshetda sarlavhadagi tez mavzu almashtirgich.
 * Tanlov saqlanadi (ThemeProvider). To'liq tanlov (tizim) — Sozlamalarda.
 */
export function HeaderThemeButton() {
  const { t } = useTranslation();
  const { resolved, setMode } = useTheme();
  const dark = resolved === 'dark';
  return (
    <IconButton
      variant="ghost"
      className="hidden md:inline-flex"
      label={dark ? t('settings.themeLight') : t('settings.themeDark')}
      icon={dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
      onClick={() => {
        setMode(dark ? 'light' : 'dark');
      }}
    />
  );
}
