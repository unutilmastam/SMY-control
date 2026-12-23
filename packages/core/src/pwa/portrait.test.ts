import { describe, expect, it } from 'vitest';
import { portraitSide } from './portrait';

describe('B55: portraitSide', () => {
  it('burchak bo‘yicha tepa tomoni', () => {
    expect(portraitSide(90)).toBe('left');
    expect(portraitSide(270)).toBe('right');
    expect(portraitSide(-90)).toBe('right');
    expect(portraitSide(0)).toBe('left');
  });
});
