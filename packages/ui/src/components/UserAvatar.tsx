import { useState } from 'react';
import { cn } from '../lib/cn';

/** "Ali Valiyev" → "AV". */
export function nameInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + second).toUpperCase() || '?';
}

export interface UserAvatarProps {
  name: string;
  src?: string | null | undefined;
  /** O'lcham va matn klassi (masalan `size-14 text-lg`). */
  className?: string;
}

/**
 * Profil rasmi (B25, R15): rasm bo'lsa — rasm, yo'q yoki yuklanmasa — bosh harflar.
 * Bezak: `aria-hidden` (ism yonida yoziladi).
 */
export function UserAvatar({ name, src, className }: UserAvatarProps) {
  const [broken, setBroken] = useState<string | null>(null);
  const show = src && broken !== src ? src : null;
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-primary-soft font-semibold text-primary',
        className,
      )}
    >
      {show ? (
        <img
          src={show}
          alt=""
          className="size-full object-cover"
          decoding="async"
          onError={() => {
            setBroken(show);
          }}
        />
      ) : (
        nameInitials(name)
      )}
    </span>
  );
}
