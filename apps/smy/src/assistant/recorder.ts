import { ASSISTANT_MAX_SECONDS } from '@smy/shared/assistant';

/**
 * S13: mikrofondan ovoz yozish → 16 kHz mono WAV (base64). WAV hamma brauzerda bir xil
 * (iPhone Safari mp4, Chrome webm yozadi — Gemini uchun bitta format qulay) va kichik:
 * ~32 KB/soniya.
 */
export interface Recording {
  /** Yozishni tugatadi va WAV qaytaradi (juda qisqa yoki jim bo'lsa — null). */
  stop: () => Promise<{ mime: 'audio/wav'; data: string; seconds: number } | null>;
  cancel: () => void;
  /** Ovoz balandligi 0..1 (animatsiya uchun). */
  level: () => number;
}

const RATE = 16_000;

export function canRecord(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'mediaDevices' in navigator &&
    typeof navigator.mediaDevices.getUserMedia === 'function' &&
    typeof MediaRecorder !== 'undefined'
  );
}

export async function startRecording(onAutoStop: () => void): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  const ctx = new AudioContext();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const buf = new Uint8Array(analyser.fftSize);

  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const stopped = new Promise<void>((resolve) => {
    rec.onstop = () => {
      resolve();
    };
  });
  rec.start(250);
  const started = performance.now();
  const timer = window.setTimeout(onAutoStop, ASSISTANT_MAX_SECONDS * 1000);

  const release = () => {
    window.clearTimeout(timer);
    stream.getTracks().forEach((tr) => {
      tr.stop();
    });
    void ctx.close().catch(() => undefined);
  };

  return {
    level: () => {
      analyser.getByteTimeDomainData(buf);
      let peak = 0;
      for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
      return Math.min(1, peak / 64);
    },
    cancel: () => {
      if (rec.state !== 'inactive') rec.stop();
      release();
    },
    stop: async () => {
      if (rec.state !== 'inactive') rec.stop();
      await stopped;
      const seconds = (performance.now() - started) / 1000;
      release();
      if (seconds < 0.6 || chunks.length === 0) return null;
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
      const wav = await toWav16k(await blob.arrayBuffer());
      return { mime: 'audio/wav', data: toBase64(wav), seconds };
    },
  };
}

async function toWav16k(input: ArrayBuffer): Promise<Uint8Array> {
  const decodeCtx = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await decodeCtx.decodeAudioData(input);
  } finally {
    void decodeCtx.close().catch(() => undefined);
  }
  const length = Math.max(1, Math.ceil(decoded.duration * RATE));
  const off = new OfflineAudioContext(1, length, RATE);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  const pcm = (await off.startRendering()).getChannelData(0);

  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const str = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i));
  };
  str(0, 'RIFF');
  out.setUint32(4, 36 + pcm.length * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, 1, true);
  out.setUint32(24, RATE, true);
  out.setUint32(28, RATE * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  str(36, 'data');
  out.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) {
    const v = Math.max(-1, Math.min(1, pcm[i] ?? 0));
    out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return new Uint8Array(out.buffer);
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}
