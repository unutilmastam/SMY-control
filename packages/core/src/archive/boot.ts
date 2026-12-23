import type { AuthSession } from '../auth/session';
import { canArchiveDocs, docsAutoEnabled } from './prefs';

/**
 * B63: kirgan foydalanuvchi uchun fon sinxronini ishga tushirish (sozlama yoqilgan bo'lsa).
 * Chiqib, qayta kirganda yana boshlanadi.
 */
export function bootDocArchive(session: AuthSession): void {
  let started = false;
  const check = () => {
    const status = session.getState().status;
    if (status === 'anonymous') started = false;
    if (
      started ||
      status !== 'authenticated' ||
      !canArchiveDocs(session.user?.role) ||
      !docsAutoEnabled()
    ) {
      return;
    }
    started = true;
    void import('./runner').then((m) => {
      m.startDocArchive(session);
    });
  };
  session.subscribe(check);
  check();
}
