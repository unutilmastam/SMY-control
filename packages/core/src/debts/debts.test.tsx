import type { DebtDetail, DebtList } from '@smy/shared';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BarffApp, createBarffApp } from '../BarffApp';
import { DebtPage, DebtsPage } from '../router/lazyCorePages';
import type { AppDefinition } from '../router/definition';
import { fakeUser, json, mockApi, signedInRoutes } from '../test/fake-api';

const def: AppDefinition = {
  id: 'ombor',
  icon: <svg aria-hidden />,
  tagline: 'Test',
  groups: [
    {
      items: [
        { key: 'home', to: '/', label: 'nav.queue', icon: <svg aria-hidden /> },
        {
          key: 'debts',
          to: '/debts',
          label: 'nav.debts',
          icon: <svg aria-hidden />,
          component: DebtsPage,
        },
        { key: 'settings', to: '/settings', label: 'nav.settings', icon: <svg aria-hidden /> },
      ],
    },
  ],
  routes: [{ path: '/debts/$shopId', component: DebtPage, navKey: 'debts' }],
};

const SHOP = '01SHOP000000000000000000AA';

const LIST: DebtList = {
  items: [
    {
      shopId: SHOP,
      shopName: 'MOCK Baraka market',
      ownerName: 'MOCK Anvar',
      phone: '+998901234567',
      agentName: 'MOCK Agent',
      debt: 600_000,
      dueOn: '2026-12-10',
      daysLeft: -5,
      overdue: true,
      openCount: 2,
    },
  ],
  totalDebt: 600_000,
  overdueDebt: 600_000,
  count: 1,
};

function detail(over: Partial<DebtDetail> = {}): DebtDetail {
  return {
    shopId: SHOP,
    shopName: 'MOCK Baraka market',
    ownerName: 'MOCK Anvar',
    phone: '+998901234567',
    address: 'MOCK Chilonzor 5',
    agentName: 'MOCK Agent',
    debt: 600_000,
    advance: 0,
    creditLimit: 0,
    dueOn: '2026-12-10',
    overdue: true,
    open: [
      {
        orderId: 'o1',
        number: 'B-0001',
        createdAt: '2026-11-25T08:00:00.000Z',
        deliveredAt: '2026-11-26T08:00:00.000Z',
        createdBy: { name: 'MOCK Agent', role: 'AGENT' },
        courier: { name: 'MOCK Kuryer', role: 'COURIER' },
        total: 400_000,
        paid: 0,
        due: 400_000,
        dueOn: '2026-12-10',
        daysLeft: -5,
        overdue: true,
        extended: false,
      },
    ],
    history: [
      {
        id: 'l2',
        kind: 'PAYMENT',
        amount: 200_000,
        orderNumber: 'B-0002',
        method: 'CASH',
        note: null,
        by: { name: 'MOCK Omborchi', role: 'WAREHOUSE' },
        at: '2026-12-12T09:00:00.000Z',
        dueFrom: null,
        dueTo: null,
      },
      {
        id: 'e1',
        kind: 'EXTEND',
        amount: null,
        orderNumber: null,
        method: null,
        note: 'Bayramdan keyin',
        by: { name: 'MOCK Admin', role: 'ADMIN' },
        at: '2026-12-11T09:00:00.000Z',
        dueFrom: '2026-12-05',
        dueTo: '2026-12-10',
      },
    ],
    accounts: [],
    ...over,
  };
}

function start(path: string, id: AppDefinition['id'] = 'ombor') {
  window.history.replaceState(null, '', path);
  const ctx = createBarffApp({ ...def, id }, '/');
  render(<BarffApp ctx={ctx} />);
  return ctx;
}

describe('B57: qarzlar', () => {
  it('ro‘yxat: magazin, egasi, qarz va muddat', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('WAREHOUSE')),
      'GET /debts?filter=all': () => json(LIST),
    });
    start('/debts');
    const list = await screen.findByRole('list', { name: "Qarzdorlar ro'yxati" });
    const row = within(list).getByRole('link', { name: /MOCK Baraka market/ });
    expect(row.getAttribute('href')).toBe(`/debts/${SHOP}`);
    expect(row.textContent).toContain('MOCK Anvar');
    expect(row.textContent).toContain('10.12.2026');
    expect(row.textContent).toContain("5 kun o'tdi");
  });

  it('omborchi yarmini oladi — qolgani qarz bo‘lib qoladi, tarix ko‘rinadi', async () => {
    const api = mockApi({
      ...signedInRoutes(fakeUser('WAREHOUSE')),
      [`GET /debts/${SHOP}`]: () => json(detail()),
      [`POST /debts/${SHOP}/pay`]: () => json(detail({ debt: 300_000 })),
    });
    start(`/debts/${SHOP}`);
    const history = await screen.findByRole('list', { name: "O'zgarishlar tarixi" });
    expect(history.textContent).toContain('MOCK Omborchi · Omborchi');
    expect(history.textContent).toContain("xodim qo'lida");
    expect(history.textContent).toContain('05.12.2026 → 10.12.2026');
    expect(screen.getByText('B-0001')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Pul qabul qilish' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Yarmi' }));
    expect(await screen.findByText(/Qoladi: 300 000/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Qabul qilish' }));
    await waitFor(() => {
      const call = api.calls.find((c) => c.path.endsWith('/pay'));
      expect(call?.body).toEqual({ amount: 300_000, method: 'CASH' });
    });
  });

  it('direktor (OWNER) faqat ko‘radi', async () => {
    mockApi({
      ...signedInRoutes(fakeUser('OWNER')),
      [`GET /debts/${SHOP}`]: () => json(detail()),
    });
    start(`/debts/${SHOP}`, 'admin');
    await screen.findByRole('list', { name: "O'zgarishlar tarixi" });
    expect(screen.queryByRole('button', { name: 'Pul qabul qilish' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Muddatni uzaytirish' })).toBeNull();
  });
});
