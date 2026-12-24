import type { NotificationItem } from '@smy/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SmyApp, createSmyApp } from '../SmyApp';
import type { AppDefinition } from '../router/definition';
import { fakeUser, json, mockApi, signedInRoutes } from '../test/fake-api';
import { notificationHref } from './api';

const def: AppDefinition = {
  id: 'diler',
  icon: <svg aria-hidden />,
  tagline: 'Test',
  groups: [
    {
      items: [
        { key: 'home', to: '/', label: 'nav.dashboard', icon: <svg aria-hidden /> },
        { key: 'settings', to: '/settings', label: 'nav.settings', icon: <svg aria-hidden /> },
      ],
    },
  ],
  routes: [{ path: '/orders/$id', component: () => <h1>Buyurtma sahifasi</h1> }],
};

function item(over: Partial<NotificationItem> = {}): NotificationItem {
  return {
    id: 1,
    type: 'ORDER_CONFIRMED',
    title: 'Buyurtma #1001 tasdiqlandi',
    body: 'Ombor yig‘ishni boshlaydi',
    orderId: 'ORD1001',
    link: null,
    readAt: null,
    createdAt: new Date().toISOString(),
    ...over,
  };
}

function start(path: string) {
  window.history.replaceState(null, '', path);
  render(<SmyApp ctx={createSmyApp(def, '/')} />);
}

describe('notificationHref', () => {
  it('ilova bo‘yicha buyurtma yo‘li', () => {
    expect(notificationHref('diler', 'A1')).toBe('/orders/A1');
    expect(notificationHref('admin', 'A1')).toBe('/orders/A1');
    expect(notificationHref('ombor', 'A1')).toBe('/pick/A1');
    expect(notificationHref('kuryer', 'A1')).toBe('/task/A1');
    expect(notificationHref('smy', 'A1')).toBeNull();
    expect(notificationHref('diler', null)).toBeNull();
  });
});

describe('B28: yangi bildirishnoma — tepadan xabar', () => {
  it('birinchi yuklashda chiqmaydi; keyin kelgan yangisi — xabar', async () => {
    let latest = item({ id: 1, title: 'Eski xabar' });
    mockApi({
      ...signedInRoutes(fakeUser('AGENT')),
      'GET /notifications?limit=1': () => json({ items: [latest], unread: 1 }),
    });
    window.history.replaceState(null, '', '/');
    const ctx = createSmyApp(def, '/');
    render(<SmyApp ctx={ctx} />);
    await screen.findByRole('link', { name: /1 ta o'qilmagan/ });
    latest = item({ id: 2, title: 'Yangi buyurtma #1002', body: 'Mehrob market' });
    await ctx.queryClient.invalidateQueries({ queryKey: ['notifications', 'badge'] });
    expect(await screen.findByText('Yangi buyurtma #1002')).toBeTruthy();
    expect(screen.getByText('Mehrob market')).toBeTruthy();
    expect(screen.queryByText('Eski xabar')).toBeNull();
  });
});

describe('Bildirishnomalar (B16)', () => {
  it('qo‘ng‘iroqcha o‘qilmaganlar sonini ko‘rsatadi', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('AGENT')),
      'GET /notifications?limit=1': () => json({ items: [item()], unread: 3 }),
    });
    start('/');
    const bell = await screen.findByRole('link', { name: /3 ta o'qilmagan/ });
    expect(bell.getAttribute('href')).toBe('/notifications');
    expect(bell.textContent).toContain('3');
  });

  it('ro‘yxat: bosilganda o‘qildi va buyurtma ochiladi', async () => {
    const api = mockApi({
      ...signedInRoutes(fakeUser('AGENT')),
      'GET /notifications?limit=1': () => json({ items: [item()], unread: 1 }),
      'GET /notifications?limit=30': () =>
        json({
          items: [item(), item({ id: 2, title: 'Eski', readAt: item().createdAt })],
          unread: 1,
        }),
      'POST /notifications/read': () => new Response(null, { status: 204 }),
    });
    start('/notifications');
    fireEvent.click(await screen.findByText('Buyurtma #1001 tasdiqlandi'));
    expect(await screen.findByRole('heading', { name: 'Buyurtma sahifasi' })).toBeTruthy();
    await waitFor(() => {
      expect(api.calls.find((c) => c.path === '/notifications/read')?.body).toEqual({ ids: [1] });
    });
  });

  it('«Hammasini o‘qildi» — all: true yuboradi', async () => {
    const api = mockApi({
      ...signedInRoutes(fakeUser('AGENT')),
      'GET /notifications?limit=1': () => json({ items: [], unread: 1 }),
      'GET /notifications?limit=30': () => json({ items: [item()], unread: 1 }),
      'POST /notifications/read': () => new Response(null, { status: 204 }),
    });
    start('/notifications');
    fireEvent.click(await screen.findByRole('button', { name: /Hammasini o'qildi/ }));
    await waitFor(() => {
      expect(api.calls.find((c) => c.path === '/notifications/read')?.body).toEqual({ all: true });
    });
  });

  it('bo‘sh holat', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('AGENT')),
      'GET /notifications?limit=1': () => json({ items: [], unread: 0 }),
      'GET /notifications?limit=30': () => json({ items: [], unread: 0 }),
    });
    start('/notifications');
    expect(await screen.findByText("Hozircha bildirishnoma yo'q")).toBeTruthy();
  });

  it('Sozlamalar: Telegram’ni ulash — havola beriladi', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('AGENT')),
      'GET /notifications?limit=1': () => json({ items: [], unread: 0 }),
      'GET /me/telegram': () =>
        json({ available: true, botUsername: 'barff_bot', connected: false, username: null }),
      'POST /me/telegram/link': () =>
        json({ url: 'https://t.me/barff_bot?start=L123', expiresAt: new Date().toISOString() }),
    });
    start('/settings');
    fireEvent.click(await screen.findByRole('button', { name: /Telegram'ni ulash/ }));
    const open = await screen.findByRole('link', { name: 'Ochish' });
    expect(open.getAttribute('href')).toBe('https://t.me/barff_bot?start=L123');
  });

  it('S3: Sozlamalar — bot ulanmagan bo‘lsa Telegram qatori ko‘rinmaydi, push qatori bor', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('AGENT')),
      'GET /notifications?limit=1': () => json({ items: [], unread: 0 }),
      'GET /me/telegram': () =>
        json({ available: false, botUsername: null, connected: false, username: null }),
    });
    start('/settings');
    expect(await screen.findByText('Push-bildirishnomalar')).toBeTruthy();
    expect(screen.queryByText('Telegram')).toBeNull();
  });
});
