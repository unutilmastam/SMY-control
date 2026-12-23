import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { useState } from 'react';
import { Input, type InputProps } from './Input';
import { useUiStrings } from '../lib/ui-strings';

export interface PasswordInputProps extends Omit<InputProps, 'type' | 'iconRight'> {
  showLabel?: string;
  hideLabel?: string;
}

/** Parol maydoni: ko'rsatish/yashirish tugmasi (44×44) bilan. */
export function PasswordInput({
  showLabel,
  hideLabel,
  iconLeft = <LockKeyhole aria-hidden />,
  ...props
}: PasswordInputProps) {
  const ui = useUiStrings();
  showLabel ??= ui.showPassword;
  hideLabel ??= ui.hidePassword;
  const [visible, setVisible] = useState(false);
  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      iconLeft={iconLeft}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      iconRight={
        <button
          type="button"
          aria-label={visible ? hideLabel : showLabel}
          aria-pressed={visible}
          onClick={() => {
            setVisible((v) => !v);
          }}
          className="-mr-2.5 grid size-11 cursor-pointer place-items-center rounded-md text-3 transition-colors duration-(--dur) hover:text-1 focus-visible:outline-none focus-visible:shadow-ring"
        >
          {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
        </button>
      }
    />
  );
}
