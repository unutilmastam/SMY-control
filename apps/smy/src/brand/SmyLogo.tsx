import { useId } from 'react';

/**
 * B108: SMY CONTROL belgisi — olti burchak ichida geometrik "S" (mijoz namunasi asosida, SVG).
 * Ranglar brend palitrasidan (design/tokens.css `--smy-*`); kichik o'lchamda ham o'qiladi.
 */
export function SmyLogo({ className, title }: { className?: string; title?: string }) {
  const id = useId();
  const red = `${id}r`;
  const white = `${id}w`;
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={red} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF3B52" />
          <stop offset="1" stopColor="var(--smy-neon-2, #C9152C)" />
        </linearGradient>
        <linearGradient id={white} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#C9CDD6" />
        </linearGradient>
      </defs>
      <path d="M32 2 58 17v30L32 62 6 47V17Z" fill={`url(#${red})`} />
      <path d="M32 9 52 20.5v23L32 55 12 43.5v-23Z" fill="var(--smy-ink, #10121B)" />
      <path
        d="M47 19.5H26l-9 5.25 10 5.75M37 33.5l10 5.75-9 5.25H17"
        fill="none"
        stroke={`url(#${white})`}
        strokeWidth="7"
        strokeLinejoin="bevel"
      />
      <path d="m26.2 30 11.6 6.6" stroke={`url(#${red})`} strokeWidth="7" />
    </svg>
  );
}
