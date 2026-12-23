import { describe, expect, it } from 'vitest';
import { boundsOf, clusterPoints, paddedBounds, project } from './clusters';

const pts = [
  { id: 'a', lat: 38.2672, lng: 67.8981 },
  { id: 'b', lat: 38.2673, lng: 67.8982 },
  { id: 'c', lat: 37.2249, lng: 67.2791 },
];

describe('klasterlash', () => {
  it('uzoq zoomda yaqin nuqtalar birlashadi, uzoqdagisi alohida', () => {
    const items = clusterPoints(pts, 10);
    const clusters = items.filter((i) => i.type === 'cluster');
    expect(clusters).toHaveLength(1);
    expect(clusters[0]?.type === 'cluster' && clusters[0].points.map((p) => p.id)).toEqual([
      'a',
      'b',
    ]);
    expect(items.filter((i) => i.type === 'point')).toHaveLength(1);
  });

  it('ko‘cha darajasida (zoom ≥ 16) klaster yo‘q', () => {
    expect(clusterPoints(pts, 17).every((i) => i.type === 'point')).toBe(true);
  });

  it('project: zoom oshsa koordinata 2 barobar', () => {
    const a = project(38, 67, 5);
    const b = project(38, 67, 6);
    expect(b.x / a.x).toBeCloseTo(2);
  });

  it('boundsOf', () => {
    expect(boundsOf(pts)).toEqual([
      [67.2791, 37.2249],
      [67.8982, 38.2673],
    ]);
    expect(boundsOf([])).toBeNull();
  });
});

describe('B56: paddedBounds', () => {
  it('uzoq nuqtalar — aynan chegara', () => {
    expect(
      paddedBounds([
        { lat: 41.2, lng: 69.1 },
        { lat: 41.3, lng: 69.3 },
      ]),
    ).toEqual([
      [69.1, 41.2],
      [69.3, 41.3],
    ]);
  });
  it('juda yaqin nuqtalar — kamida minSpan', () => {
    const b = paddedBounds([
      { lat: 41.3, lng: 69.2 },
      { lat: 41.3001, lng: 69.2 },
    ]);
    if (!b) throw new Error('null');
    expect(b[1][1] - b[0][1]).toBeCloseTo(0.003, 6);
    expect(b[1][0] - b[0][0]).toBeCloseTo(0.003, 6);
  });
  it('bo‘sh — null', () => {
    expect(paddedBounds([])).toBeNull();
  });
});
