// @vitest-environment jsdom
import { APPS } from '@smy/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CoreProvider } from '../auth/context';
import { AuthSession } from '../auth/session';
import { initI18n, pageMessagesReady } from '../i18n';
import { mockApi } from '../test/fake-api';
import { DeliveryProofCard } from './DeliveryProofCard';

/** B39 / B47: yuk rasmi va imzo — sessiya bilan yuklanadi (to'g'ridan-to'g'ri havola 401). */
describe('B39: DeliveryProofCard', () => {
  const i18n = initI18n('uz');
  beforeAll(async () => {
    await pageMessagesReady();
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined }),
    );
  });

  function wrap(children: ReactNode) {
    return (
      <QueryClientProvider client={new QueryClient()}>
        <CoreProvider session={new AuthSession()} app={APPS.admin}>
          <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
        </CoreProvider>
      </QueryClientProvider>
    );
  }

  it('rasm, imzo va qabul qiluvchi — fayl API orqali yuklanadi', async () => {
    const png = () => new Response('x', { headers: { 'content-type': 'image/png' } });
    const api = mockApi({
      'GET /files/proofs/A.webp': png,
      'GET /files/signatures/B.png': png,
    });
    render(
      wrap(
        <DeliveryProofCard
          proof={{
            photoUrl: '/api/v1/files/proofs/A.webp',
            signatureUrl: '/api/v1/files/signatures/B.png',
            receivedBy: 'MOCK Sotuvchi',
            at: '2026-12-14T10:00:00.000Z',
          }}
        />,
      ),
    );
    expect(screen.getByRole('heading', { name: 'Yetkazish dalili' })).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByRole('img', { name: 'Yuk rasmi' }).getAttribute('src')).toBe('blob:x');
    });
    expect(screen.getByRole('img', { name: 'Imzo' })).toBeTruthy();
    expect(api.calls.map((c) => c.path).sort()).toEqual([
      '/files/proofs/A.webp',
      '/files/signatures/B.png',
    ]);
    expect(screen.getByText('MOCK Sotuvchi')).toBeTruthy();
  });

  it("dalil yo'q — hech narsa chizilmaydi", () => {
    const { container } = render(wrap(<DeliveryProofCard proof={null} />));
    expect(container.innerHTML).toBe('');
  });
});
