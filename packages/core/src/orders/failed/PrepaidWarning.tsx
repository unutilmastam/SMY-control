import { TriangleAlert } from 'lucide-react';

/**
 * B101: bekor/rad qilishdan oldin — buyurtma uchun oldindan pul olingan bo'lsa ogohlantirish
 * (pul magazinga qaytadi, kassadan yoki agent qo'lidan chiqadi).
 */
export function PrepaidWarning({ text }: { text: string }) {
  return (
    <p
      role="alert"
      data-testid="prepaid-warning"
      className="flex items-start gap-2.5 rounded-md border border-warning/40 bg-warning-soft px-3 py-2.5 text-sm font-medium text-1"
    >
      <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />
      <span>{text}</span>
    </p>
  );
}
