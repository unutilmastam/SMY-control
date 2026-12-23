import { describe, expect, it } from 'vitest';
import { curveBetween } from './MapView';

describe('B60: kuryer chizig‘i — yo‘l topilmasa yumshoq yoy', () => {
  it('uchlari aynan nuqtalar, o‘rtasi to‘g‘ri chiziqdan chetga chiqqan', () => {
    const a: [number, number] = [67.27, 37.22];
    const b: [number, number] = [67.29, 37.24];
    const c = curveBetween([a, b]);
    expect(c).toHaveLength(25);
    expect(c[0]).toEqual(a);
    expect(c[24]?.[0]).toBeCloseTo(b[0], 10);
    expect(c[24]?.[1]).toBeCloseTo(b[1], 10);
    const mid = c[12] ?? [0, 0];
    // To'g'ri chiziq o'rtasi (67.28, 37.23) — yoy undan siljigan.
    expect(Math.hypot(mid[0] - 67.28, mid[1] - 37.23)).toBeGreaterThan(0.002);
  });
});
