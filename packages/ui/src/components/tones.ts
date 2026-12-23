import type { StatusTone } from '@smy/shared';

/** Holat tonlari → Tailwind klasslari (tokenlar orqali). Klass nomlari to'liq yozilishi shart. */
export const statusToneClass: Record<StatusTone, string> = {
  new: 'bg-st-new-bg text-st-new',
  confirmed: 'bg-st-confirmed-bg text-st-confirmed',
  picking: 'bg-st-picking-bg text-st-picking',
  issue: 'bg-st-issue-bg text-st-issue',
  ready: 'bg-st-ready-bg text-st-ready',
  assigned: 'bg-st-assigned-bg text-st-assigned',
  accepted: 'bg-st-accepted-bg text-st-accepted',
  way: 'bg-st-way-bg text-st-way',
  done: 'bg-st-done-bg text-st-done',
  failed: 'bg-st-failed-bg text-st-failed',
  rejected: 'bg-st-rejected-bg text-st-rejected',
  cancelled: 'bg-st-cancelled-bg text-st-cancelled',
};

/** Kanban kartasining chap chizig'i va h.k. uchun. */
export const statusBorderClass: Record<StatusTone, string> = {
  new: 'border-l-st-new',
  confirmed: 'border-l-st-confirmed',
  picking: 'border-l-st-picking',
  issue: 'border-l-st-issue',
  ready: 'border-l-st-ready',
  assigned: 'border-l-st-assigned',
  accepted: 'border-l-st-accepted',
  way: 'border-l-st-way',
  done: 'border-l-st-done',
  failed: 'border-l-st-failed',
  rejected: 'border-l-st-rejected',
  cancelled: 'border-l-st-cancelled',
};

/** To'liq rangli (tugma, belgi): holatga olib boradigan amal shu rangda. */
export const statusSolidClass: Record<StatusTone, string> = {
  new: 'bg-st-new text-on-status',
  confirmed: 'bg-st-confirmed text-on-status',
  picking: 'bg-st-picking text-on-status',
  issue: 'bg-st-issue text-on-status',
  ready: 'bg-st-ready text-on-status',
  assigned: 'bg-st-assigned text-on-status',
  accepted: 'bg-st-accepted text-on-status',
  way: 'bg-st-way text-on-status',
  done: 'bg-st-done text-on-status',
  failed: 'bg-st-failed text-on-status',
  rejected: 'bg-st-rejected text-on-status',
  cancelled: 'bg-st-cancelled text-on-status',
};

/** Kichik nuqta (ustun sarlavhasi, ro'yxat). */
export const statusDotClass: Record<StatusTone, string> = {
  new: 'bg-st-new',
  confirmed: 'bg-st-confirmed',
  picking: 'bg-st-picking',
  issue: 'bg-st-issue',
  ready: 'bg-st-ready',
  assigned: 'bg-st-assigned',
  accepted: 'bg-st-accepted',
  way: 'bg-st-way',
  done: 'bg-st-done',
  failed: 'bg-st-failed',
  rejected: 'bg-st-rejected',
  cancelled: 'bg-st-cancelled',
};

export type AccentTone = StatusTone | 'primary' | 'danger' | 'warning' | 'info' | 'neutral';

export const accentToneClass: Record<AccentTone, string> = {
  ...statusToneClass,
  primary: 'bg-primary-soft text-primary',
  danger: 'bg-danger-soft text-danger',
  warning: 'bg-warning-soft text-warning',
  info: 'bg-info-soft text-info',
  neutral: 'bg-surface-2 text-2',
};

/** Rangli gradient plitka (KPI ikonkasi, bosh sahifa tugmalari) — oq ikonka/matn bilan. */
export type TileTone = 'green' | 'blue' | 'purple' | 'orange' | 'red' | 'teal';

export const tileToneClass: Record<TileTone, string> = {
  green: 'bg-grad-green shadow-sm text-on-tile',
  blue: 'bg-grad-blue shadow-sm text-on-tile',
  purple: 'bg-grad-purple shadow-sm text-on-tile',
  orange: 'bg-grad-orange shadow-sm text-on-tile',
  red: 'bg-grad-red shadow-sm text-on-tile',
  teal: 'bg-grad-teal shadow-sm text-on-tile',
};

/** Dizayn v5: och fon + rangli kontur ikonka (KPI doirasi, bildirishnoma, menyu plitkasi). */
export const tileSoftClass: Record<TileTone, string> = {
  green: 'bg-success-soft text-success',
  blue: 'bg-primary-soft text-primary',
  purple: 'bg-purple-soft text-purple',
  orange: 'bg-warning-soft text-warning',
  red: 'bg-danger-soft text-danger',
  teal: 'bg-cyan-soft text-cyan',
};

/** Ma'no tonini plitka rangiga o'girish (KPI kartalari uchun). */
export const accentTile: Record<AccentTone, TileTone | null> = {
  primary: 'blue',
  done: 'green',
  way: 'blue',
  new: 'blue',
  info: 'blue',
  accepted: 'teal',
  confirmed: 'purple',
  ready: 'purple',
  assigned: 'blue',
  picking: 'orange',
  warning: 'orange',
  issue: 'orange',
  danger: 'red',
  failed: 'red',
  rejected: 'red',
  cancelled: null,
  neutral: 'teal',
};
