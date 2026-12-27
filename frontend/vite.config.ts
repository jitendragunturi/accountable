import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const host = '127.0.0.1'
const apiPort = process.env.ACCOUNTABLE_API_PORT ?? '8000'
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173)

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // A cache for each port, so the tests can run while the app is open
  cacheDir: `node_modules/.vite/${webPort}`,
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    host,
    port: webPort,
    strictPort: true,
    proxy: { '/api': { target: `http://${host}:${apiPort}`, changeOrigin: true } },
  },
  test: {
    environment: 'jsdom',
    // A stray `.only` would skip every other test and still pass
    allowOnly: false,
    setupFiles: ['./src/test-setup.ts'],
    coverage: {
      // Every source file counts, whether or not a test loads it
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test-setup.ts', 'src/testing.tsx'],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
})
