import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          'pdf-tools': ['jspdf', 'html2canvas', 'qrcode', 'qrcode.react'],
          realtime: ['socket.io-client'],
          icons: ['lucide-react']
        }
      }
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5050',
        changeOrigin: true
      },
      '/socket.io': {
        target: 'http://127.0.0.1:5050',
        ws: true
      }
    }
  }
});
