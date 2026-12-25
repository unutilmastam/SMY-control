// @vitest-environment jsdom
import { SmyApp, createSmyApp } from '@smy/core';
import {
  anonymousRoutes,
  fakeUser,
  json,
  mockApi,
  signedInRoutes,
  tokenResponse,
} from '@smy/core/test';
import type { VendorRegion, VendorSubscription } from '@smy/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { definition } from './definition';
import { lockStore } from './face/lock';
import { clearPin, hasPin, setPin } from './face/pin';
import { setCurrentProject } from './project';

// B98: Face ID — brauzer kutubxonasi soxtalashtiriladi (tizim oynasi jsdom'da yo'q).
const startAuthentication = vi.fn();
vi.mock('@simplewebauthn/browser', () => ({
  startAuthentication: (...a: unknown[]) => startAuthentication(...a) as unknown,
  startRegistration: vi.fn(),
}));

const authResponse = {
  id: 'Y3JlZA',
  rawId: 'Y3JlZA',
  type: 'public-key',
  clientExtensionResults: {},
  response: { clientDataJSON: 'a', authenticatorData: 'b', signature: 'c' },
};

function stubFaceIdDevice() {
  localStorage.setItem('smy.faceid', '1');
  vi.stubGlobal('PublicKeyCredential', {
    isUserVerifyingPlatformAuthenticatorAvailable: () => Promise.resolve(true),
  });
}

function start(path = '/') {
  setCurrentProject('barff');
  window.history.replaceState(null, '', path);
  render(<SmyApp ctx={createSmyApp(definition, '/')} />);
}

function sub(over: Partial<VendorSubscription> = {}): VendorSubscription {
  return {
    state: 'ACTIVE',
    reason: 'PAID',
    paidUntil: '2027-01-31T18:59:59.000Z',
    daysLeft: 20,
    graceEndsAt: '2027-02-03T18:59:59.000Z',
    graceDaysLeft: null,
    installId: '01INSTALL00000000000000000',
    clientName: 'BARFF (MOCK)',
    plan: 'Standart (MOCK)',
    monthlyFee: 1_500_000,
    graceDays: 3,
    manualLock: false,
    lockReason: null,
    subscriptionNavHidden: false,
    updatedAt: '2026-12-01T07:00:00.000Z',
    events: [
      {
        id: '01EV0000000000000000000000',
        type: 'EXTENDED',
        meta: { note: 'Bank orqali' },
        createdAt: '2026-12-01T07:00:00.000Z',
      },
    ],
    ...over,
  };
}

function vendorRoutes(extra: Parameters<typeof mockApi>[0] = {}) {
  return {
    ...signedInRoutes(fakeUser('VENDOR')),
    'GET /vendor/p/barff/subscription': () => json(sub()),
    'GET /about': () => json({ title: null, text: null, telegram: null, updatedAt: null }),
    'GET /vendor/p/barff/about': () =>
      json({ title: null, text: null, telegram: null, updatedAt: null }),
    'GET /vendor/projects': () =>
      json({
        items: [
          {
            id: '01PROJECT00000000000000000',
            slug: 'barff',
            name: 'BARFF Diler',
            url: 'https://diler.barff.uz',
            isActive: true,
            clientName: 'BARFF (MOCK)',
            plan: 'Standart (MOCK)',
            monthlyFee: 1_500_000,
            state: 'ACTIVE',
            reason: 'PAID',
            paidUntil: '2027-01-31T18:59:59.000Z',
            daysLeft: 20,
            lastSyncAt: '2026-12-21T10:00:00.000Z',
            appVersion: '0.0.0+abc1234',
            online: true,
          },
        ],
      }),
    'GET /vendor/p/barff/payments': () => json({ items: [] }),
    'GET /vendor/p/barff/usage': () =>
      json({
        shops: 42,
        agents: 7,
        activeUsers30d: 12,
        usersByRole: { ADMIN: 1, AGENT: 7 },
        ordersByMonth: [
          { month: '2026-11', count: 120 },
          { month: '2026-12', count: 80 },
        ],
      }),
    'GET /vendor/p/barff/health': () =>
      json({
        version: '0.0.0',
        startedAt: '2026-12-08T00:00:00.000Z',
        uptimeSec: 7200,
        db: 'ok',
        errors24h: 0,
        lastMigration: '0004_b07_subscription',
      }),
    'GET /vendor/p/barff/system': () =>
      json({
        checkedAt: '2026-12-21T10:00:00.000Z',
        disk: {
          usedBytes: 5 * 1024 ** 3,
          totalBytes: 10 * 1024 ** 3,
          source: 'quota',
          files: { used: 12000, limit: 250000 },
        },
        memory: {
          usedBytes: 256 * 1024 ** 2,
          totalBytes: 1024 ** 3,
          appBytes: 120 * 1024 ** 2,
          source: 'cgroup',
        },
        cpu: { load1: 0.4, cores: 2 },
        storage: {
          databaseBytes: 40 * 1024 ** 2,
          uploadsBytes: 300 * 1024 ** 2,
          backupsBytes: null,
        },
        node: 'v22.0.0',
      }),
    'GET /vendor/p/barff/region': () => json(region()),
    'GET /vendor/p/barff/setup-controls': () =>
      json({ mockPurge: true, fullReset: true, keyCreatedAt: null }),
    ...extra,
  };
}

function region(over: Partial<VendorRegion['settings']> = {}, ip = '213.230.64.10'): VendorRegion {
  const settings = {
    ipCheck: false,
    countries: { UZ: true, TJ: false, RU: false, OTHER: false },
    domainLock: true,
    mapUzOnly: true,
    ...over,
  };
  return {
    settings,
    you: { ip, country: 'UZ', host: 'diler.barff.uz' },
    youWouldBeBlocked: false,
    dataDate: '2026-12-19',
    blocked: [
      {
        at: '2026-12-19T07:00:00.000Z',
        ip: '5.8.1.1',
        country: 'TJ',
        host: 'diler.barff.uz',
        reason: 'COUNTRY',
        path: '/products',
      },
    ],
  };
}

describe('SMY Control', () => {
  it('B108: kirmagan — SMY CONTROL kirish oynasi (BARFF ko‘rinishi emas); Face ID yoqilmagan', async () => {
    mockApi(anonymousRoutes());
    start();
    expect(await screen.findByRole('heading', { name: 'SMY Control' })).toBeTruthy();
    expect(screen.getByText('Boshqaruv tizimiga kirish')).toBeTruthy();
    expect(screen.getAllByText('TLS ulanish o‘rnatildi').length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: 'Kirish' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Face ID bilan kirish' })).toBeNull();
  });

  it('B99: parol bilan kirish → bosh sahifa (konsol)', async () => {
    const user = userEvent.setup();
    const vendor = fakeUser('VENDOR');
    const { calls } = mockApi({
      ...vendorRoutes(),
      ...anonymousRoutes(),
      'POST /auth/login': () => json(tokenResponse(vendor)),
    });
    start('/login');
    await user.type(await screen.findByLabelText(/Telefon/), '901234567');
    await user.type(screen.getByLabelText(/^Parol/, { selector: 'input' }), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Tizimga kirish' }));
    expect(calls.find((c) => c.path === '/auth/login')?.body).toMatchObject({ app: 'smy' });
    expect(
      await screen.findByText('Barcha tizimlar ishlayapti', {}, { timeout: 6000 }),
    ).toBeTruthy();
  });

  it('B99: Face ID yoqilgan — kirish oynasi ochilishi bilan skaner avtomatik, «Ruxsat berildi»', async () => {
    stubFaceIdDevice();
    startAuthentication.mockResolvedValueOnce(authResponse);
    const vendor = fakeUser('VENDOR');
    const { calls } = mockApi({
      ...vendorRoutes(),
      ...anonymousRoutes(),
      'POST /auth/passkey/login/options': () =>
        json({ options: { challenge: 'Q0hBTExFTkdF', rpId: 'localhost' }, ticket: 'x'.repeat(40) }),
      'POST /auth/passkey/login/verify': () => json(tokenResponse(vendor)),
    });
    start('/login');
    // Hech narsa bosilmaydi — Face ID o'zi so'raladi.
    await waitFor(() => {
      expect(calls.some((c) => c.path === '/auth/passkey/login/verify')).toBe(true);
    });
    expect(calls.find((c) => c.path === '/auth/passkey/login/verify')?.body).toMatchObject({
      ticket: 'x'.repeat(40),
      response: { id: 'Y3JlZA' },
    });
    expect(await screen.findByText('Ochildi')).toBeTruthy();
    expect(
      await screen.findByText('Barcha tizimlar ishlayapti', {}, { timeout: 6000 }),
    ).toBeTruthy();
    // Hozirgina kirgan — qulf ekrani qayta chiqmaydi.
    expect(screen.queryByText('PIN-kodni kiriting')).toBeNull();
  });

  it('B99: brauzer avtomatik Face ID’ni rad etsa — «teging»; bekor qilinsa — parol bilan', async () => {
    const user = userEvent.setup();
    stubFaceIdDevice();
    const cancel = () => Object.assign(new Error('cancel'), { name: 'NotAllowedError' });
    startAuthentication.mockRejectedValueOnce(cancel()).mockRejectedValueOnce(cancel());
    mockApi({
      ...anonymousRoutes(),
      'POST /auth/passkey/login/options': () =>
        json({ options: { challenge: 'Q0hBTExFTkdF' }, ticket: 'y'.repeat(40) }),
    });
    start('/login');
    // S5: minimal ekran — avtomatik so'rov jim rad etildi, Face ID tugmasi bosiladi.
    expect(await screen.findByRole('heading', { name: 'Face ID bilan oching' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Face ID bilan kirish' }));
    expect(await screen.findByText('Face ID bekor qilindi')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Login va parol bilan' }));
    expect(await screen.findByRole('button', { name: 'Tizimga kirish' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Face ID bilan kirish' })).toBeTruthy();
  });

  it('B99: ilova ochilganda Face ID qulfi — tasdiqlangach ichkariga', async () => {
    stubFaceIdDevice();
    startAuthentication.mockResolvedValueOnce(authResponse);
    const vendor = fakeUser('VENDOR');
    const { calls } = mockApi(
      vendorRoutes({
        'POST /auth/passkey/login/options': () =>
          json({ options: { challenge: 'Q0hBTExFTkdF' }, ticket: 'z'.repeat(40) }),
        'POST /auth/passkey/login/verify': () => json(tokenResponse(vendor)),
      }),
    );
    // Ilova "qayta ochildi": qulf holati (modul yuklanganda Face ID belgisi bo'yicha).
    lockStore.lock();
    start();
    expect(await screen.findByRole('heading', { name: 'Face ID bilan oching' })).toBeTruthy();
    await waitFor(() => {
      expect(calls.some((c) => c.path === '/auth/passkey/login/verify')).toBe(true);
    });
    await waitFor(
      () => {
        expect(screen.queryByRole('heading', { name: 'Face ID bilan oching' })).toBeNull();
      },
      { timeout: 6000 },
    );
    expect(screen.getByText('Barcha tizimlar ishlayapti')).toBeTruthy();
  });

  it('S5: PIN-kod qulfi — xato PIN silkinadi, to‘g‘ri PIN bilan ochiladi', async () => {
    const user = userEvent.setup();
    // Oldingi testlardagi Face ID belgisi bo'lmasin — aks holda avto Face ID qulfni ochib yuboradi.
    localStorage.removeItem('smy.faceid');
    await setPin('2580');
    mockApi(vendorRoutes());
    lockStore.lock();
    start();
    expect(await screen.findByRole('heading', { name: 'PIN-kodni kiriting' })).toBeTruthy();
    // hidden: ilova ostida ochilgan dialog (Radix) qulf ekraniga aria-hidden qo'yishi mumkin.
    const key = (d: string) => screen.getByRole('button', { name: d, hidden: true });
    for (const d of '1111') await user.click(key(d));
    // PBKDF2 (120k) CI'da sekin — kutish vaqtlari keng.
    expect(
      await screen.findByText("Noto'g'ri PIN-kod. 4 ta urinish qoldi", {}, { timeout: 10_000 }),
    ).toBeTruthy();
    await waitFor(
      () => {
        expect(document.querySelectorAll('.u-dot[data-on="true"]')).toHaveLength(0);
      },
      { timeout: 10_000 },
    );
    for (const d of '2580') await user.click(key(d));
    await waitFor(
      () => {
        expect(
          screen.queryByRole('heading', { name: 'PIN-kodni kiriting', hidden: true }),
        ).toBeNull();
      },
      { timeout: 15_000 },
    );
    expect(screen.getByText('Barcha tizimlar ishlayapti')).toBeTruthy();
    expect(hasPin()).toBe(true);
    clearPin();
  }, 40_000);

  it('B99: bosh sahifa — holat, hosting resurslari (disk, RAM), ilovalar; ilova tafsiloti', async () => {
    const user = userEvent.setup();
    mockApi(vendorRoutes());
    start();
    expect(await screen.findByText('Barcha tizimlar ishlayapti')).toBeTruthy();
    expect(await screen.findByText('Server resurslari')).toBeTruthy();
    // Disk: 5 GB / 10 GB → 50%, hosting kvotasi; RAM: 256 MB / 1 GB.
    expect(await screen.findByText('50%')).toBeTruthy();
    expect(screen.getByText(/5\.0 GB \/ 10\.0 GB/)).toBeTruthy();
    expect(screen.getByText('hosting kvotasi')).toBeTruthy();
    expect(screen.getByText(/256 MB \/ 1\.0 GB/)).toBeTruthy();
    expect(screen.getByText('Ma’lumotlar bazasi')).toBeTruthy();
    expect(screen.getByRole('meter', { name: 'Disk' }).getAttribute('aria-valuenow')).toBe('50');
    expect(await screen.findByText('BARFF (MOCK)')).toBeTruthy();
    expect(await screen.findByText(/Xodimlar: 7/)).toBeTruthy();
    expect(screen.getByText('Uzaytirildi')).toBeTruthy();
    await user.click(screen.getByRole('link', { name: /Agent/ }));
    expect(await screen.findByText('BARFF Agent')).toBeTruthy();
    expect(screen.getByText('https://diler.barff.uz/diler/')).toBeTruthy();
  });

  it('B108: bosh sahifa — salom, 4 ko‘rsatkich, daromad grafigi (haqiqiy to‘lovlar), davr tanlovi', async () => {
    const user = userEvent.setup();
    const paidAt = new Date(Date.now() - 3 * 86_400_000).toISOString();
    const old = new Date(Date.now() - 60 * 86_400_000).toISOString();
    const pay = (id: string, amount: number, at: string) => ({
      id,
      amount,
      months: 1,
      method: 'TRANSFER' as const,
      paidAt: at,
      periodFrom: '2026-12-01',
      periodTo: '2027-01-01',
      note: null,
      createdAt: at,
    });
    mockApi(
      vendorRoutes({
        'GET /vendor/p/barff/payments': () =>
          json({ items: [pay('P1', 1_500_000, paidAt), pay('P2', 3_000_000, old)] }),
      }),
    );
    start();
    expect(await screen.findByText('Assalomu alaykum,')).toBeTruthy();
    expect(await screen.findByText('Mening ilovalarim')).toBeTruthy();
    expect(await screen.findByText("1,5 mln so'm")).toBeTruthy();
    expect(await screen.findByText('Yaxshi')).toBeTruthy();
    expect(await screen.findByText("IP tekshiruvi o'chiq")).toBeTruthy();
    // 30 kun: faqat oxirgi to'lov; 90 kun: ikkalasi.
    expect(await screen.findByRole('img', { name: "30 kun — jami 1 500 000 so'm" })).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: '90 kun' }));
    expect(await screen.findByRole('img', { name: "90 kun — jami 4 500 000 so'm" })).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: '7 kun' }));
    expect(screen.getByRole('radio', { name: '7 kun' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('Tizim onlayn')).toBeTruthy();
  });

  it('B98: Sozlamalar → Face ID qurilmalari, o‘chirish', async () => {
    const user = userEvent.setup();
    const { calls } = mockApi(
      vendorRoutes({
        'GET /auth/passkeys': () =>
          json({
            items: [
              {
                id: '01PASSKEY00000000000000000',
                label: 'iPhone',
                createdAt: '2026-12-20T07:00:00.000Z',
                lastUsedAt: null,
              },
            ],
          }),
        'DELETE /auth/passkeys/01PASSKEY00000000000000000': () => json({ ok: true }),
      }),
    );
    start('/settings');
    // S5: Xavfsizlik → Face ID qatori → pastdan oyna.
    await user.click(await screen.findByRole('button', { name: /^Face ID/ }));
    expect(await screen.findByText('iPhone')).toBeTruthy();
    expect(screen.getByText("Bu qurilma yoki brauzer Face ID'ni qo'llamaydi")).toBeTruthy();
    await user.click(screen.getByRole('button', { name: "O'chirish" }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: "O'chirish" }));
    await waitFor(() => {
      expect(calls.some((c) => c.method === 'DELETE')).toBe(true);
    });
  });

  it('VENDOR — menyu', async () => {
    mockApi(vendorRoutes());
    start();
    const nav = await screen.findByRole('navigation', { name: 'Asosiy menyu' });
    const labels = within(nav)
      .getAllByRole('link')
      .map((el) => el.textContent);
    expect(labels).toEqual(['Bosh sahifa', 'Obuna', 'Boshqaruv', 'Statistika', 'Sozlamalar']);
  });

  it.each(['ADMIN', 'AGENT', 'OWNER'] as const)(
    'boshqa rol (%s) — SMY ilovasiga kira olmaydi',
    async (role) => {
      mockApi(signedInRoutes(fakeUser(role)));
      start();
      // B60: alohida "boshqa ilova" oynasi yo'q — kirish oynasi.
      await waitFor(() => {
        expect(window.location.pathname).toBe('/login');
      });
      expect(screen.queryByText(/Bu ilova/)).toBeNull();
    },
  );

  it('Obuna: holat, hodisalar; uzaytirish — summa oylar × narx, POST yuboriladi', async () => {
    const user = userEvent.setup();
    const { calls } = mockApi(
      vendorRoutes({
        'POST /vendor/p/barff/subscription/extend': () =>
          json(sub({ paidUntil: '2027-04-30T18:59:59.000Z', daysLeft: 108 })),
      }),
    );
    start('/subscription');
    expect(await screen.findByText('31.01.2027 gacha')).toBeTruthy();
    expect(screen.getByText('BARFF (MOCK)')).toBeTruthy();
    expect(screen.getByText('Uzaytirildi')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Uzaytirish' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: '3 oy' }));
    expect(within(dialog).getByText('Yangi muddat: 30.04.2027 gacha')).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Saqlash' }));
    await waitFor(() => {
      expect(calls.some((c) => c.path === '/vendor/p/barff/subscription/extend')).toBe(true);
    });
    const body = calls.find((c) => c.path === '/vendor/p/barff/subscription/extend')?.body;
    expect(body).toMatchObject({ months: 3, amount: 4_500_000, method: 'TRANSFER' });
  });

  it('Statistika: sonlar va tizim salomatligi', async () => {
    mockApi(vendorRoutes());
    start('/usage');
    expect(await screen.findByText('42')).toBeTruthy();
    expect(screen.getByText('11.2026')).toBeTruthy();
    expect(await screen.findByText('0004_b07_subscription')).toBeTruthy();
  });

  it('Boshqaruv: bloklash sababsiz yuborilmaydi', async () => {
    const user = userEvent.setup();
    let current = sub();
    const { calls } = mockApi(
      vendorRoutes({
        'GET /vendor/p/barff/subscription': () => json(current),
        'POST /vendor/p/barff/subscription/lock': () => {
          current = sub({ manualLock: true, lockReason: "To'lov yo'q", state: 'SUSPENDED' });
          return json(current);
        },
      }),
    );
    start('/control');
    await user.click(await screen.findByRole('button', { name: 'Tizimni bloklash' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Tizimni bloklash' }));
    expect(await within(dialog).findByText(/Sababni yozing/)).toBeTruthy();
    expect(calls.some((c) => c.path === '/vendor/p/barff/subscription/lock')).toBe(false);

    await user.type(within(dialog).getByLabelText(/Sabab/), "To'lov yo'q");
    await user.click(within(dialog).getByRole('button', { name: 'Tizimni bloklash' }));
    expect(await screen.findByRole('button', { name: 'Blokdan chiqarish' })).toBeTruthy();
    expect(calls.find((c) => c.path === '/vendor/p/barff/subscription/lock')?.body).toEqual({
      reason: "To'lov yo'q",
    });
  });

  it('B64: Boshqaruv → admin «Obuna» tugmasini yashirish (PUT /vendor/subscription/nav)', async () => {
    const user = userEvent.setup();
    let current = sub();
    const { calls } = mockApi(
      vendorRoutes({
        'GET /vendor/p/barff/subscription': () => json(current),
        'PUT /vendor/p/barff/subscription/nav': () => {
          current = sub({ subscriptionNavHidden: true });
          return json(current);
        },
      }),
    );
    start('/control');
    const sw = await screen.findByRole('switch', { name: "Admin ilovasida ko'rsatish" });
    expect(sw.getAttribute('aria-checked')).toBe('true');
    await user.click(sw);
    await waitFor(() => {
      expect(sw.getAttribute('aria-checked')).toBe('false');
    });
    expect(calls.find((c) => c.path === '/vendor/p/barff/subscription/nav')?.body).toEqual({
      hidden: true,
    });
  });

  it('B50: Boshqaruv → "Ilova haqida" matni o‘zgartiriladi (PUT /vendor/about)', async () => {
    const user = userEvent.setup();
    const { calls } = mockApi(
      vendorRoutes({
        'PUT /vendor/p/barff/about': () =>
          json({
            title: 'MOCK sarlavha',
            text: null,
            telegram: 'MOCK_yordam',
            updatedAt: '2026-12-14T10:00:00.000Z',
          }),
      }),
    );
    start('/control');
    const heading = await screen.findByRole('heading', { name: 'Ilova haqida matni' });
    const form = within(heading.closest('form') ?? document.body);
    const title = form.getByLabelText('Sarlavha');
    await user.type(title, 'MOCK sarlavha');
    const tg = form.getByLabelText(/Telegram/);
    await user.type(tg, 'a b');
    expect(await screen.findByText(/Telegram nomi: 5–32/)).toBeTruthy();
    expect(form.getByRole<HTMLButtonElement>('button', { name: 'Saqlash' }).disabled).toBe(true);
    await user.clear(tg);
    await user.type(tg, '@MOCK_yordam');
    expect(screen.getAllByText('MOCK sarlavha').length).toBeGreaterThan(0);
    await user.click(form.getByRole('button', { name: 'Saqlash' }));
    await waitFor(() => {
      expect(
        calls.find((c) => c.method === 'PUT' && c.path === '/vendor/p/barff/about')?.body,
      ).toEqual({
        title: 'MOCK sarlavha',
        text: null,
        telegram: '@MOCK_yordam',
      });
    });
  });

  it('B95: Boshqaruv → davlat cheklovi: sizning davlat, IP tekshiruvi yoqiladi (PUT /vendor/region)', async () => {
    const user = userEvent.setup();
    let current = region();
    const { calls } = mockApi(
      vendorRoutes({
        'GET /vendor/p/barff/region': () => json(current),
        'PUT /vendor/p/barff/region': (init) => {
          current = {
            ...region(),
            settings: JSON.parse(init?.body as string) as VendorRegion['settings'],
          };
          return json(current);
        },
      }),
    );
    start('/control');
    expect(await screen.findByText('Davlat va domen cheklovi')).toBeTruthy();
    expect(screen.getByText('213.230.64.10')).toBeTruthy();
    // Bloklangan urinish ro'yxatda.
    expect(screen.getByText(/5\.8\.1\.1/)).toBeTruthy();
    const sw = screen.getByRole('switch', { name: 'IP bo‘yicha davlat tekshiruvi' });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    await user.click(sw);
    await waitFor(() => {
      expect(sw.getAttribute('aria-checked')).toBe('true');
    });
    expect(
      calls.find((c) => c.method === 'PUT' && c.path === '/vendor/p/barff/region')?.body,
    ).toEqual({
      ipCheck: true,
      countries: { UZ: true, TJ: false, RU: false, OTHER: false },
      domainLock: true,
      mapUzOnly: true,
    });
  });

  it('B97: tozalash menyusi o‘chiriladi; USB kalit fayli yaratiladi', async () => {
    const user = userEvent.setup();
    let current = { mockPurge: true, fullReset: true, keyCreatedAt: null as string | null };
    const created: string[] = [];
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined }),
    );
    const { calls } = mockApi(
      vendorRoutes({
        'GET /vendor/p/barff/setup-controls': () => json(current),
        'PUT /vendor/p/barff/setup-controls': (init) => {
          current = { ...current, ...(JSON.parse(init?.body as string) as object) };
          return json(current);
        },
        'POST /vendor/p/barff/setup-controls/key': () => {
          created.push('x');
          return json(
            {
              fileName: 'BARFF-NOLDAN-KALIT.key',
              content: 'BARFF-NOLDAN-KALIT v1\nkey: abc\n',
              createdAt: '2026-12-19T10:00:00.000Z',
            },
            201,
          );
        },
      }),
    );
    start('/control');
    expect(await screen.findByText('Tozalash menyulari')).toBeTruthy();
    expect(screen.getByText(/Kalit hali yaratilmagan/)).toBeTruthy();
    const sw = screen.getByRole('switch', { name: 'Hammasini noldan boshlash' });
    await user.click(sw);
    await waitFor(() => {
      expect(sw.getAttribute('aria-checked')).toBe('false');
    });
    expect(
      calls.find((c) => c.method === 'PUT' && c.path === '/vendor/p/barff/setup-controls')?.body,
    ).toEqual({
      mockPurge: true,
      fullReset: false,
    });
    await user.click(screen.getByRole('button', { name: 'Kalit faylini yaratish' }));
    expect(await screen.findByText(/Kalit yaratilgan: 19\.12\.2026/)).toBeTruthy();
    expect(created).toHaveLength(1);
  });
});
