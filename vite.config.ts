import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  root,
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
    // Deux pages : le jeu et l'éditeur de niveaux.
    rollupOptions: { input: { main: `${root}/index.html`, editor: `${root}/editor.html` } },
  },
  test: { globals: true, environment: 'node', include: ['src/**/*.test.ts'] },
});
