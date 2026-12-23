import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8787',
    },
  },
  build: {
    // Lightning CSS turns "(max-width: 767px)" into "(width<=767px)". Browsers older than
    // Chrome 104 / Safari 16.4 ignore that range syntax, which dropped the phone layout.
    // Target slightly older browsers so the built CSS keeps classic min-width/max-width.
    cssTarget: ['chrome100', 'edge100', 'firefox100', 'safari15', 'ios15'],
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
  },
})
