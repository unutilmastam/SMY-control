/**
 * S5: ilova qulfining PIN-kodi (4 raqam). Faqat shu qurilmada: tuz + PBKDF2-SHA256 xeshi
 * localStorage'da, PIN o'zi hech qayerda saqlanmaydi. PIN — sessiya ustidagi qulf (sessiya
 * refresh cookie'da); 5 marta xato — chiqish, keyingi kirish faqat parol bilan.
 */
export const PIN_LENGTH = 4;
export const PIN_MAX_FAILS = 5;

import { PIN_KEY as KEY, hasPin } from './pinFlag';

export { hasPin };
const FAILS = 'smy.pin.fails';
const ITER = 120_000;

interface Stored {
  s: string;
  h: string;
}

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    // private rejim
  }
};

const hex = (b: ArrayBuffer | Uint8Array) =>
  Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), (x) =>
    x.toString(16).padStart(2, '0'),
  ).join('');

async function derive(pin: string, saltHex: string): Promise<string> {
  const salt = new Uint8Array((saltHex.match(/../g) ?? []).map((x) => parseInt(x, 16)));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER },
    key,
    256,
  );
  return hex(bits);
}

function stored(): Stored | null {
  const raw = read(KEY);
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<Stored>;
    return typeof v.s === 'string' && typeof v.h === 'string' ? { s: v.s, h: v.h } : null;
  } catch {
    return null;
  }
}

export const isPinShape = (pin: string) => new RegExp(`^\\d{${String(PIN_LENGTH)}}$`).test(pin);

export async function setPin(pin: string): Promise<void> {
  if (!isPinShape(pin)) throw new Error('PIN 4 raqam bo‘lishi kerak');
  const s = hex(crypto.getRandomValues(new Uint8Array(16)));
  write(KEY, JSON.stringify({ s, h: await derive(pin, s) }));
  write(FAILS, null);
}

export function clearPin(): void {
  write(KEY, null);
  write(FAILS, null);
}

export const pinFails = () => Number(read(FAILS) ?? '0') || 0;

/** `ok` — to'g'ri; `wrong` — xato (qolgan urinishlar bilan); `locked` — 5 xato, PIN o'chirildi. */
export async function verifyPin(
  pin: string,
): Promise<{ result: 'ok' } | { result: 'wrong'; left: number } | { result: 'locked' }> {
  const st = stored();
  if (!st) return { result: 'locked' };
  const h = await derive(pin, st.s);
  if (h === st.h) {
    write(FAILS, null);
    return { result: 'ok' };
  }
  const fails = pinFails() + 1;
  if (fails >= PIN_MAX_FAILS) {
    clearPin();
    return { result: 'locked' };
  }
  write(FAILS, String(fails));
  return { result: 'wrong', left: PIN_MAX_FAILS - fails };
}
