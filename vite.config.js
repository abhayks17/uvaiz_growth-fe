import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'https://uvaiz-growth-be.onrender.com',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'https://uvaiz-growth-be.onrender.com',
        changeOrigin: true,
      },
    },
  },
});
