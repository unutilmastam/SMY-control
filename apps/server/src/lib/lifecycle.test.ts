import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lifecycleInfo, startLifecycle } from './lifecycle';

describe('B104: qora quti', () => {
  it('oldingi jarayon o‘zi xabar bermay to‘xtagan — killed, yashagan vaqti va xotirasi', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'beat-')), 'beat.json');
    writeFileSync(
      file,
      JSON.stringify({
        pid: 1,
        startedAt: '2026-12-22T10:00:00.000Z',
        lastBeat: '2026-12-22T10:00:40.000Z',
        rssMb: 510,
        heapMb: 300,
      }),
    );
    startLifecycle(file);
    const info = lifecycleInfo();
    expect(info.previous).toEqual({
      lived: 40,
      rssMb: 510,
      end: 'killed',
      at: '2026-12-22T10:00:40.000Z',
    });
    expect(info.rssMb).toBeGreaterThan(0);
  });
});
