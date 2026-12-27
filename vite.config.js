import { defineConfig } from 'vite';

// The publishable static site lives in docs/ and is served as-is by GitHub Pages.
// Vite is used only for the local development server and optional build sanity check.
export default defineConfig({
  root: 'docs',
  base: './',
  publicDir: false,
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
  },
});
