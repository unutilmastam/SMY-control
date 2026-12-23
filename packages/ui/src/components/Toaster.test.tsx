import { describe, expect, it } from 'vitest';
import { TOAST_DURATION_MS, TOAST_SWIPE } from './ToasterImpl';

describe('B28 (R9): bildirishnoma sozlamasi', () => {
  it('3 soniya, yon tomonga surib yopiladi (pastga emas)', () => {
    expect(TOAST_DURATION_MS).toBe(3000);
    expect(TOAST_SWIPE).toEqual(['left', 'right']);
    expect(TOAST_SWIPE).not.toContain('bottom');
  });
});
