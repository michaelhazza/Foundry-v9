import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  root: 'client',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './client/src'),
      '@shared': path.resolve(__dirname, './shared'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5000,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
    watch: {
      // Replit-specific: ignore system directories
      ignored: ['**/.replit/**', '**/replit.nix', '**/node_modules/**'],
    },
  },
  build: {
    outDir: '../dist/public',
    emptyOutDir: true,
  },
});
