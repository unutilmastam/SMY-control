/**
 * B99: konsol ovozlari (Web Audio — fayl yo'q, sintez). Face ID tekshiruvida "maxfiy tizim"
 * kayfiyati: skaner chiqillashi, ma'lumot oqimi, "ruxsat berildi" akkordi, rad etish g'ingillashi.
 * Sozlamada o'chiriladi (`smy.sfx`). iPhone ovozni faqat bosishdan keyin yoqadi — `unlock()`.
 */
const FLAG = 'smy.sfx';

export function soundOn(): boolean {
  try {
    return localStorage.getItem(FLAG) !== '0';
  } catch {
    return true;
  }
}
export function setSoundOn(on: boolean): void {
  try {
    if (on) localStorage.removeItem(FLAG);
    else localStorage.setItem(FLAG, '0');
  } catch {
    // private rejim
  }
}

type Ctx = AudioContext;
let ctx: Ctx | null = null;

function audio(): Ctx | null {
  if (!soundOn()) return null;
  if (ctx) return ctx;
  const w =
    typeof window === 'undefined'
      ? undefined
      : (window as unknown as {
          AudioContext?: typeof AudioContext;
          webkitAudioContext?: typeof AudioContext;
        });
  const AC = w?.AudioContext ?? w?.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Bosish/teginish ichida chaqiriladi — iOS ovoz kanalini ochadi. */
export function unlockAudio(): void {
  const c = audio();
  if (c?.state === 'suspended') void c.resume().catch(() => undefined);
}

function tone(
  freq: number,
  at: number,
  dur: number,
  opts: { type?: OscillatorType; gain?: number; to?: number } = {},
): void {
  const c = audio();
  if (c?.state !== 'running') return;
  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = opts.type ?? 'square';
  osc.frequency.setValueAtTime(freq, t0);
  if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t0 + dur);
  const peak = opts.gain ?? 0.05;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function vibrate(pattern: number | number[]): void {
  try {
    if (soundOn() && 'vibrate' in navigator) navigator.vibrate(pattern);
  } catch {
    // qo'llanmaydi
  }
}

/** Ishga tushish: tez ko'tariluvchi ma'lumot chiqillashi. */
export function sfxBoot(): void {
  [880, 1320, 990, 1760, 1480].forEach((f, i) => {
    tone(f, i * 0.06, 0.04, { gain: 0.035 });
  });
}

/** Bitta konsol qatori chiqqanda. */
export function sfxLine(): void {
  tone(1900 + Math.random() * 600, 0, 0.03, { gain: 0.025 });
}

/**
 * Skanerlash davomida: past g'uvillash + skaner chizig'i chiqillashi + tasodifiy ma'lumot
 * "bip"lari. To'xtatish funksiyasi qaytadi.
 */
export function sfxScan(): () => void {
  const c = audio();
  if (c?.state !== 'running') return () => undefined;
  const hum = c.createOscillator();
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  const g = c.createGain();
  hum.type = 'sawtooth';
  hum.frequency.value = 96;
  lfo.frequency.value = 0.7;
  lfoGain.gain.value = 40;
  lfo.connect(lfoGain).connect(hum.frequency);
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  g.gain.setValueAtTime(0.0001, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.03, c.currentTime + 0.3);
  hum.connect(filter).connect(g).connect(c.destination);
  hum.start();
  lfo.start();
  let n = 0;
  const timer = window.setInterval(() => {
    n += 1;
    tone(n % 2 ? 2400 : 1800, 0, 0.025, { gain: 0.022 });
    if (Math.random() < 0.45) tone(600 + Math.random() * 2400, 0.07, 0.03, { gain: 0.018 });
    if (n % 6 === 0) tone(420, 0, 0.18, { type: 'triangle', gain: 0.03, to: 820 });
  }, 140);
  return () => {
    window.clearInterval(timer);
    const t = c.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    hum.stop(t + 0.2);
    lfo.stop(t + 0.2);
  };
}

/** Tekshirish: tez ma'lumot oqimi. */
export function sfxProcess(): void {
  for (let i = 0; i < 10; i++) tone(900 + Math.random() * 2200, i * 0.045, 0.03, { gain: 0.022 });
}

/** "Ruxsat berildi": ko'tariluvchi uch tovushli akkord + yumshoq ovoz. */
export function sfxGranted(): void {
  tone(660, 0, 0.12, { type: 'triangle', gain: 0.06 });
  tone(880, 0.11, 0.12, { type: 'triangle', gain: 0.06 });
  tone(1320, 0.22, 0.38, { type: 'triangle', gain: 0.07 });
  tone(1760, 0.22, 0.38, { type: 'sine', gain: 0.03 });
  vibrate([18, 40, 18]);
}

/** "Ruxsat berilmadi": past ikki marta g'ingillash. */
export function sfxDenied(): void {
  tone(180, 0, 0.16, { type: 'sawtooth', gain: 0.06, to: 120 });
  tone(150, 0.2, 0.24, { type: 'sawtooth', gain: 0.06, to: 90 });
  vibrate([60, 50, 60]);
}

/* ------------------------------------------------------------------ S3: interfeys ovozlari */

/** Tugma bosilganda — juda yumshoq "tik". */
export function sfxTap(): void {
  tone(1500, 0, 0.018, { type: 'sine', gain: 0.018 });
}

/** Almashtirgich (yoqish/o'chirish). */
export function sfxToggle(on: boolean): void {
  tone(on ? 880 : 660, 0, 0.05, { type: 'triangle', gain: 0.035, to: on ? 1320 : 440 });
  vibrate(8);
}

/** Muvaffaqiyat: ikki ko'tariluvchi tovush. */
export function sfxSuccess(): void {
  tone(784, 0, 0.09, { type: 'triangle', gain: 0.045 });
  tone(1175, 0.08, 0.16, { type: 'triangle', gain: 0.05 });
  vibrate(12);
}

/** Xato: past qisqa ikki tovush. */
export function sfxError(): void {
  tone(260, 0, 0.12, { type: 'sawtooth', gain: 0.035, to: 200 });
  tone(200, 0.13, 0.16, { type: 'sawtooth', gain: 0.035, to: 150 });
  vibrate([30, 40, 30]);
}

/** Yangi bildirishnoma: qo'ng'iroqcha. */
export function sfxNotify(): void {
  tone(1319, 0, 0.14, { type: 'sine', gain: 0.06 });
  tone(1760, 0.12, 0.26, { type: 'sine', gain: 0.05 });
  tone(2637, 0.12, 0.2, { type: 'sine', gain: 0.015 });
  vibrate([20, 60, 20]);
}

/** Muhim ogohlantirish (loyiha ishlamayapti). */
export function sfxAlert(): void {
  [0, 0.22, 0.44].forEach((at) => {
    tone(988, at, 0.12, { type: 'square', gain: 0.035 });
    tone(740, at + 0.1, 0.1, { type: 'square', gain: 0.03 });
  });
  vibrate([80, 60, 80, 60, 80]);
}
