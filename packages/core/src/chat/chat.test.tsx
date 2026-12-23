import type { ChatMessage, ChatThread, ChatThreadList } from '@smy/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BarffApp, createBarffApp } from '../BarffApp';
import type { AppDefinition } from '../router/definition';
import { fakeUser, json, mockApi, signedInRoutes } from '../test/fake-api';
import { latestIncoming } from './ChatHeader';

const def: AppDefinition = {
  id: 'ombor',
  icon: <svg aria-hidden />,
  tagline: 'Test',
  headerAvatar: true,
  themeButton: false,
  groups: [
    {
      items: [
        { key: 'home', to: '/', label: 'nav.queue', icon: <svg aria-hidden /> },
        { key: 'settings', to: '/settings', label: 'nav.settings', icon: <svg aria-hidden /> },
      ],
    },
  ],
};

const ME = '01TESTUSER0000000000000000';
const PEER = '01PEERUSER0000000000000000';
const DM = `dm:${ME}:${PEER}`;

function msg(over: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: 1,
    thread: 'all',
    body: 'Salom hammaga',
    createdAt: new Date().toISOString(),
    sender: { id: PEER, name: 'MOCK Kuryer Aziz', role: 'COURIER', avatarUrl: null },
    mine: false,
    ...over,
  };
}

function thread(over: Partial<ChatThread> = {}): ChatThread {
  return { key: 'all', kind: 'all', role: null, peer: null, last: msg(), unread: 1, ...over };
}

function list(items: ChatThread[]): ChatThreadList {
  return { items, unread: items.reduce((n, i) => n + i.unread, 0) };
}

function start(path: string, app: AppDefinition = def) {
  window.history.replaceState(null, '', path);
  const ctx = createBarffApp(app, '/');
  render(<BarffApp ctx={ctx} />);
  return ctx;
}

describe('B54: latestIncoming', () => {
  it('o‘zimniki va o‘qilganlar hisobga olinmaydi', () => {
    expect(latestIncoming([thread({ unread: 0 })])).toBeNull();
    expect(latestIncoming([thread({ last: msg({ mine: true }) })])).toBeNull();
    const r = latestIncoming([
      thread({ last: msg({ id: 3 }) }),
      thread({ key: 'role:WAREHOUSE', kind: 'role', role: 'WAREHOUSE', last: msg({ id: 7 }) }),
    ]);
    expect(r?.msg.id).toBe(7);
  });
});

describe('B54: sarlavha — chat, qo‘ng‘iroqcha, rasm', () => {
  it('tartib va qizil raqam', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('WAREHOUSE')),
      'GET /chat/threads': () => json(list([thread({ unread: 2 })])),
    });
    start('/');
    const chat = await screen.findByRole('link', { name: /Chat: 2 ta o'qilmagan/ });
    expect(chat.getAttribute('href')).toBe('/chat');
    expect(screen.getByTestId('chat-badge').textContent).toBe('2');
    const bell = await screen.findByRole('link', { name: 'Bildirishnomalar' });
    const avatar = screen.getAllByRole('link', { name: 'Sozlamalar' }).at(-1);
    if (!avatar) throw new Error('avatar yo‘q');
    // DOM tartibi: chat → qo'ng'iroqcha → rasm.
    expect(chat.compareDocumentPosition(bell) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(bell.compareDocumentPosition(avatar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('VENDOR uchun chat belgisi yo‘q', async () => {
    mockApi({ ...signedInRoutes(fakeUser('VENDOR')) });
    start('/settings', { ...def, id: 'smy' });
    await screen.findByRole('link', { name: 'Bildirishnomalar' });
    expect(screen.queryByRole('link', { name: /^Chat/ })).toBeNull();
  });
});

describe('B54: yangi xabar — tepadan tushadi', () => {
  it('birinchi yuklashda chiqmaydi; yangisi chiqadi; yopilgach raqam qoladi', async () => {
    let data = list([thread({ last: msg({ id: 1, body: 'Eski xabar' }) })]);
    mockApi({
      ...signedInRoutes(fakeUser('WAREHOUSE')),
      'GET /chat/threads': () => json(data),
    });
    const ctx = start('/');
    await screen.findByRole('link', { name: /Chat: 1 ta/ });
    expect(screen.queryByText('Eski xabar')).toBeNull();

    data = list([
      thread({ last: msg({ id: 1, body: 'Eski xabar' }) }),
      thread({
        key: DM,
        kind: 'user',
        peer: msg().sender,
        last: msg({ id: 5, thread: DM, body: 'Mashina tayyor, chiqaman' }),
      }),
    ]);
    await ctx.queryClient.invalidateQueries({ queryKey: ['chat', 'threads'] });
    expect(await screen.findByText('Mashina tayyor, chiqaman')).toBeTruthy();
    expect(screen.getByText('Shaxsiy xabar')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Yopish' }));
    await waitFor(() => {
      expect(screen.queryByText('Mashina tayyor, chiqaman')).toBeNull();
    });
    expect(screen.getByTestId('chat-badge').textContent).toBe('2');
  });
});

describe('B54: chat sahifasi', () => {
  it('suhbatlar ro‘yxati; «Yozish» → Barchaga', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('WAREHOUSE')),
      'GET /chat/threads': () =>
        json(
          list([
            thread({
              key: DM,
              kind: 'user',
              peer: msg().sender,
              last: msg({ id: 4, thread: DM, body: 'Qayerdasiz?' }),
            }),
          ]),
        ),
      'GET /staff/directory': () =>
        json({
          items: [
            {
              id: PEER,
              name: 'MOCK Kuryer Aziz',
              role: 'COURIER',
              avatarUrl: null,
              phone: null,
              vehicle: null,
            },
          ],
        }),
      'GET /chat/messages?thread=all&limit=100': () =>
        json({
          items: [],
          hasMore: false,
          thread: { key: 'all', kind: 'all', role: null, peer: null },
        }),
    });
    start('/chat');
    expect(await screen.findByText('Qayerdasiz?')).toBeTruthy();
    const row = screen.getByText('MOCK Kuryer Aziz').closest('a');
    expect(row?.getAttribute('href')).toBe(`/chat/${encodeURIComponent(DM)}`);

    const write = screen.getAllByRole('button', { name: /Yozish/ })[0];
    if (!write) throw new Error('«Yozish» yo‘q');
    fireEvent.click(write);
    expect(await screen.findByText('Kuryerlar')).toBeTruthy();
    fireEvent.click(await screen.findByText('Barchaga'));
    expect(await screen.findByText('Suhbatni boshlang')).toBeTruthy();
  });

  it('yozishma: xabarlar va yuborish', async () => {
    const { calls } = mockApi({
      ...signedInRoutes(fakeUser('WAREHOUSE')),
      'GET /chat/threads': () => json(list([])),
      [`GET /chat/messages?thread=${encodeURIComponent(DM)}&limit=100`]: () =>
        json({
          items: [msg({ id: 4, thread: DM, body: 'Qayerdasiz?' })],
          hasMore: false,
          thread: { key: DM, kind: 'user', role: null, peer: msg().sender },
        }),
      'POST /chat/read': () => new Response(null, { status: 204 }),
      'POST /chat/messages': () =>
        json(msg({ id: 9, thread: DM, body: 'Yo‘ldaman', mine: true }), 201),
    });
    start(`/chat/${encodeURIComponent(DM)}`);
    expect(await screen.findByText('Qayerdasiz?')).toBeTruthy();
    expect(screen.getByRole('heading', { name: /MOCK Kuryer Aziz/ })).toBeTruthy();
    await waitFor(() => {
      expect(calls.some((c) => c.method === 'POST' && c.path === '/chat/read')).toBe(true);
    });
    const input = screen.getByLabelText('Xabar yozing…');
    fireEvent.change(input, { target: { value: '  Yo‘ldaman ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Yuborish' }));
    expect(await screen.findByText('Yo‘ldaman')).toBeTruthy();
    const post = calls.find((c) => c.method === 'POST' && c.path === '/chat/messages');
    expect(post?.body).toEqual({ thread: DM, body: 'Yo‘ldaman' });
  });
});
