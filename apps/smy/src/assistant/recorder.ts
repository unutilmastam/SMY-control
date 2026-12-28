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

/** Gap tugagach shuncha jimlik bo'lsa — yozish o'zi to'xtaydi. */
const SILENCE_MS = 1100;
/** Shuncha vaqt ichida gap boshlanmasa — yozish bekor qilinadi. */
const NO_SPEECH_MS = 7000;
const SPEECH_LEVEL = 0.14;
const QUIET_LEVEL = 0.06;

/**
 * `onAutoStop('done')` — gapirib bo'lindi (jimlik); `'silent'` — umuman gapirilmadi;
 * `'max'` — eng uzun vaqt tugadi.
 */
export async function startRecording(
  onAutoStop: (why: 'done' | 'silent' | 'max') => void,
): Promise<Recording> {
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
  const timer = window.setTimeout(() => {
    onAutoStop('max');
  }, ASSISTANT_MAX_SECONDS * 1000);

  const peak = () => {
    analyser.getByteTimeDomainData(buf);
    let p = 0;
    for (const v of buf) p = Math.max(p, Math.abs(v - 128));
    return Math.min(1, p / 64);
  };
  // jimlikni sezish: gap boshlangach 1,1 s jim — tugadi
  let spoke = false;
  let quietSince = 0;
  let fired = false;
  const vad = window.setInterval(() => {
    if (fired) return;
    const lvl = peak();
    const t = performance.now();
    if (lvl > SPEECH_LEVEL) {
      spoke = true;
      quietSince = 0;
    } else if (spoke && lvl < QUIET_LEVEL) {
      quietSince ||= t;
      if (t - quietSince > SILENCE_MS) {
        fired = true;
        onAutoStop('done');
      }
    } else if (!spoke && t - started > NO_SPEECH_MS) {
      fired = true;
      onAutoStop('silent');
    }
  }, 60);

  const release = () => {
    window.clearTimeout(timer);
    window.clearInterval(vad);
    stream.getTracks().forEach((tr) => {
      tr.stop();
    });
    void ctx.close().catch(() => undefined);
  };

  return {
    level: peak,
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

/* ---------------------------------------------------------------- ovozli javobni o'qish */

let out: AudioContext | null = null;
let playing: AudioBufferSourceNode | null = null;

/** Bosish paytida chaqiriladi — iPhone ovozni faqat foydalanuvchi bosgandan keyin ruxsat beradi. */
export function unlockAudio(): void {
  try {
    out ??= new AudioContext();
    if (out.state === 'suspended') void out.resume();
  } catch {
    /* ovoz yo'q — jim ishlaydi */
  }
}

export function stopSpeaking(): void {
  try {
    playing?.stop();
  } catch {
    /* */
  }
  playing = null;
}

/** 16-bit PCM (base64) ni o'qiydi; tugagach resolve. */
export function playPcm(b64: string, rate: number): Promise<void> {
  stopSpeaking();
  const ctx = out;
  if (!ctx) return Promise.resolve();
  const bin = atob(b64);
  const n = Math.floor(bin.length / 2);
  const buf = ctx.createBuffer(1, Math.max(1, n), rate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < n; i++) {
    const v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8);
    ch[i] = (v >= 0x8000 ? v - 0x10000 : v) / 0x8000;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  playing = src;
  return new Promise((resolve) => {
    src.onended = () => {
      if (playing === src) playing = null;
      resolve();
    };
    src.start();
  });
}
