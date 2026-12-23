import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';

/**
 * B104: "qora quti" — server jarayoni nega qayta yonayotganini bilish uchun.
 * Har 5 s da holat (xotira, vaqt) faylga yoziladi; yangi jarayon oldingisining oxirgi holatini
 * o'qiydi va /health da ko'rsatadi. `exit` yo'q bo'lsa — jarayon tashqaridan majburan o'ldirilgan
 * (hosting xotira/CPU chegarasi, SIGKILL).
 */
const beatSchema = z.object({
  pid: z.number(),
  startedAt: z.string(),
  lastBeat: z.string(),
  rssMb: z.number(),
  heapMb: z.number(),
  exit: z.string().optional(),
});
type Beat = z.infer<typeof beatSchema>;

export interface PreviousRun {
  /** Oldingi jarayon qancha yashadi (s). */
  lived: number;
  rssMb: number;
  /** `SIGTERM`, `exit 0`, `exit 1` ... yoki `killed` (o'zi xabar bermay o'ldi). */
  end: string;
  /** Oldingisi qachon to'xtagan (oxirgi yurak urishi). */
  at: string;
}

let previous: PreviousRun | null = null;
let current: Beat | null = null;
let file = '';

const mb = (n: number) => Math.round(n / 1_048_576);

function write(): void {
  if (!current || !file) return;
  try {
    writeFileSync(file, JSON.stringify(current), { mode: 0o600 });
  } catch {
    // disk to'la — diagnostika ishni to'xtatmasin
  }
}

export function startLifecycle(path = join(homedir(), '.smy-server-heartbeat.json')): void {
  file = path;
  try {
    const p = beatSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
    previous = {
      lived: Math.round((Date.parse(p.lastBeat) - Date.parse(p.startedAt)) / 1000),
      rssMb: p.rssMb,
      end: p.exit ?? 'killed',
      at: p.lastBeat,
    };
  } catch {
    previous = null;
  }
  const now = new Date().toISOString();
  current = { pid: process.pid, startedAt: now, lastBeat: now, rssMb: 0, heapMb: 0 };
  const beat = () => {
    if (!current) return;
    const m = process.memoryUsage();
    current.lastBeat = new Date().toISOString();
    current.rssMb = mb(m.rss);
    current.heapMb = mb(m.heapUsed);
    write();
  };
  beat();
  setInterval(beat, 5_000).unref();
  // Kim yopdi? process.exit chaqiruvchisi (stack) va signal/tabiiy tugash yoziladi.
  const realExit = process.exit.bind(process);
  process.exit = (code?: number | string | null) => {
    if (current && !current.exit) {
      const where = (new Error().stack ?? '')
        .split('\n')
        .slice(2, 6)
        .map((l) => l.trim().replace(/^at /, ''))
        .join(' | ');
      current.exit = `process.exit(${String(code ?? 0)}) ${where}`.slice(0, 600);
    }
    return realExit(code);
  };
  process.once('beforeExit', () => {
    if (current && !current.exit) current.exit = 'beforeExit (ish qolmadi)';
  });
  for (const sig of ['SIGHUP', 'SIGUSR2', 'SIGQUIT'] as const) {
    process.once(sig, () => {
      markSignal(sig);
      realExit(0);
    });
  }
  process.once('exit', (code) => {
    if (!current) return;
    current.exit ??= `exit ${String(code)}`;
    current.lastBeat = new Date().toISOString();
    write();
  });
}

/** Signal kelganda (SIGTERM/SIGINT) — sabab yoziladi. */
export function markSignal(signal: string): void {
  if (!current) return;
  current.exit = signal;
  current.lastBeat = new Date().toISOString();
  write();
}

export function lifecycleInfo(): { rssMb: number; previous: PreviousRun | null } {
  return { rssMb: mb(process.memoryUsage().rss), previous };
}
