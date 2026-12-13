import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

const sensitiveResourcePlugin = () => ({
  name: 'block-sensitive-resources',
  configureServer(server: { middlewares: { use: (handler: (req: { url?: string }, res: { statusCode: number; end: (body?: string) => void }, next: () => void) => void) => void } }) {
    server.middlewares.use((req, res, next) => {
      const url = (req.url || '').toLowerCase();
      if (/^\/(\.env($|\.)|\.git($|\/)|data($|\/)|[^/]*\.sqlite($|\.)|server\.mjs$)/.test(url)) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      next();
    });
  },
  configurePreviewServer(server: { middlewares: { use: (handler: (req: { url?: string }, res: { statusCode: number; end: (body?: string) => void }, next: () => void) => void) => void } }) {
    server.middlewares.use((req, res, next) => {
      const url = (req.url || '').toLowerCase();
      if (/^\/(\.env($|\.)|\.git($|\/)|data($|\/)|[^/]*\.sqlite($|\.)|server\.mjs$)/.test(url)) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      next();
    });
  },
});

// https://vitejs.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), sensitiveResourcePlugin()],
  server: {
    headers: {
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://bolt.new; connect-src 'self' http://127.0.0.1:4174 ws://127.0.0.1:5173 https://fonts.googleapis.com; frame-ancestors 'self'",
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    },
    proxy: {
      '/api': 'http://127.0.0.1:4174',
    },
  },
  preview: {
    headers: {
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://bolt.new; connect-src 'self' https://fonts.googleapis.com; frame-ancestors 'self'",
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
      'Strict-Transport-Security': 'max-age=31536000',
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
