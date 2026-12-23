/**
 * Rasmni ulashish (Web Share: Telegram, WhatsApp, Galereya) — qo'llamasa yuklab olish (B45).
 * Natija: `shared` | `downloaded` | `cancelled`.
 */
export async function shareOrDownload(
  blob: Blob,
  filename: string,
  title: string,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], filename, { type: blob.type });
  const data: ShareData = { files: [file], title };
  if (typeof navigator.canShare === 'function' && navigator.canShare(data)) {
    try {
      await navigator.share(data);
      return 'shared';
    } catch {
      return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
  return 'downloaded';
}

/** PNG sahifalarni tizim chop etish oynasiga (A4) — PWA standalone'da ham (alohida oyna emas). */
export function printImages(urls: readonly string[]): void {
  const root = document.createElement('div');
  root.id = 'barff-doc-print';
  for (const u of urls) {
    const img = document.createElement('img');
    img.src = u;
    img.alt = '';
    root.append(img);
  }
  const style = document.createElement('style');
  style.textContent = `
@media screen { #barff-doc-print { display: none; } }
@media print {
  @page { size: A4; margin: 0; }
  body > *:not(#barff-doc-print) { display: none !important; }
  #barff-doc-print { display: block; background: #fff; }
  #barff-doc-print img { display: block; width: 100%; height: auto; page-break-after: always; }
  #barff-doc-print img:last-child { page-break-after: auto; }
}`;
  document.head.append(style);
  document.body.append(root);
  const cleanup = () => {
    root.remove();
    style.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  // Rasmlar yuklanib bo'lgach (blob URL — deyarli darhol).
  void Promise.all(
    [...root.querySelectorAll('img')].map((i) => i.decode().catch(() => undefined)),
  ).then(() => {
    window.print();
  });
  window.setTimeout(cleanup, 120_000);
}
