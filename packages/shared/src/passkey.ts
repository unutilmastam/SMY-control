import { z } from 'zod';

/**
 * B98: passkey (WebAuthn) — SMY Control'ga Face ID / Touch ID bilan kirish (faqat VENDOR).
 * Brauzer javobi (`@simplewebauthn/browser`) tuzilishi; kriptografik tekshiruv — serverda.
 */
const b64u = (max: number) =>
  z
    .string()
    .max(max)
    .regex(/^[A-Za-z0-9_-]*$/);

const TRANSPORTS = ['ble', 'cable', 'hybrid', 'internal', 'nfc', 'smart-card', 'usb'] as const;
export const passkeyTransportSchema = z.enum(TRANSPORTS);

const credentialBase = {
  id: b64u(1024),
  rawId: b64u(1024),
  type: z.literal('public-key'),
  clientExtensionResults: z.object({}).loose(),
  authenticatorAttachment: z.enum(['platform', 'cross-platform']).optional(),
};

export const passkeyRegistrationResponseSchema = z.object({
  ...credentialBase,
  response: z.object({
    clientDataJSON: b64u(8192),
    attestationObject: b64u(32768),
    authenticatorData: b64u(32768).optional(),
    transports: z.array(passkeyTransportSchema).max(8).optional(),
    publicKeyAlgorithm: z.number().int().optional(),
    publicKey: b64u(8192).optional(),
  }),
});

export const passkeyAuthenticationResponseSchema = z.object({
  ...credentialBase,
  response: z.object({
    clientDataJSON: b64u(8192),
    authenticatorData: b64u(8192),
    signature: b64u(4096),
    userHandle: b64u(1024).optional(),
  }),
});

/** Imzolangan "chipta" (5 daq): challenge serverda saqlanmaydi. */
export const passkeyTicketSchema = z.string().min(20).max(2048);

export const passkeyOptionsResponseSchema = z.object({
  /** `PublicKeyCredential{Creation,Request}OptionsJSON` — brauzerga to'g'ridan-to'g'ri. */
  options: z.object({ challenge: z.string() }).loose(),
  ticket: passkeyTicketSchema,
});

export const passkeyRegisterVerifySchema = z.object({
  ticket: passkeyTicketSchema,
  response: passkeyRegistrationResponseSchema,
  label: z.string().trim().min(1).max(120).optional(),
});

export const passkeyLoginVerifySchema = z.object({
  ticket: passkeyTicketSchema,
  response: passkeyAuthenticationResponseSchema,
});

export const passkeyItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  createdAt: z.string(),
  lastUsedAt: z.string().nullable(),
});
export type PasskeyItem = z.infer<typeof passkeyItemSchema>;

export const passkeyListSchema = z.object({ items: z.array(passkeyItemSchema) });
