import { Skeleton } from '@smy/ui';
import { useAuthImage } from './useAuthImage';

/** B47: himoyalangan rasm (sessiya bilan yuklanadi). Yuklanguncha — skeleton. */
export function AuthImage({
  url,
  alt,
  className,
}: {
  url: string;
  alt: string;
  className?: string;
}) {
  const img = useAuthImage(url);
  if (!img.src) return <Skeleton className="aspect-4/3 w-full rounded-md" />;
  return <img src={img.src} alt={alt} decoding="async" {...(className ? { className } : {})} />;
}
