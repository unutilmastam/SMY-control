import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderUI } from '../test/utils';
import { SwipeToConfirm } from './SwipeToConfirm';

describe('SwipeToConfirm', () => {
  it('oddiy bosish tasdiqlamaydi, Enter — tasdiqlaydi', async () => {
    const onConfirm = vi.fn();
    renderUI(
      <SwipeToConfirm
        label="Qabul qilish"
        hint="Yandex Navigator ochiladi"
        onConfirm={onConfirm}
      />,
    );
    const knob = screen.getByRole('button', { name: /Qabul qilish/ });
    await userEvent.click(knob);
    expect(onConfirm).not.toHaveBeenCalled();
    knob.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledOnce();
    });
  });

  it('disabled — ishlamaydi', async () => {
    const onConfirm = vi.fn();
    renderUI(<SwipeToConfirm label="Topshirdim" disabled onConfirm={onConfirm} />);
    const knob = screen.getByRole('button', { name: 'Topshirdim' });
    expect(knob).toBeDisabled();
    await userEvent.keyboard('{Enter}');
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
