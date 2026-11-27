import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  server: { host: true, port: 5173 },
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 900,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
});
