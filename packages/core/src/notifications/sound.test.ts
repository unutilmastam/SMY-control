import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** B32: mijoz ovoz fayli chalinadi; fayl tayyor bo'lmasa — zaxira tonlar. */
class FakeNode {
  gain = { value: 1, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
  frequency = { value: 0 };
  type = 'sine';
  buffer: unknown = null;
  connect = vi.fn((n: unknown) => n);
  start = vi.fn();
  stop = vi.fn();
}

const created: { sources: FakeNode[]; oscillators: FakeNode[] } = { sources: [], oscillators: [] };

class FakeAudioContext {
  state = 'running';
  currentTime = 0;
  destination = {};
  resume = vi.fn(() => Promise.resolve());
  decodeAudioData = vi.fn(() => Promise.resolve({ duration: 1 }));
  createGain = () => new FakeNode();
  createOscillator = () => {
    const n = new FakeNode();
    created.oscillators.push(n);
    return n;
  };
  createBufferSource = () => {
    const n = new FakeNode();
    created.sources.push(n);
    return n;
  };
}

describe('B32 bildirishnoma ovozi', () => {
  beforeEach(() => {
    vi.resetModules();
    created.sources = [];
    created.oscillators = [];
    vi.stubGlobal('AudioContext', FakeAudioContext);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fayl yuklangach — faylni chaladi, 60 s ichida takrorlamaydi', async () => {
    const fetchMock = vi.fn((url: string) => {
      urls.push(url);
      return Promise.resolve(new Response(new ArrayBuffer(8), { status: 200 }));
    });
    const urls: string[] = [];
    vi.stubGlobal('fetch', fetchMock);
    const s = await import('./sound');
    s.unlockAudio();
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(urls[0]).toMatch(/notify.*\.mp3/);
    expect(s.playNotify()).toBe(true);
    expect(created.sources).toHaveLength(1);
    expect(created.sources[0]?.start).toHaveBeenCalled();
    expect(created.oscillators).toHaveLength(0);
    expect(s.playNotify()).toBe(false);
  });

  it('fayl yuklanmasa — zaxira tonlar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
    const s = await import('./sound');
    s.unlockAudio();
    expect(s.playSound({ fallback: { freqs: [440, 880] } })).toBe(true);
    expect(created.sources).toHaveLength(0);
    expect(created.oscillators).toHaveLength(2);
  });
});
