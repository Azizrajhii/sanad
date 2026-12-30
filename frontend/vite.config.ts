import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  envDir: '..',
  build: { manifest: true, chunkSizeWarningLimit: 600 },
  // pre-bundle the lazily imported viewer deps, otherwise Vite dev reloads the page on first open
  optimizeDeps: { include: ['react-pdf'] },
  server: { proxy: { '/api': 'http://127.0.0.1:8077' } },
})
