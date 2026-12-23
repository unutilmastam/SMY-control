import type { DeliveryProof } from '@smy/shared';
import { Card, Sheet, Skeleton, cn } from '@smy/ui';
import { useAuthImage } from '../files/useAuthImage';
import { Camera, PenLine } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * B39: kuryer topshirganda olgan yuk rasmi va qabul qiluvchi imzosi
 * (admin va agent buyurtma tafsilotida). Bosilsa — to'liq o'lchamda yangi oynada.
 */
export function DeliveryProofCard({ proof }: { proof: DeliveryProof | null | undefined }) {
  const { t } = useTranslation();
  if (!proof || (!proof.photoUrl && !proof.signatureUrl)) return null;
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-heading text-md font-bold">{t('orders.proof.title')}</h2>
      <div className="grid grid-cols-2 gap-3">
        {proof.photoUrl ? (
          <ProofTile
            href={proof.photoUrl}
            label={t('orders.proof.photo')}
            icon={<Camera aria-hidden />}
            className="object-cover"
          />
        ) : null}
        {proof.signatureUrl ? (
          <ProofTile
            href={proof.signatureUrl}
            label={t('orders.proof.signature')}
            icon={<PenLine aria-hidden />}
            className="bg-white object-contain p-2"
          />
        ) : null}
      </div>
      {proof.receivedBy ? (
        <p className="text-sm text-2">
          {t('orders.proof.receivedBy')}:{' '}
          <span className="font-semibold text-1">{proof.receivedBy}</span>
        </p>
      ) : null}
    </Card>
  );
}

function ProofTile({
  href,
  label,
  icon,
  className,
}: {
  href: string;
  label: string;
  icon: ReactNode;
  className: string;
}) {
  const { t } = useTranslation();
  // B47: fayl sessiya bilan yuklanadi (to'g'ridan-to'g'ri havola 401 beradi).
  const img = useAuthImage(href);
  const [big, setBig] = useState(false);
  return (
    <>
      <button
        type="button"
        disabled={!img.src && !img.error}
        onClick={() => {
          if (img.error) {
            void img.retry();
            return;
          }
          if (img.src) setBig(true);
        }}
        className="group flex cursor-pointer flex-col gap-1.5 rounded-md text-left focus-visible:shadow-ring focus-visible:outline-none disabled:cursor-default"
        aria-label={label}
      >
        {img.src ? (
          <img
            src={img.src}
            alt={label}
            decoding="async"
            className={cn('aspect-4/3 w-full rounded-md border border-border', className)}
          />
        ) : img.error ? (
          <span className="grid aspect-4/3 w-full place-items-center rounded-md border border-border bg-surface-2 p-2 text-center text-sm text-danger">
            {t('common.retry')}
          </span>
        ) : (
          <Skeleton className="aspect-4/3 w-full rounded-md" />
        )}
        <span className="flex items-center gap-1.5 text-sm font-medium text-2 [&_svg]:size-4">
          {icon}
          {label}
        </span>
      </button>
      {big && img.src ? (
        <Sheet open onOpenChange={setBig} side="bottom" title={label} className="max-h-[92dvh]">
          <img
            src={img.src}
            alt={label}
            className={cn('mx-auto max-h-[75dvh] w-auto max-w-full rounded-md pb-4', className)}
          />
        </Sheet>
      ) : null}
    </>
  );
}
