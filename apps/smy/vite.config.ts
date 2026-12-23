/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { pushServiceWorker } from '../../packages/core/vite/push-sw.ts';
import { barffPwaOptions, bootShell, iosSplashLinks } from '../../packages/core/vite/pwa.ts';
import { zodSlim } from '../../packages/core/vite/zod-slim.ts';

// SMY o'z domenida (masalan smy.itcode.uz) ildizda ishlaydi.
const BASE = '/';

// Sozlamalar sahifasidagi versiya: CI'da commit sha.
// BUILD_SHA — deploy.yml (workflow_run'da GITHUB_SHA boshqa commitni ko'rsatishi mumkin).
const BUILD_SHA = process.env.BUILD_SHA ?? process.env.GITHUB_SHA;
const APP_VERSION = BUILD_SHA ? `0.0.0+${BUILD_SHA.slice(0, 7)}` : 'dev';

export default defineConfig({
  base: BASE,
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
  plugins: [
    zodSlim(),
    react(),
    tailwindcss(),
    pushServiceWorker(),
    VitePWA(
      barffPwaOptions({
        base: BASE,
        id: 'smy',
        name: 'SMY Control',
        orientation: 'portrait',
      }),
    ),
    iosSplashLinks({ base: BASE, id: 'smy' }),
    bootShell({ base: BASE, id: 'smy', name: 'SMY Control' }),
  ],
  server: {
    port: 5177,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  test: {
    environment: 'jsdom',
    // CI runneri sekin: birinchi testda lazy sahifa sovuq transform qilinadi (5 s yetmaydi).
    testTimeout: 20_000,
    setupFiles: ['@smy/core/test/setup'],
  },
});
