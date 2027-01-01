/** `t.me/kanal`, `https://t.me/kanal`, `kanal` → `@kanal`. Bo'sh → null. */
export function normTelegram(v: string): string | null | false {
  const t = v.trim();
  if (!t) return null;
  const m = /^(?:https?:\/\/)?(?:t\.me\/|telegram\.me\/)?@?([A-Za-z0-9_]{5,32})\/?$/.exec(t);
  return m ? `@${m[1]}` : false;
}
/** Instagram/YouTube havolasi: `instagram.com/x` → `https://instagram.com/x`. Bo'sh → null. */
export function normLink(v: string, kind: 'instagram' | 'youtube'): string | null | false {
  let t = v.trim();
  if (!t) return null;
  if (kind === 'instagram' && /^@?[A-Za-z0-9_.]{1,30}$/.test(t))
    t = `instagram.com/${t.replace(/^@/, '')}`;
  if (kind === 'youtube' && /^@[A-Za-z0-9_.-]{3,30}$/.test(t)) t = `youtube.com/${t}`;
  if (!/^https?:\/\//.test(t)) t = `https://${t}`;
  t = t.replace(/^http:\/\//, 'https://');
  const ok =
    kind === 'instagram'
      ? /^https:\/\/(www\.)?instagram\.com\/\S+$/.test(t)
      : /^https:\/\/((www|m)\.)?(youtube\.com|youtu\.be)\/\S+$/.test(t);
  return ok && t.length <= 255 ? t : false;
}
