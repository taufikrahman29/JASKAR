import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { spawn } from 'node:child_process'
import http from 'node:http'

function autoStartBackendPlugin() {
  return {
    name: 'jaskar-auto-backend',
    configureServer() {
      const req = http.get('http://127.0.0.1:3001/api/health', (res) => {
        res.resume();
      });
      req.on('error', () => {
        const child = spawn(process.execPath, ['server/index.js'], {
          stdio: 'inherit',
          windowsHide: true,
        });
        process.on('exit', () => {
          try { child.kill(); } catch {}
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), autoStartBackendPlugin()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})
