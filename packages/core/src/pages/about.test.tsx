import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeAll, describe, expect, it } from 'vitest';
import { telegramUrl } from '../about';
import { initI18n, pageMessagesReady } from '../i18n';
import { AboutCard } from './AboutSection';

/** B35: Sozlamalar → "Ilova haqida". */
describe('B35/B50: Ilova haqida', () => {
  const i18n = initI18n('uz');
  beforeAll(async () => {
    await pageMessagesReady();
  });

  it('matn, Telegram havolasi va versiya', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <AboutCard telegram="@barff_yordam" />
      </I18nextProvider>,
    );
    expect(screen.getByRole('heading', { name: 'Ilova haqida' })).toBeTruthy();
    expect(screen.getByText('Fikringiz biz uchun muhim!')).toBeTruthy();
    expect(screen.getByText(/Biz bilan bog‘laning!/)).toBeTruthy();
    const link = screen.getByRole('link', { name: /Telegram orqali yozish/ });
    expect(link.getAttribute('href')).toBe('https://t.me/barff_yordam');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(screen.getByText('Versiya')).toBeTruthy();
  });

  it('Telegram berilmagan — havola yo‘q, matn bor', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <AboutCard telegram={null} />
      </I18nextProvider>,
    );
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText(/yanada yaxshilashga yordam beradi/)).toBeTruthy();
  });

  it('telegramUrl: @ olib tashlanadi', () => {
    expect(telegramUrl('@abc_1')).toBe('https://t.me/abc_1');
  });
});

describe('B35: yaratuvchi Telegrami', () => {
  it('standart — @ITcoDe_Uz', async () => {
    const { CREATOR_TELEGRAM } = await import('../about');
    expect(CREATOR_TELEGRAM).toBe('ITcoDe_Uz');
    expect(telegramUrl(CREATOR_TELEGRAM ?? '')).toBe('https://t.me/ITcoDe_Uz');
  });
});

describe('B50: SMY bergan matn', () => {
  const i18n = initI18n('uz');
  beforeAll(async () => {
    await pageMessagesReady();
  });

  it('sarlavha, matn va Telegram — berilgani ko‘rinadi', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <AboutCard title="MOCK sarlavha" text="MOCK matn" telegram="MOCK_yordam" />
      </I18nextProvider>,
    );
    expect(screen.getByText('MOCK sarlavha')).toBeTruthy();
    expect(screen.getByText('MOCK matn')).toBeTruthy();
    expect(screen.queryByText('Fikringiz biz uchun muhim!')).toBeNull();
    expect(screen.getByRole('link').getAttribute('href')).toBe('https://t.me/MOCK_yordam');
  });
});
