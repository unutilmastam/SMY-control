import { Monitor, Moon, Sun } from 'lucide-react';
import { SegmentedControl } from '../components/SegmentedControl';
import { isThemeMode } from './theme';
import { useTheme } from './ThemeProvider';

export interface ThemeToggleProps {
  className?: string;
  /** Faqat ikonkalar (tor joylar uchun). */
  compact?: boolean;
  size?: 'sm' | 'md';
  /** Tarjima qilingan yorliqlar (i18n). */
  labels?: { group: string; light: string; dark: string; system: string };
}

const DEFAULT_LABELS = { group: 'Mavzu', light: "Yorug'", dark: "Qorong'i", system: 'Tizim' };

export function ThemeToggle({
  className,
  compact = false,
  size = 'md',
  labels = DEFAULT_LABELS,
}: ThemeToggleProps) {
  const { mode, setMode } = useTheme();
  return (
    <SegmentedControl
      className={className}
      aria-label={labels.group}
      value={mode}
      onValueChange={(v) => {
        if (isThemeMode(v)) setMode(v);
      }}
      iconOnly={compact}
      size={size}
      items={[
        { value: 'light', label: labels.light, icon: <Sun aria-hidden /> },
        { value: 'dark', label: labels.dark, icon: <Moon aria-hidden /> },
        { value: 'system', label: labels.system, icon: <Monitor aria-hidden /> },
      ]}
    />
  );
}
