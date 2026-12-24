import { describe, expect, it } from 'vitest';
import { createProjectSchema, isPublicSiteUrl } from './projects';

describe('isPublicSiteUrl (S3)', () => {
  it('to‘g‘ri manzillar', () => {
    expect(isPublicSiteUrl('https://diler.barff.uz')).toBe(true);
    expect(isPublicSiteUrl('https://dokon.example.com/app/')).toBe(true);
    expect(isPublicSiteUrl('https://localhost:5177')).toBe(true);
  });
  it('xato domen oxiri ushlanadi', () => {
    expect(isPublicSiteUrl('https://diler.barff.uz01')).toBe(false);
    expect(isPublicSiteUrl('https://dokon')).toBe(false);
    expect(createProjectSchema.shape.url.safeParse('https://diler.barff.uz01').success).toBe(false);
  });
});
