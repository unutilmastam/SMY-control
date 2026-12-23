import notifyUrl from './notify.mp3?url';

/**
 * Ilova ichidagi ovozli signal (B28 → B32). B32: mijoz bergan ovoz fayli
 * ("BARFF Variant 2 — Warm Duo", `notify.mp3`) — barcha ilovalarda yagona bildirishnoma ovozi.
 * Brauzer (ayniqsa iOS) ovozni faqat foydalanuvchi bir marta bosgandan keyin ruxsat beradi:
 * birinchi bosishda `AudioContext` ochiladi va fayl yuklanadi (`armAudioUnlock`). Fayl hali
 * yuklanmagan/dekodlanmagan bo'lsa — eski WebAudio tonlari zaxira sifatida chalinadi.
 * Ilova yopiq bo'lsa ovozni tizim push bildirishnomasi chaladi (veb push o'z ovozini bermaydi).
 */
let ctx: AudioContext | null = null;
let lastAt = Number.NEGATIVE_INFINITY;
let buffer: AudioBuffer | null = null;
let loading: Promise<void> | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  ctx ??= new AudioContext();
  return ctx;
}

/** Ovoz faylini bir marta yuklab dekodlaydi (xato bo'lsa keyingi safar qayta urinadi). */
function loadSound(ac: AudioContext): Promise<void> {
  loading ??= fetch(notifyUrl)
    .then((res) => {
      if (!res.ok) throw new Error(`sound ${String(res.status)}`);
      return res.arrayBuffer();
    })
    .then((data) => ac.decodeAudioData(data))
    .then((decoded) => {
      buffer = decoded;
    })
    .catch(() => {
      loading = null;
    });
  return loading;
}

export function unlockAudio(): void {
  const ac = audio();
  if (!ac) return;
  void ac.resume();
  if (!buffer) void loadSound(ac);
}

/** Birinchi bosishda ovozni ochadi (bir marta). */
export function armAudioUnlock(target: Document = document): void {
  target.addEventListener('pointerdown', unlockAudio, { once: true, capture: true });
}

export interface ChimeOptions {
  freqs: readonly number[];
  type?: OscillatorType;
  /** Tonlar orasidagi vaqt (s). */
  gap?: number;
  peak?: number;
  /** Bir ton davomiyligi (s). */
  length?: number;
}

/** Oxirgi signal vaqti (ms, `performance.now`) — ketma-ket signallarni birlashtirish uchun. */
export function lastChimeAt(): number {
  return lastAt;
}

/** Tonlar ketma-ketligi (zaxira). Ovoz hali ochilmagan bo'lsa — jim (xato emas). */
export function playChime({
  freqs,
  type = 'sine',
  gap = 0.16,
  peak = 0.25,
  length = 0.14,
}: ChimeOptions): boolean {
  const ac = audio();
  if (ac?.state !== 'running') return false;
  lastAt = performance.now();
  const t0 = ac.currentTime;
  for (const [i, freq] of freqs.entries()) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = t0 + i * gap;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(ac.destination);
    osc.start(start);
    osc.stop(start + length + 0.01);
  }
  return true;
}

export interface SoundOptions {
  /** Ovoz balandligi 0..1 (fayl uchun). */
  volume?: number;
  /** Fayl hali tayyor bo'lmasa chalinadigan tonlar. */
  fallback: ChimeOptions;
}

/** BARFF bildirishnoma ovozi (fayl); tayyor bo'lmasa — zaxira tonlar. */
export function playSound({ volume = 1, fallback }: SoundOptions): boolean {
  const ac = audio();
  if (ac?.state !== 'running') return false;
  if (!buffer) {
    void loadSound(ac);
    return playChime(fallback);
  }
  lastAt = performance.now();
  const src = ac.createBufferSource();
  const gain = ac.createGain();
  src.buffer = buffer;
  gain.gain.value = volume;
  src.connect(gain).connect(ac.destination);
  src.start();
  return true;
}

/**
 * Yangi bildirishnoma signali. Shu hodisa uchun ilova o'z signalini (kuryer — yangi topshiriq,
 * admin — yangi buyurtma) yaqinda chalgan bo'lsa — takrorlanmaydi.
 */
export function playNotify(quietWindowMs = 60_000): boolean {
  if (performance.now() - lastAt < quietWindowMs) return false;
  return playSound({
    volume: 0.8,
    fallback: { freqs: [988, 1319], type: 'sine', gap: 0.14, peak: 0.22, length: 0.12 },
  });
}
