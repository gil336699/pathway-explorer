import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  // Relative asset paths, so the built site works from a GitHub Pages subfolder or any other host.
  base: './',
  plugins: [react()],
  resolve: { dedupe: ['three'] },
  // Molecule Studio's surface worker is a module worker
  worker: { format: 'es' },
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // three.js (for the live molecules) is most of the bundle; it loads in its own chunk when a box has a structure.
  // Vite warns at 500 kB. The one chunk over it is the molecule viewer (three.js and the engine, 551 kB, 149 kB
  // gzipped), loaded only when a detail sheet shows a structure. The limit sits just above it, so anything new
  // that grows past it still warns.
  build: { chunkSizeWarningLimit: 600 },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    testTimeout: 30_000,
  },
})
