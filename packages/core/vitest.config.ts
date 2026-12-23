import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    // CI runneri sekin: birinchi testda lazy sahifa sovuq transform qilinadi (5 s yetmaydi).
    testTimeout: 20_000,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
