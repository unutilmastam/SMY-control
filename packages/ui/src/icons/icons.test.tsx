import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ICON_NAMES, Icon } from './index';

describe('BARFF ikonkalari', () => {
  it('design/icons dagi har bir SVG uchun komponent bor', () => {
    const svgs = readdirSync(resolve(__dirname, '../../../../design/icons'))
      .filter((f) => f.endsWith('.svg'))
      .map((f) => f.replace(/\.svg$/, ''))
      .sort();
    expect(ICON_NAMES.map(([slug]) => slug)).toEqual(svgs);
    expect(Object.keys(Icon).sort()).toEqual(ICON_NAMES.map(([, name]) => name).sort());
  });

  it('size, currentColor, aria-hidden / title', () => {
    const { container, rerender } = render(<Icon.JuiceCrate size={20} />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('width', '20');
    expect(svg).toHaveAttribute('stroke', 'currentColor');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    rerender(<Icon.DeliveryTruck title="Yetkazish" />);
    expect(screen.getByRole('img', { name: 'Yetkazish' })).toBeInTheDocument();
  });
});
