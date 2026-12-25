import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DesignToggle } from './DesignToggle';
import { DESIGN_STORAGE_KEY, applyDesign, initDesign, readStoredDesign } from './design';

const labels = { group: 'Dizayn', classic: 'Klassik', soft: 'Yumshoq' };

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.design;
});

describe('S4: dizayn tanlovi', () => {
  it('standart — klassik, data-design yo‘q', () => {
    expect(readStoredDesign()).toBe('classic');
    initDesign();
    expect(document.documentElement.dataset.design).toBeUndefined();
  });

  it('noto‘g‘ri qiymat klassikka qaytadi', () => {
    localStorage.setItem(DESIGN_STORAGE_KEY, 'neon');
    expect(readStoredDesign()).toBe('classic');
  });

  it('yumshoq tanlansa <html data-design="soft"> va saqlanadi', () => {
    render(<DesignToggle labels={labels} />);
    fireEvent.click(screen.getByRole('radio', { name: /Yumshoq/ }));
    expect(document.documentElement.dataset.design).toBe('soft');
    expect(localStorage.getItem(DESIGN_STORAGE_KEY)).toBe('soft');
    fireEvent.click(screen.getByRole('radio', { name: /Klassik/ }));
    expect(document.documentElement.dataset.design).toBeUndefined();
    expect(localStorage.getItem(DESIGN_STORAGE_KEY)).toBeNull();
  });

  it('applyDesign soft — qayta yuklanganda ham tiklanadi', () => {
    localStorage.setItem(DESIGN_STORAGE_KEY, 'soft');
    initDesign();
    expect(document.documentElement.dataset.design).toBe('soft');
    applyDesign('classic');
    expect(document.documentElement.dataset.design).toBeUndefined();
  });
});
