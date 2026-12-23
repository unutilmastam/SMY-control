import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker&url';

GlobalWorkerOptions.workerSrc = workerUrl;

/**
 * PDF (nakladnoy) → sahifa rasmlari (B45). pdf.js faqat shu modul yuklanganda keladi
 * (nakladnoy oynasi ochilganda) — boshlang'ich bundle'ga tushmaydi (docs/15 §C).
 */
export async function pdfToPngPages(bytes: ArrayBuffer, scale = 2): Promise<Blob[]> {
  const task = getDocument({ data: new Uint8Array(bytes) });
  const doc = await task.promise;
  try {
    const pages: Blob[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport, background: '#ffffff' }).promise;
      pages.push(await toPng(canvas));
      page.cleanup();
    }
    return pages;
  } finally {
    void task.destroy();
  }
}

/** Bir nechta sahifani ustma-ust bitta rasmga (ulashish uchun bitta fayl). */
export async function stackPng(pages: readonly Blob[]): Promise<Blob> {
  if (pages.length === 1 && pages[0]) return pages[0];
  const bitmaps = await Promise.all(pages.map((p) => createImageBitmap(p)));
  const w = Math.max(...bitmaps.map((b) => b.width));
  const h = bitmaps.reduce((sum, b) => sum + b.height, 0);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas yo‘q');
  let y = 0;
  for (const b of bitmaps) {
    ctx.drawImage(b, 0, y);
    y += b.height;
  }
  return toPng(canvas);
}

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('PNG yaratilmadi'));
    }, 'image/png');
  });
}
