import { notificationListSchema } from '@smy/shared';
import { toast } from '@smy/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { sfxAlert, sfxError, sfxNotify, sfxSuccess, sfxTap, unlockAudio } from '../face/sfx';

const TAP_TARGET = 'button, a[href], [role="switch"], [role="tab"], select, summary';

/**
 * S3: ovoz va effektlar (Sozlamalar → "Ovoz effektlari" bilan o'chiriladi):
 *  - tugma/havola bosilganda yumshoq "tik";
 *  - saqlash/amal muvaffaqiyatli — ko'tariluvchi tovush, xato — past tovush;
 *  - yangi bildirishnoma kelganda qo'ng'iroqcha + ekranda xabar (oflayn bo'lsa — ogohlantirish).
 */
export function Effects() {
  const qc = useQueryClient();

  useEffect(() => {
    let last = 0;
    const onDown = (e: PointerEvent) => {
      unlockAudio();
      const el = e.target instanceof Element ? e.target.closest(TAP_TARGET) : null;
      if (!el || el.hasAttribute('disabled')) return;
      const now = performance.now();
      if (now - last < 60) return;
      last = now;
      sfxTap();
    };
    document.addEventListener('pointerdown', onDown, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onDown);
    };
  }, []);

  useEffect(() => {
    return qc.getMutationCache().subscribe((ev) => {
      if (ev.type !== 'updated') return;
      const st = ev.mutation.state.status;
      if (ev.action.type === 'success' && st === 'success') sfxSuccess();
      if (ev.action.type === 'error' && st === 'error') sfxError();
    });
  }, [qc]);

  useEffect(() => {
    let prevUnread: number | null = null;
    let prevTop: number | null = null;
    return qc.getQueryCache().subscribe((ev) => {
      if (ev.type !== 'updated' || ev.action.type !== 'success') return;
      const [k0, k1] = ev.query.queryKey as readonly unknown[];
      if (k0 !== 'notifications' || k1 !== 'badge') return;
      const parsed = notificationListSchema.safeParse(ev.query.state.data);
      if (!parsed.success) return;
      const { unread, items } = parsed.data;
      const top = items[0];
      if (
        prevUnread !== null &&
        prevTop !== null &&
        top &&
        top.id > prevTop &&
        unread > prevUnread
      ) {
        if (top.type === 'PROJECT_OFFLINE' || top.type === 'LICENSE_EXPIRED') {
          sfxAlert();
          toast.error(top.title);
        } else {
          sfxNotify();
          toast.info(top.title);
        }
      }
      prevUnread = unread;
      prevTop = top?.id ?? 0;
    });
  }, [qc]);

  return null;
}
