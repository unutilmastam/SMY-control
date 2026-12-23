import { UZ_PHONE_PREFIX, formatUzPhone, toE164UzPhone } from '@smy/shared';
import { Phone } from 'lucide-react';
import { Input, type InputProps } from './Input';

export interface PhoneInputProps extends Omit<
  InputProps,
  'value' | 'onChange' | 'type' | 'inputMode'
> {
  /** Har qanday ko'rinishdagi raqam (E.164 tavsiya etiladi). */
  value: string;
  /** formatted — "+998 90 123 45 67", e164 — to'liq bo'lsa "+998901234567", aks holda null. */
  onValueChange: (formatted: string, e164: string | null) => void;
}

/** +998 maskali telefon maydoni. */
export function PhoneInput({ value, onValueChange, ...props }: PhoneInputProps) {
  const display = value === '' ? '' : formatUzPhone(value);
  return (
    <Input
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      placeholder={`${UZ_PHONE_PREFIX} 90 123 45 67`}
      iconLeft={<Phone aria-hidden />}
      value={display}
      onFocus={() => {
        if (value === '') onValueChange(UZ_PHONE_PREFIX, null);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        // Faqat prefiksning bir qismi qoldi ("+99", "+998") — prefiksni tiklaymiz.
        // "9" kabi raqam bilan boshlansa (prefiks hali chizilmagan) — raqam yo'qolmasin.
        const t = raw.trim();
        if (t === '' || (t.startsWith('+') && t.length <= UZ_PHONE_PREFIX.length)) {
          onValueChange(UZ_PHONE_PREFIX, null);
          return;
        }
        const formatted = formatUzPhone(raw);
        onValueChange(formatted, toE164UzPhone(formatted));
      }}
      {...props}
    />
  );
}
