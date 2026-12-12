import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  // Relative asset paths, so the built site works from a GitHub Pages subfolder or any other host.
  base: './',
  plugins: [react()],
  resolve: { dedupe: ['three'] },
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // three.js (for the live molecules) is most of the bundle; it loads in its own chunk when a box has a structure.
  build: { chunkSizeWarningLimit: 900 },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    testTimeout: 30_000,
  },
})
