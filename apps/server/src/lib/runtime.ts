/**
 * cPanel (Phusion Passenger) muhitida ishga tushirish yordamchilari — docs/DEPLOY.md.
 * Sof funksiyalar: testlanadi (runtime.test.ts).
 */
import { existsSync, readFileSync } from 'node:fs';

/**
 * `.env` fayl matnini o'qiydi (KEY=VALUE, `#` izoh, '…' / "…" qo'shtirnoq, `export ` prefiksi).
 * Native modul / qo'shimcha kutubxonasiz — Node 20 ning barcha versiyalarida ishlaydi.
 */
export function parseEnvFile(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    const key = match[1] ?? '';
    let value = match[2] ?? '';
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.length >= 2 && value.endsWith(quote)) {
      value = value.slice(1, -1);
      if (quote === '"') value = value.replace(/\\n/g, '\n');
    } else {
      // Qo'shtirnoqsiz qiymatda ` #` dan keyingisi izoh.
      value = value.replace(/\s+#.*$/, '').trim();
    }
    result[key] = value;
  }
  return result;
}

/**
 * `.env` faylni `target` ga yuklaydi. Mavjud o'zgaruvchilar ustidan yozilmaydi
 * (cPanel "Environment variables" yoki CI'dagi qiymatlar ustun).
 * Qaytaradi: yuklangan kalitlar soni (fayl bo'lmasa — null).
 */
export function loadEnvFileInto(path: string, target: NodeJS.ProcessEnv): number | null {
  if (!existsSync(path)) return null;
  const values = parseEnvFile(readFileSync(path, 'utf8'));
  let count = 0;
  for (const [key, value] of Object.entries(values)) {
    if (target[key] === undefined) {
      target[key] = value;
      count++;
    }
  }
  return count;
}

export type ListenTarget = { port: number; host: string } | { path: string };

/**
 * PORT — raqam (oddiy server) yoki Passenger bergan unix socket / named pipe yo'li.
 * Passenger odatda `listen()` ni o'zi ushlaydi; bu — ikkala holatda ham to'g'ri ishlash uchun.
 */
export function listenTarget(port: string, host: string): ListenTarget {
  const trimmed = port.trim();
  if (/^\d+$/.test(trimmed)) return { port: Number(trimmed), host };
  return { path: trimmed };
}

/**
 * Passenger `Application URL = diler.barff.uz/api` bo'lganda ba'zi versiyalar `/api` prefiksini
 * olib tashlab uzatadi (`/v1/health`). Shunday so'rovlarni `/api/...` ga qaytaramiz.
 * Faqat API'ning ma'lum bo'limlari (`/v1`, `/docs`) — boshqa yo'llarga tegilmaydi.
 */
export function normalizeApiUrl(url: string): string {
  return /^\/(?:v1|docs)(?:[/?#]|$)/.test(url) ? `/api${url}` : url;
}

interface IpSource {
  ip: string | undefined;
  headers: Record<string, string | string[] | undefined>;
  socket: { remoteAddress?: string | undefined } | undefined;
}

const LOCAL_PEER = /^(?:127\.|::1$|::ffff:127\.|unix:)/;

function lastForwarded(value: string | string[] | undefined): string | null {
  const joined = Array.isArray(value) ? value.join(',') : value;
  if (!joined) return null;
  const parts = joined
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.at(-1) ?? null;
}

/**
 * Mijoz IP manzili (login cheklovi, rate limit, audit).
 *
 * B66 xavfsizlik: X-Forwarded-For ning BOSHIDAGI qiymatni mijozning o'zi yozishi mumkin (soxta).
 * Bizning proksi (Apache/Passenger) haqiqiy manzilni ro'yxat OXIRIGA qo'shadi — shuning uchun
 * faqat oxirgi qiymatga ishonamiz, va faqat so'rov mahalliy proksidan (unix socket/loopback)
 * kelganda. To'g'ridan-to'g'ri ulanishda — socket manzili.
 */
export function clientIp(req: IpSource): string {
  const peer = req.socket?.remoteAddress;
  if (!peer || LOCAL_PEER.test(peer)) {
    const last = lastForwarded(req.headers['x-forwarded-for']);
    if (last) return last.slice(0, 64);
    const real = req.headers['x-real-ip'];
    if (typeof real === 'string' && real.trim()) return real.trim().slice(0, 64);
  }
  return peer ?? req.ip ?? 'unknown';
}
