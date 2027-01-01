import { describe, expect, it } from 'vitest';
import { normLink, normTelegram } from './social';

describe('K15: obuna manzillari', () => {
  it('Telegram: har xil yozuv → @kanal', () => {
    expect(normTelegram('https://t.me/barff_uz')).toBe('@barff_uz');
    expect(normTelegram('t.me/barff_uz/')).toBe('@barff_uz');
    expect(normTelegram('barff_uz')).toBe('@barff_uz');
    expect(normTelegram('@barff_uz')).toBe('@barff_uz');
    expect(normTelegram('  ')).toBeNull();
    expect(normTelegram('https://t.me/+AbCdEf')).toBe(false);
    expect(normTelegram('abc')).toBe(false);
  });
  it('Instagram va YouTube: https qo‘shiladi, boshqa sayt — xato', () => {
    expect(normLink('instagram.com/barff', 'instagram')).toBe('https://instagram.com/barff');
    expect(normLink('@barff', 'instagram')).toBe('https://instagram.com/barff');
    expect(normLink('http://www.instagram.com/barff', 'instagram')).toBe(
      'https://www.instagram.com/barff',
    );
    expect(normLink('https://example.com/x', 'instagram')).toBe(false);
    expect(normLink('@barff', 'youtube')).toBe('https://youtube.com/@barff');
    expect(normLink('https://youtu.be/abc', 'youtube')).toBe('https://youtu.be/abc');
    expect(normLink('youtube.com', 'youtube')).toBe(false);
    expect(normLink('', 'youtube')).toBeNull();
  });
});
