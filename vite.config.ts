import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { pageFiles } from './vite-pages'

export default defineConfig({
  plugins: [react(), tailwindcss(), pageFiles()],
  server: {
    // Proxy to `npx wrangler pages dev dist --port 8788` when testing lead submit locally
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8788',
        changeOrigin: true,
      },
    },
  },
})
