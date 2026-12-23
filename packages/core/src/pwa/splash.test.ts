import { afterEach, describe, expect, it, vi } from 'vitest';
import { hideSplash, showSplash } from './splash';

describe('B60: yuklanish ekrani', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.getElementById('barff-splash')?.remove();
  });

  it('element yo‘q bo‘lsa — xatosiz hech narsa qilmaydi', () => {
    expect(() => {
      showSplash();
      hideSplash(500);
    }).not.toThrow();
  });

  it('login’dan keyin ko‘rinadi va kamida berilgan vaqt o‘tgach yo‘qoladi', () => {
    vi.useFakeTimers();
    const el = document.createElement('div');
    el.id = 'barff-splash';
    el.className = 'is-done';
    document.body.append(el);
    showSplash();
    expect(el.classList.contains('is-done')).toBe(false);
    hideSplash(1400);
    vi.advanceTimersByTime(1000);
    expect(el.classList.contains('is-done')).toBe(false);
    vi.advanceTimersByTime(500);
    expect(el.classList.contains('is-done')).toBe(true);
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });
});
