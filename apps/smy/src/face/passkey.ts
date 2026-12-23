import { http, type AuthSession } from '@smy/core';
import {
  authTokenResponseSchema,
  passkeyItemSchema,
  passkeyListSchema,
  passkeyOptionsResponseSchema,
  type AuthTokenResponse,
} from '@smy/shared';
import type * as WebAuthnBrowser from '@simplewebauthn/browser';
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

/**
 * B98: Face ID (WebAuthn passkey). iPhone'da tizimning o'z Face ID oynasi chiqadi; yuz tasviri
 * hech qayerga yuborilmaydi — qurilma faqat imzo beradi. Kutubxona faqat kerak bo'lganda yuklanadi.
 */
const DEVICE_FLAG = 'smy.faceid';
const ASKED_FLAG = 'smy.faceid.asked';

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
    // private rejim — eslab qolinmaydi
  }
};

/** Shu qurilmada Face ID yoqilganmi (faqat ko'rinish uchun belgi; server baribir tekshiradi). */
export const faceIdOnDevice = () => read(DEVICE_FLAG) === '1';
export const setFaceIdOnDevice = (on: boolean) => {
  write(DEVICE_FLAG, on ? '1' : null);
};
export const faceIdAsked = () => read(ASKED_FLAG) === '1';
export const setFaceIdAsked = () => {
  write(ASKED_FLAG, '1');
};

/** Qurilmada yuz/barmoq bilan tasdiqlovchi (Face ID, Touch ID, Android biometriya) bormi. */
export async function faceIdSupported(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const pkc = (window as { PublicKeyCredential?: Partial<typeof PublicKeyCredential> })
    .PublicKeyCredential;
  if (!pkc?.isUserVerifyingPlatformAuthenticatorAvailable) return false;
  try {
    return await pkc.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/** Foydalanuvchi bekor qildi (yoki vaqt tugadi) — xato emas, jim qaytamiz. */
export function isCancel(e: unknown): boolean {
  return e instanceof Error && (e.name === 'NotAllowedError' || e.name === 'AbortError');
}

interface Prepared {
  at: number;
  ticket: string;
  options: Record<string, unknown>;
  lib: typeof WebAuthnBrowser;
}

/** Chipta 5 daqiqa amal qiladi — 4 daqiqadan eskisi qayta olinadi. */
const FRESH_MS = 4 * 60_000;
const fresh = (p: Prepared | null): p is Prepared => p !== null && Date.now() - p.at < FRESH_MS;

let loginPrep: Prepared | null = null;
let registerPrep: Prepared | null = null;

/**
 * Safari Face ID oynasini faqat bosishdan darhol keyin ochadi: kutubxona va server "chiptasi"
 * oldindan tayyorlab qo'yiladi, bosilganda tarmoq kutilmaydi.
 */
export async function prepareFaceIdLogin(): Promise<void> {
  if (fresh(loginPrep)) return;
  const [lib, res] = await Promise.all([
    import('@simplewebauthn/browser'),
    http('/auth/passkey/login/options', passkeyOptionsResponseSchema, { method: 'POST' }),
  ]);
  loginPrep = { at: Date.now(), lib, ...res };
}

export async function prepareFaceIdRegister(session: AuthSession): Promise<void> {
  if (fresh(registerPrep)) return;
  const [lib, res] = await Promise.all([
    import('@simplewebauthn/browser'),
    session.request('/auth/passkey/register/options', passkeyOptionsResponseSchema, {
      method: 'POST',
    }),
  ]);
  registerPrep = { at: Date.now(), lib, ...res };
}

/**
 * Face ID bilan kirish: tizim oynasi → server tekshiruvi. Token javobi qaytariladi — sessiyaga
 * "Ochildi" animatsiyasidan keyin qo'llanadi (`session.apply`).
 */
export async function loginWithFaceId(): Promise<AuthTokenResponse> {
  if (!fresh(loginPrep)) await prepareFaceIdLogin();
  const prep = loginPrep;
  loginPrep = null; // chipta bir martalik
  if (!prep) throw new Error('passkey: tayyor emas');
  const response = await prep.lib.startAuthentication({
    optionsJSON: prep.options as unknown as PublicKeyCredentialRequestOptionsJSON,
  });
  return http('/auth/passkey/login/verify', authTokenResponseSchema, {
    method: 'POST',
    body: { ticket: prep.ticket, response },
  });
}

/** Shu qurilmani qo'shish (kirgan VENDOR). */
export async function registerFaceId(session: AuthSession) {
  if (!fresh(registerPrep)) await prepareFaceIdRegister(session);
  const prep = registerPrep;
  registerPrep = null;
  if (!prep) throw new Error('passkey: tayyor emas');
  const response = await prep.lib.startRegistration({
    optionsJSON: prep.options as unknown as PublicKeyCredentialCreationOptionsJSON,
  });
  const item = await session.request('/auth/passkey/register/verify', passkeyItemSchema, {
    method: 'POST',
    body: { ticket: prep.ticket, response },
  });
  setFaceIdOnDevice(true);
  return item;
}

export const passkeysQuery = (session: AuthSession) =>
  queryOptions({
    queryKey: ['vendor', 'passkeys'],
    queryFn: ({ signal }) => session.request('/auth/passkeys', passkeyListSchema, { signal }),
  });

export function removePasskey(session: AuthSession, id: string) {
  return session.request(
    `/auth/passkeys/${encodeURIComponent(id)}`,
    z.object({ ok: z.literal(true) }),
    {
      method: 'DELETE',
    },
  );
}
