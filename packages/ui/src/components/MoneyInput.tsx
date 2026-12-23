import { CURRENCY_SUFFIX, groupDigits, parseMoney } from '@smy/shared';
import { Input, type InputProps } from './Input';

export interface MoneyInputProps extends Omit<
  InputProps,
  'value' | 'onChange' | 'type' | 'inputMode' | 'suffix'
> {
  /** Butun so'm. */
  value: number | null;
  onValueChange: (value: number | null) => void;
}

/** Summa maydoni: "1 250 000" ko'rinishida guruhlanadi, qiymat — butun son. */
export function MoneyInput({ value, onValueChange, ...props }: MoneyInputProps) {
  return (
    <Input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      suffix={CURRENCY_SUFFIX}
      className="tabular-nums"
      value={value === null ? '' : groupDigits(value)}
      onChange={(e) => {
        onValueChange(parseMoney(e.target.value));
      }}
      {...props}
    />
  );
}
