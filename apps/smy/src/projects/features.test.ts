import { setupControlsSchema } from '@smy/shared';
import { describe, expect, it } from 'vitest';
import { projectFeatures } from './features';

describe("silliq dizayn (Unutilmas Ta'm)", () => {
  it("kartochka faqat Unutilmas Ta'm loyihasida", () => {
    expect(projectFeatures('unutilmastam').softDesign).toBe(true);
    expect(projectFeatures('barff').softDesign).toBe(false);
    expect(projectFeatures(null).softDesign).toBe(false);
  });
  it("eski yozuvlarda yo'q — ikkalasi o'chiq", () => {
    const v = setupControlsSchema.parse({ mockPurge: true, fullReset: true });
    expect(v.softAdmin).toBe(false);
    expect(v.softClient).toBe(false);
    const w = setupControlsSchema.parse({ mockPurge: true, fullReset: true, softClient: true });
    expect(w.softClient).toBe(true);
    expect(w.softAdmin).toBe(false);
  });
});

describe('S13: ovozli yordamchi — har loyiha o‘z ilovalari', () => {
  it('BARFF: 4 ilova, UT: 3 ilova, boshqalar: yo‘q', () => {
    expect(projectFeatures('barff').assistantApps.map((a) => a.id)).toEqual([
      'admin',
      'diler',
      'ombor',
      'kuryer',
    ]);
    expect(projectFeatures('unutilmastam').assistantApps.map((a) => a.id)).toEqual([
      'admin',
      'client',
      'agent',
    ]);
    expect(projectFeatures('boshqa').assistantApps).toEqual([]);
  });
  it("eski yozuvlarda yo'q — hech qayerda yoqilmagan", () => {
    expect(setupControlsSchema.parse({ mockPurge: true, fullReset: true }).assistantApps).toEqual(
      [],
    );
  });
});
