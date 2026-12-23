import { describe, expect, it } from 'vitest';
import { navigationUrls } from './navigation';

describe('navigationUrls', () => {
  it('docs/01 §7 havolalari', () => {
    const u = navigationUrls({ lat: 38.27, lon: 67.89 });
    expect(u.navigator).toBe('yandexnavi://build_route_on_map?lat_to=38.27&lon_to=67.89');
    expect(u.yandexMaps).toBe('https://yandex.uz/maps/?rtext=~38.27,67.89&rtt=auto');
    expect(u.google).toContain('destination=38.27,67.89');
  });
});
