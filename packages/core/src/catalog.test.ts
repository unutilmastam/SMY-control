import { describe, expect, it } from 'vitest';
import { pickName, volumeParts } from './catalog';

describe('katalog formatlash', () => {
  it('pickName', () => {
    const n = { uz: 'Anor', uzCyrl: 'Анор', ru: 'Гранат' };
    expect(pickName(n, 'uz')).toBe('Anor');
    expect(pickName(n, 'uz-Cyrl')).toBe('Анор');
    expect(pickName(n, 'ru')).toBe('Гранат');
    expect(pickName(n, 'en')).toBe('Anor');
  });
  it('volumeParts', () => {
    expect(volumeParts(350)).toEqual({ unit: 'ml', value: '350' });
    expect(volumeParts(1000)).toEqual({ unit: 'l', value: '1' });
    expect(volumeParts(1500)).toEqual({ unit: 'l', value: '1,5' });
    expect(volumeParts(500, 'g')).toEqual({ unit: 'g', value: '500' });
    expect(volumeParts(1250, 'g')).toEqual({ unit: 'kg', value: '1,25' });
  });
});
