import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  // Göreli yol: hangi klasöre konursa oradan çalışır (GitHub Pages, F:\outputs, yerel sunucu)
  base: './',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  define: { __TEK__: JSON.stringify(mode === 'tek'), __SURUM__: JSON.stringify(process.env.npm_package_version ?? '0') },
  build: { target: 'es2022', outDir: mode === 'tek' ? 'dist-tek' : 'dist', emptyOutDir: true, assetsInlineLimit: mode === 'tek' ? 1e8 : 4096, cssCodeSplit: false, chunkSizeWarningLimit: 900, rollupOptions: mode === 'tek' ? { output: { inlineDynamicImports: true } } : {} },
}));
