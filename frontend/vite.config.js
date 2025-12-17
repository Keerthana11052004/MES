import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load environment variables
  const env = loadEnv(mode, process.cwd(), '')
  const frontendPort = env.VITE_FRONTEND_PORT || '3000'
  const backendPort = env.VITE_BACKEND_PORT || '5000'
  const appPrefix = env.VITE_APP_PREFIX || ''
  
  return {
    plugins: [react()],
    server: {
      port: parseInt(frontendPort),
      host: true,
      proxy: {
        '/api': {
          target: `http://localhost:${backendPort}`,
          changeOrigin: true,
          secure: false,
        }
      },
      ...(appPrefix && {
        middlewareMode: false,
        base: appPrefix
      })
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      rollupOptions: {
        output: {
          manualChunks: undefined
        }
      }
    }
  }
})