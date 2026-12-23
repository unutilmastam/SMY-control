import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Chip } from './Chip';
import { Input } from './Input';
import { MoneyInput } from './MoneyInput';
import { PhoneInput } from './PhoneInput';
import { SegmentedControl } from './SegmentedControl';
import { Stepper } from './Stepper';

describe('Input', () => {
  it('yorliq bog‘langan, xato — aria-invalid + alert', () => {
    render(<Input label="Manzil" error="Majburiy maydon" />);
    const input = screen.getByLabelText('Manzil');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Majburiy maydon');
    expect(input.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id);
  });

  it('yordamchi matn', () => {
    render(<Input label="Izoh" hint="Ixtiyoriy" />);
    expect(screen.getByLabelText('Izoh')).toHaveAccessibleDescription('Ixtiyoriy');
  });
});

function PhoneHarness({ onE164 }: { onE164: (v: string | null) => void }) {
  const [v, setV] = useState('');
  return (
    <PhoneInput
      label="Telefon"
      value={v}
      onValueChange={(f, e) => {
        setV(f);
        onE164(e);
      }}
    />
  );
}

describe('PhoneInput', () => {
  it('birinchi raqam yo‘qolmaydi (prefiks hali chizilmagan) va prefiks o‘chirilmaydi', () => {
    const onE164 = vi.fn();
    render(<PhoneHarness onE164={onE164} />);
    const input = screen.getByLabelText('Telefon');
    fireEvent.change(input, { target: { value: '9' } });
    expect(input).toHaveValue('+998 9');
    fireEvent.change(input, { target: { value: '+99' } });
    expect(input).toHaveValue('+998');
  });

  it('+998 maskasi va E.164', async () => {
    const onE164 = vi.fn();
    render(<PhoneHarness onE164={onE164} />);
    const input = screen.getByLabelText('Telefon');
    await userEvent.click(input);
    await userEvent.type(input, '901234567');
    expect(input).toHaveValue('+998 90 123 45 67');
    expect(onE164).toHaveBeenLastCalledWith('+998901234567');
  });
});

function MoneyHarness() {
  const [v, setV] = useState<number | null>(null);
  return (
    <>
      <MoneyInput label="Summa" value={v} onValueChange={setV} />
      <output data-testid="raw">{String(v)}</output>
    </>
  );
}

describe('MoneyInput', () => {
  it('guruhlab ko‘rsatadi, butun son qaytaradi', async () => {
    render(<MoneyHarness />);
    const input = screen.getByLabelText('Summa');
    await userEvent.type(input, '1250000');
    expect(input).toHaveValue('1 250 000');
    expect(screen.getByTestId('raw')).toHaveTextContent('1250000');
  });
});

function StepperHarness({ max }: { max: number }) {
  const [v, setV] = useState(1);
  return <Stepper label="Anor sharbati" value={v} onChange={setV} min={0} max={max} />;
}

describe('Stepper', () => {
  it('+/− va chegaralar', async () => {
    render(<StepperHarness max={2} />);
    const plus = screen.getByRole('button', { name: "Ko'paytirish" });
    const minus = screen.getByRole('button', { name: 'Kamaytirish' });
    await userEvent.click(plus);
    expect(screen.getByRole('status')).toHaveTextContent('2');
    expect(plus).toBeDisabled();
    await userEvent.click(minus);
    await userEvent.click(minus);
    expect(screen.getByRole('status')).toHaveTextContent('0');
    expect(minus).toBeDisabled();
  });

  it('klaviatura bilan', async () => {
    render(<StepperHarness max={5} />);
    screen.getByRole('button', { name: "Ko'paytirish" }).focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('status')).toHaveTextContent('2');
  });
});

describe('Chip', () => {
  it('aria-pressed almashadi', async () => {
    const onChange = vi.fn();
    render(
      <Chip selected={false} onSelectedChange={onChange} dot="granat">
        Anor
      </Chip>,
    );
    const chip = screen.getByRole('button', { name: 'Anor' });
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(chip);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe('SegmentedControl', () => {
  it('bittasi doim tanlangan', async () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        aria-label="Vaqt"
        value="a"
        onValueChange={onChange}
        items={[
          { value: 'a', label: '09:00–12:00' },
          { value: 'b', label: '12:00–15:00' },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('radio', { name: '12:00–15:00' }));
    expect(onChange).toHaveBeenCalledWith('b');
    onChange.mockClear();
    await userEvent.click(screen.getByRole('radio', { name: '09:00–12:00' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
