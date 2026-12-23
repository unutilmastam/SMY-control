import { cn } from '@smy/ui';
import { Gift } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** B75: "Bonus · Bepul" belgisi — buyurtma qatorlarida. */
export function BonusTag({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-xs font-bold text-success',
        className,
      )}
    >
      <Gift aria-hidden className="size-3.5" />
      {t('bonus.badge')} · {t('bonus.free')}
    </span>
  );
}

/** Bonus qatorlari kaliti (bir mahsulot pullik va bonus bo'lib ikki marta kelishi mumkin). */
export function itemKey(i: { productId: string; isBonus?: boolean | undefined }): string {
  return i.isBonus === true ? `${i.productId}:bonus` : i.productId;
}
