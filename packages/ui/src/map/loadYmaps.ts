import type * as Ymaps3 from '@yandex/ymaps3-types';

/**
 * Yandex Maps JS API v3 — faqat xarita kerak bo'lgan ekranda, bir marta yuklanadi (docs/13 §7).
 * Kalit (`VITE_YANDEX_MAPS_KEY`) domen bo'yicha cheklanadi; geokoder kaliti esa faqat serverda.
 * Yorliqlar tili: v3 rasmiy ro'yxatida `uz_UZ` yo'q — `ru_RU` (SAVOLLAR #54).
 */
export type Ymaps = typeof Ymaps3;

export type MapUnavailableReason = 'no-key' | 'load-failed' | 'timeout';

export class MapUnavailableError extends Error {
  constructor(readonly reason: MapUnavailableReason) {
    super(`Xarita yuklanmadi: ${reason}`);
    this.name = 'MapUnavailableError';
  }
}

export interface LoadYmapsOptions {
  apiKey: string | undefined;
  lang?: 'ru_RU' | 'en_US' | 'uz_UZ';
  timeoutMs?: number;
}

const SCRIPT_ID = 'barff-ymaps3';
let pending: Promise<Ymaps> | null = null;

function globalYmaps(): Ymaps | undefined {
  return (window as unknown as { ymaps3?: Ymaps }).ymaps3;
}

export function loadYmaps({
  apiKey,
  lang = 'ru_RU',
  timeoutMs = 15_000,
}: LoadYmapsOptions): Promise<Ymaps> {
  if (!apiKey) return Promise.reject(new MapUnavailableError('no-key'));
  if (pending) return pending;
  const p = new Promise<Ymaps>((resolve, reject) => {
    const ready = () => {
      const y = globalYmaps();
      if (!y) {
        reject(new MapUnavailableError('load-failed'));
        return;
      }
      y.ready.then(
        () => {
          resolve(y);
        },
        () => {
          reject(new MapUnavailableError('load-failed'));
        },
      );
    };
    if (globalYmaps()) {
      ready();
      return;
    }
    const timer = window.setTimeout(() => {
      reject(new MapUnavailableError('timeout'));
    }, timeoutMs);
    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = `https://api-maps.yandex.ru/v3/?apikey=${encodeURIComponent(apiKey)}&lang=${lang}`;
    script.async = true;
    script.onload = () => {
      window.clearTimeout(timer);
      ready();
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      script.remove();
      reject(new MapUnavailableError('load-failed'));
    };
    document.head.appendChild(script);
  });
  // Xato bo'lsa — keyingi urinishda qayta yuklanadi ("Qayta urinish").
  pending = p.catch((e: unknown) => {
    pending = null;
    throw e;
  });
  return pending;
}

/** Testlar uchun. */
export function resetYmapsLoaderForTests(): void {
  pending = null;
  document.getElementById(SCRIPT_ID)?.remove();
}
