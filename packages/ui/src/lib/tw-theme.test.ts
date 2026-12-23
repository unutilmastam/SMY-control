import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cn } from './cn';
import { THEME_COLORS } from './tw-theme';

describe('tw-theme', () => {
  it('theme.css dagi barcha --color-* tokenlari ro‘yxatda', () => {
    const css = readFileSync(resolve(__dirname, '../styles/theme.css'), 'utf8');
    const names = [...css.matchAll(/^\s+--color-([a-z0-9-]+):/gm)].map((m) => m[1]);
    expect([...THEME_COLORS].sort()).toEqual([...names].sort());
  });
});

describe('cn (tailwind-merge)', () => {
  it('ziddiyatda keyingi klass ustun', () => {
    expect(cn('bg-surface-2 p-1', 'bg-primary')).toBe('p-1 bg-primary');
    expect(cn('border-transparent', 'border-border-strong')).toBe('border-border-strong');
    expect(cn('text-2', 'text-st-way')).toBe('text-st-way');
    expect(cn('shadow-md', 'shadow-primary')).toBe('shadow-primary');
    expect(cn('rounded-md', 'rounded-full')).toBe('rounded-full');
  });

  it('rang va o‘lcham bir-birini o‘chirmaydi', () => {
    expect(cn('text-sm', 'text-2')).toBe('text-sm text-2');
    expect(cn('text-lg text-primary')).toBe('text-lg text-primary');
    expect(cn('fixed', 'absolute')).toBe('absolute');
  });
});
