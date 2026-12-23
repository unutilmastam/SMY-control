import { encode } from 'uqr';

/** QR matritsasi (true — qora modul). Chek havolasi uchun (docs/14 §3.2). */
export function qrMatrix(text: string): boolean[][] {
  return encode(text, { ecc: 'M', border: 2 }).data;
}

/** SVG `path` — har qora modul 1×1 kvadrat (viewBox = o'lcham). */
export function qrPath(matrix: boolean[][]): string {
  let d = '';
  matrix.forEach((row, y) => {
    row.forEach((on, x) => {
      if (on) d += `M${String(x)} ${String(y)}h1v1h-1z`;
    });
  });
  return d;
}
