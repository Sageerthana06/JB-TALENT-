import path from 'node:path';
import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// public/ is also a standalone website. Keep the existing React portal for
// live recruitment, direct application links and authenticated administration.
function portalRoutes(mode) {
  const showPortal = mode === 'portal' || loadEnv(mode, __dirname).VITE_USE_SAMPLE_DATA === 'false';
  function addRoutes(server) {
    server.middlewares.use((req, _res, next) => {
      const route = req.url.split('?')[0];
      if (route === '/' || route === '/index.html') {
        req.url = showPortal ? '/portal.html' : '/index.html';
      } else if (/^\/(admin|apply|jobs)(\/|$)/.test(route) && route !== '/admin/login.html') {
        req.url = '/portal.html';
      }
      next();
    });
  }
  return {
    name: 'jb-portal-routes',
    configureServer: addRoutes,
    configurePreviewServer: addRoutes,
    writeBundle({ dir }) {
      if (showPortal) copyFileSync(path.join(dir, 'portal.html'), path.join(dir, 'index.html'));
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [portalRoutes(mode), react()],
  build: { rollupOptions: { input: path.join(__dirname, 'portal.html') } },
  css: {
    postcss: path.resolve(__dirname, 'postcss.config.js'),
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
}));
