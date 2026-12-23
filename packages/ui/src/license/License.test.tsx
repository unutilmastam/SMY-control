// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SubscriptionBanner } from './SubscriptionBanner';
import { SuspendedScreen } from './SuspendedScreen';

describe('SubscriptionBanner', () => {
  it('EXPIRING — status (sariq), GRACE — alert (qizil)', () => {
    const { rerender } = render(<SubscriptionBanner tone="warning" title="5 kun qoldi" />);
    expect(screen.getByRole('status').dataset.tone).toBe('warning');
    rerender(<SubscriptionBanner tone="danger" title="Muddat tugadi" description="2 kun" />);
    expect(screen.getByRole('alert').textContent).toContain('2 kun');
  });
});

describe('SuspendedScreen', () => {
  it('xodim uchun: kontaktlarsiz, summasiz; qayta tekshirish; SMY belgisi', () => {
    const onRetry = vi.fn();
    const { container } = render(
      <SuspendedScreen
        title="Tizim vaqtincha ishlamayapti"
        description="Zavod administratori bilan bog‘laning."
        onRetry={onRetry}
        retryLabel="Qayta tekshirish"
      />,
    );
    expect(screen.getByRole('heading', { name: 'Tizim vaqtincha ishlamayapti' })).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Qayta tekshirish' }));
    expect(onRetry).toHaveBeenCalledOnce();
    // B35: SMY belgisi olib tashlandi.
    expect(container.querySelector('[data-smy-mark]')).toBeNull();
  });

  it('admin uchun: summa, qo‘ng‘iroq va Telegram havolalari', () => {
    render(
      <SuspendedScreen
        title="Obuna muddati tugagan"
        description="To‘lovdan keyin davom etadi."
        amountLabel="To‘lov summasi"
        amount="1 500 000 so'm"
        contact={{
          phoneHref: 'tel:+998917111911',
          phoneLabel: 'Qo‘ng‘iroq qilish',
          telegramHref: 'https://t.me/ITcoDe_Uz',
          telegramLabel: 'Telegram',
        }}
        onRetry={() => undefined}
        retryLabel="Qayta tekshirish"
      />,
    );
    expect(screen.getByText("1 500 000 so'm")).toBeTruthy();
    expect(screen.getByRole('link', { name: /Qo‘ng‘iroq/ }).getAttribute('href')).toBe(
      'tel:+998917111911',
    );
    const tg = screen.getByRole('link', { name: /Telegram/ });
    expect(tg.getAttribute('rel')).toContain('noopener');
  });
});
