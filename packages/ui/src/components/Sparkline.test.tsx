// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatCard } from './StatCard';
import { Sparkline } from './Sparkline';

describe('Sparkline (v5)', () => {
  it('2 tadan kam nuqta — chizilmaydi; aks holda chiziq + maydon', () => {
    const { container, rerender } = render(<Sparkline values={[5]} />);
    expect(container.querySelector('svg')).toBeNull();
    rerender(<Sparkline values={[1, 3, 2, 5]} />);
    const paths = container.querySelectorAll('path');
    expect(paths).toHaveLength(2);
    expect(paths[1]?.getAttribute('d')).toMatch(/^M0\.0 /);
  });

  it('StatCard trend berilsa sparkline chiziladi', () => {
    const { container } = render(<StatCard label="Savdo" value="1 000" trend={[1, 2, 3]} />);
    expect(container.querySelector('svg[aria-hidden]')).toBeTruthy();
  });
});
