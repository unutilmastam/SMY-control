import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BarffApp, createBarffApp } from '../BarffApp';
import type { AppDefinition } from '../router/definition';
import { anonymousRoutes, mockApi } from '../test/fake-api';

const def: AppDefinition = {
  id: 'ombor',
  icon: <svg aria-hidden />,
  tagline: 'Test',
  groups: [{ items: [{ key: 'home', to: '/', label: 'nav.queue', icon: <svg aria-hidden /> }] }],
};

function start() {
  window.history.replaceState(null, '', '/install');
  render(<BarffApp ctx={createBarffApp(def, '/')} />);
}

describe('B59: O‘rnatish — Android APK', () => {
  it('serverda APK bo‘lsa — yuklab olish havolasi', async () => {
    mockApi({
      ...anonymousRoutes(),
      'HEAD /apk/barff-ombor.apk': () => new Response(null, { status: 200 }),
    });
    start();
    const link = await screen.findByRole('link', { name: /APK yuklab olish/ });
    expect(link.getAttribute('href')).toBe('/apk/barff-ombor.apk');
  });

  it('APK yo‘q bo‘lsa — havola ko‘rinmaydi', async () => {
    mockApi(anonymousRoutes());
    start();
    await screen.findByRole('heading', { name: 'Android ilovasi' });
    expect(screen.queryByRole('link', { name: /APK yuklab olish/ })).toBeNull();
  });
});
