import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavigateButton } from './NavigateButton';
import { NAV_FALLBACK_MS, NAVIGATOR_STORE_URLS } from './navigation';

describe('B26 (R20): «Yo‘l» — faqat Yandex Navigator', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('Navigator ochilmasa — brauzer xaritasi emas, o‘rnatish oynasi', () => {
    vi.useFakeTimers();
    const hrefs: string[] = [];
    vi.stubGlobal('location', {
      set href(v: string) {
        hrefs.push(v);
      },
    });
    render(
      <NavigateButton to={{ lat: 38.27, lon: 67.89 }} requireNavigator>
        Yo‘l
      </NavigateButton>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Yo‘l/ }));
    expect(hrefs).toEqual(['yandexnavi://build_route_on_map?lat_to=38.27&lon_to=67.89']);
    act(() => {
      vi.advanceTimersByTime(NAV_FALLBACK_MS + 10);
    });
    // Brauzer xaritasiga o'tilmadi.
    expect(hrefs).toHaveLength(1);
    expect(screen.getByRole('dialog', { name: 'Yandex Navigator kerak' })).toBeTruthy();
    const links = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(links).toContain(NAVIGATOR_STORE_URLS.googlePlay);
  });
});
