import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

/** SW fayl nomi — `workbox.importScripts` ga beriladi. */
export const PUSH_SW_FILE = 'push-sw.js';

/**
 * Har bir ilova build'iga push ishlovchisini (`push-sw.js`) qo'shadi (B16). Workbox SW uni
 * `importScripts` bilan yuklaydi: push → bildirishnoma, bosilsa — buyurtma ochiladi.
 */
export function pushServiceWorker(): Plugin {
  const source = readFileSync(fileURLToPath(new URL('./push-sw.js', import.meta.url)), 'utf8');
  return {
    name: 'barff-push-sw',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: PUSH_SW_FILE, source });
    },
  };
}
