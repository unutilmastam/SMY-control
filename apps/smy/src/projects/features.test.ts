import { setupControlsSchema } from '@smy/shared';
import { describe, expect, it } from 'vitest';
import { projectFeatures } from './features';

describe("admin ikkinchi dizayn (Unutilmas Ta'm)", () => {
  it("tugma faqat Unutilmas Ta'm loyihasida", () => {
    expect(projectFeatures('unutilmastam').adminDesign).toBe(true);
    expect(projectFeatures('barff').adminDesign).toBe(false);
    expect(projectFeatures(null).adminDesign).toBe(false);
  });
  it("eski yozuvlarda yo'q — o'chiq (eski dizayn)", () => {
    expect(setupControlsSchema.parse({ mockPurge: true, fullReset: true }).adminDesign2).toBe(
      false,
    );
    expect(
      setupControlsSchema.parse({ mockPurge: true, fullReset: true, adminDesign2: true })
        .adminDesign2,
    ).toBe(true);
  });
});
