import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  // People are told to email this address to delete their account, so never ship without a real one
  if (command === 'build' && !loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPPORT_EMAIL) {
    throw new Error('Set VITE_SUPPORT_EMAIL (for local builds, in .env.production.local)')
  }

  return {
  plugins: [react()],
  server: {
    // The offensive word filter is shared with the server
    fs: { allow: ['.', '../api/_lib'] },
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/firebase')) return 'vendor-firebase';
          if (id.includes('node_modules/leaflet') || id.includes('node_modules/react-leaflet')) return 'vendor-maps';
          if (id.includes('node_modules/recharts') || id.includes('node_modules/d3-')) return 'vendor-charts';
          if (id.includes('node_modules/html5-qrcode')) return 'vendor-qr';
          if (id.includes('node_modules/react-icons')) return 'vendor-icons';
        },
      },
    },
  },
  }
})
