import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const LARAVEL_TARGET = process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: LARAVEL_TARGET,
        changeOrigin: true,
      },
      '/storage': {
        target: LARAVEL_TARGET,
        changeOrigin: true,
      },
      '/uploads': {
        target: LARAVEL_TARGET,
        changeOrigin: true,
      },
    },
  },
})
