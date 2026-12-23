import { ORDER_STATUSES, ORDER_STATUS_META, OrderStatus } from '@smy/shared';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Money } from './Money';
import { PaymentBadge } from './PaymentBadge';
import { StatusBadge } from './StatusBadge';

describe('StatusBadge', () => {
  it.each(ORDER_STATUSES)('%s — shared xaritadagi nom va rang', (status) => {
    const { container } = render(<StatusBadge status={status} />);
    const meta = ORDER_STATUS_META[status];
    expect(screen.getByText(meta.label)).toBeInTheDocument();
    expect(container.firstElementChild?.className).toContain(`bg-st-${meta.tone}-bg`);
  });

  it('"Yo\'lda" nuqtasi pulsatsiya qiladi, "Tayyor" — yo\'q', () => {
    const { container, rerender } = render(<StatusBadge status={OrderStatus.ON_THE_WAY} />);
    expect(container.querySelector('i')?.className).toContain('animate-pulse-dot');
    rerender(<StatusBadge status={OrderStatus.READY} />);
    expect(container.querySelector('i')?.className).not.toContain('animate-pulse-dot');
  });
});

describe('PaymentBadge', () => {
  it.each([
    ['PAID', "To'langan", 'bg-pay-paid-bg'],
    ['CASH', 'Naqd olinadi', 'bg-pay-cash-bg'],
    ['CREDIT', 'Qarzga', 'bg-pay-credit-bg'],
  ] as const)('%s', (kind, label, cls) => {
    const { container } = render(<PaymentBadge kind={kind} />);
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(container.firstElementChild?.className).toContain(cls);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('Money', () => {
  it("to'liq va qisqa", () => {
    const { rerender } = render(<Money value={1_250_000} />);
    expect(screen.getByText("1 250 000 so'm")).toBeInTheDocument();
    rerender(<Money value={84_600_000} short />);
    const el = screen.getByText('84,6 mln');
    expect(el).toHaveAttribute('title', "84 600 000 so'm");
  });
});
