import { defineConfig } from 'vitest/config';
export default defineConfig({
  base: './',
  build: { outDir: 'dist', target: 'chrome120', assetsInlineLimit: 0, modulePreload: { polyfill: false }, rollupOptions: { input: ['index.html', 'giris.html'] } },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
