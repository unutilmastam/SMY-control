import { describe, expect, it } from 'vitest';
import { safeRedirect } from './guards';
import { activeNavKey } from './AppLayout';

describe('safeRedirect — ochiq redirectdan himoya', () => {
  it.each([
    ['/orders/5?tab=1', '/orders/5?tab=1'],
    ['/', '/'],
    ['//evil.com', '/'],
    ['/\\evil.com', '/'],
    ['https://evil.com', '/'],
    ['javascript:alert(1)', '/'],
    [undefined, '/'],
    [42, '/'],
  ])('%s → %s', (input, out) => {
    expect(safeRedirect(input)).toBe(out);
  });
});

describe('activeNavKey', () => {
  const items = [
    { key: 'home', to: '/' },
    { key: 'orders', to: '/orders' },
    { key: 'ordersArchive', to: '/orders/archive' },
  ];
  it('eng uzun mos yo‘l', () => {
    expect(activeNavKey('/', items)).toBe('home');
    expect(activeNavKey('/orders/12', items)).toBe('orders');
    expect(activeNavKey('/orders/archive', items)).toBe('ordersArchive');
    expect(activeNavKey('/ordersx', items)).toBe('');
    expect(activeNavKey('/settings', items)).toBe('');
  });
});
