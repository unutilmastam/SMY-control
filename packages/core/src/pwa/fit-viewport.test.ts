// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

/**
 * B102: tor Android ekrani (telefon shrifti kattalashtirilgan — Chrome sahifani ~300px
 * kenglikda ko'rsatadi) — ilova 390px kenglikda chiziladi. Skript har bir ilovaning
 * index.html boshida (bundle hajmiga kirmaydi, sahifa chizilishidan oldin ishlaydi).
 */
const APPS = ['smy'];
const html = (app: string) =>
  readFileSync(join(__dirname, '../../../../apps', app, 'index.html'), 'utf8');
const scriptOf = (src: string) =>
  /<!-- B102[\s\S]*?<script>([\s\S]*?)<\/script>/.exec(src)?.[1] ?? '';

function run(width: number): string {
  document.head.innerHTML =
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">';
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
  // index.html dagi skriptning o'zi sinaladi.
  runInNewContext(scriptOf(html('smy')), { document, window, setTimeout });
  return document.querySelector<HTMLMetaElement>('meta[name=viewport]')?.content ?? '';
}

describe('B102: Android tor ekran — iPhone kengligida', () => {
  it('5 ta ilovada bir xil skript', () => {
    const first = scriptOf(html(APPS[0] ?? ''));
    expect(first).toContain('width=390');
    for (const app of APPS) expect(scriptOf(html(app))).toBe(first);
  });

  it('360 dan tor — width=390; oddiy telefon, planshet — device-width', () => {
    expect(run(300)).toBe('width=390, viewport-fit=cover');
    expect(run(320)).toBe('width=390, viewport-fit=cover');
    for (const w of [360, 390, 412, 768, 1280]) {
      expect(run(w)).toBe('width=device-width, initial-scale=1, viewport-fit=cover');
    }
  });
});
