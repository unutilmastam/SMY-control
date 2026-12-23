import { describe, expect, it } from 'vitest';
import { hybridCustomization } from './mapStyle';

describe('xarita stili (B24)', () => {
  it('gibrid: yo‘llar sariq, yozuv oq + to‘q kontur — tokenlar xarita konteyneridan', () => {
    const host = document.createElement('div');
    host.style.setProperty('--map-hybrid-road', '#ffd54a');
    host.style.setProperty('--map-hybrid-label', '#ffffff');
    host.style.setProperty('--map-hybrid-halo', '#1b2333');
    document.body.appendChild(host);
    const items = hybridCustomization(host);
    const road = items.find(
      (i) => i.elements === 'geometry' && JSON.stringify(i.tags).includes('road'),
    );
    expect(road?.stylers).toEqual([{ color: '#ffd54a', opacity: 0.85 }]);
    expect(items.find((i) => i.elements === 'label.text.fill')?.stylers).toEqual([
      { color: '#ffffff' },
    ]);
    expect(items.find((i) => i.elements === 'label.text.outline')).toBeDefined();
    host.remove();
  });
});
