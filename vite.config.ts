import { defineConfig } from 'vitest/config';

// GitHub Pages serves the site from /moonhaven/
export default defineConfig({
  base: '/moonhaven/',
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '1.0.0'),
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      // The game, plus the Astro Colony look test at /moonhaven/preview.html
      input: { main: 'index.html', preview: 'preview.html' },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
