import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

/** Ilovalar va core testlari uchun umumiy jsdom sozlamasi. */

// Sahifalar va matnlar lazy yuklanadi: CI yuklamasida 1 s (keyin 5 s ham) kamlik qildi (tasodifiy qizil).
configure({ asyncUtilTimeout: 15_000 });

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute('data-theme');
});

if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

class ResizeObserverStub {
  observe() {
    /* no-op */
  }
  unobserve() {
    /* no-op */
  }
  disconnect() {
    /* no-op */
  }
}

function polyfill(target: object, key: string, value: unknown) {
  if (!(key in target)) Object.defineProperty(target, key, { value, writable: true });
}

polyfill(globalThis, 'ResizeObserver', ResizeObserverStub);
polyfill(Element.prototype, 'scrollIntoView', () => undefined);
polyfill(Element.prototype, 'hasPointerCapture', () => false);
polyfill(Element.prototype, 'releasePointerCapture', () => undefined);
polyfill(window, 'scrollTo', () => undefined);
