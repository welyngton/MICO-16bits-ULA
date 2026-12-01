import { defineConfig } from 'vitest/config';

// base relativo: funciona em qualquer subcaminho do GitHub Pages (/<repo>/)
export default defineConfig({
  base: './',
  build: { target: 'es2022', outDir: 'dist' },
  test: { include: ['tests/**/*.test.ts'] },
});
