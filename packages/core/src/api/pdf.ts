import type { AuthSession } from '../auth/session';

/**
 * PDF ni (kvitansiya, nakladnoy) Bearer bilan yuklab, yangi oynada ochadi (Blob URL).
 * Oyna darhol ochiladi — iOS Safari popup blokerini chetlab o'tish uchun, manzil keyin beriladi.
 */
export async function openPdf(session: AuthSession, path: string): Promise<void> {
  const win = window.open('', '_blank');
  try {
    const blob = await session.download(path);
    const url = URL.createObjectURL(blob);
    if (win) win.location.href = url;
    else window.location.assign(url);
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 60_000);
  } catch (e) {
    win?.close();
    throw e;
  }
}
