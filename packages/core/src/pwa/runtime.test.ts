import { afterEach, describe, expect, it } from 'vitest';
import { blockPagePinchZoom, measureViewportGap } from './runtime';

describe('B24 (R8): ikki barmoq bilan kattalashtirish faqat xaritada', () => {
  let stop: (() => void) | null = null;
  afterEach(() => {
    stop?.();
    document.body.innerHTML = '';
  });

  const fire = (el: Element) => {
    const e = new Event('gesturestart', { bubbles: true, cancelable: true });
    el.dispatchEvent(e);
    return e.defaultPrevented;
  };

  it('ilova qismida bekor qilinadi, xarita ichida — yo‘q', () => {
    document.body.innerHTML =
      '<p id="text">Matn</p><div class="barff-map"><div id="tile"></div></div>';
    stop = blockPagePinchZoom();
    expect(fire(document.getElementById('text') as Element)).toBe(true);
    expect(fire(document.getElementById('tile') as Element)).toBe(false);
  });
});

describe("B34: iOS 26 pastki bo'shliq", () => {
  const win = (innerWidth: number, innerHeight: number, w = 390, h = 844) => ({
    innerWidth,
    innerHeight,
    screen: { width: w, height: h } as Screen,
  });

  it("ko'rinadigan maydon pastda qisqa bo'lsa — farq qaytadi", () => {
    expect(measureViewportGap(win(390, 810), 47)).toBe(34);
  });

  it("to'liq ekran — 0", () => {
    expect(measureViewportGap(win(390, 844), 47)).toBe(0);
  });

  it('soat ostidan boshlanmasa (safeTop 0) yoki farq juda katta — 0', () => {
    expect(measureViewportGap(win(390, 810), 0)).toBe(0);
    expect(measureViewportGap(win(390, 600), 47)).toBe(0);
  });

  it('yotiq holatda ham ekranning qisqa tomoni bilan solishtiriladi', () => {
    expect(measureViewportGap(win(844, 369), 0)).toBe(0);
    expect(measureViewportGap(win(844, 369), 10)).toBe(21);
  });
});
