import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { IconButton } from './IconButton';

describe('Button', () => {
  it('bosilganda onClick chaqiriladi', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Tasdiqlash</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Tasdiqlash' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('standart type="button" (formani tasodifan yubormaydi)', () => {
    render(<Button>OK</Button>);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('loading — bloklanadi va aria-busy', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Saqlash
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Saqlash' });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('variant va o‘lcham klasslari', () => {
    render(
      <Button variant="danger" size="lg">
        Rad etish
      </Button>,
    );
    const btn = screen.getByRole('button');
    expect(btn.className).toContain('bg-danger-soft');
    expect(btn.className).toContain('h-13');
  });
});

describe('IconButton', () => {
  it('aria-label majburiy va 44px', () => {
    render(<IconButton label="Qo‘ng‘iroq" icon={<svg />} />);
    const btn = screen.getByRole('button', { name: 'Qo‘ng‘iroq' });
    expect(btn.className).toContain('size-11');
  });
});
