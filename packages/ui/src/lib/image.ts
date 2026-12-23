export interface CompressOptions {
  /** Eng uzun tomon, px. */
  maxSize?: number;
  /** JPEG sifati 0..1. */
  quality?: number;
  /** Natija shu hajmdan oshsa sifat pasaytiriladi (docs/07: ≤ 3 MB). */
  maxBytes?: number;
  /**
   * Natija formati. `image/webp` — shaffoflik saqlanadi (mahsulot rasmlari);
   * brauzer WebP yozolmasa PNG qaytaradi, u ham katta bo'lsa — JPEG.
   */
  type?: 'image/jpeg' | 'image/webp';
  /** Markazdan kvadrat qilib qirqish (xodim rasmi). */
  square?: boolean;
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number, type: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Rasmni siqib bo‘lmadi'));
      },
      type,
      quality,
    );
  });
}

/** Rasmni brauzerda kichraytiradi (standart — JPEG). */
export async function compressImage(file: Blob, options: CompressOptions = {}): Promise<Blob> {
  const {
    maxSize = 1600,
    quality = 0.8,
    maxBytes = 3 * 1024 * 1024,
    type = 'image/jpeg',
    square = false,
  } = options;
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sw = square ? side : bitmap.width;
  const sh = square ? side : bitmap.height;
  const scale = Math.min(1, maxSize / Math.max(sw, sh));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas mavjud emas');
  const sx = (bitmap.width - sw) / 2;
  const sy = (bitmap.height - sh) / 2;
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  let q = quality;
  let blob = await canvasToBlob(canvas, q, type);
  // Sifat faqat JPEG/WebP ga ta'sir qiladi; PNG (WebP qo'llanmasa) — o'zgarmaydi.
  while (blob.size > maxBytes && q > 0.4 && blob.type !== 'image/png') {
    q -= 0.1;
    blob = await canvasToBlob(canvas, q, type);
  }
  if (blob.size > maxBytes && blob.type !== 'image/jpeg') {
    blob = await canvasToBlob(canvas, 0.7, 'image/jpeg');
  }
  return blob;
}
