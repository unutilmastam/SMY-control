/**
 * Kutilmagan (5xx) xatolar hisoblagichi — SMY ilovasidagi "Tizim salomatligi" (docs/09 §7).
 * Xotirada, oxirgi 24 soat; jarayon qayta ishga tushsa nolga tushadi.
 */
const WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 5000;
const stamps: number[] = [];

export function recordServerError(at = Date.now()): void {
  stamps.push(at);
  if (stamps.length > MAX_ENTRIES) stamps.splice(0, stamps.length - MAX_ENTRIES);
}

export function serverErrorsLast24h(now = Date.now()): number {
  while (stamps.length > 0 && (stamps[0] ?? now) < now - WINDOW_MS) stamps.shift();
  return stamps.length;
}
