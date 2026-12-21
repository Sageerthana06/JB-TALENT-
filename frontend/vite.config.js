import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// public/ remains the standalone website. React portal routes are served below /portal.
function portalRoutes() {
  function addRoutes(server) {
    server.middlewares.use((req, _res, next) => {
      const route = req.url.split('?')[0];
      if (route === '/') {
        req.url = '/index.html';
      } else if (route.startsWith('/portal/') && path.extname(route)) {
        // Production HTML refers to assets below /portal, mirrored by Express.
        req.url = req.url.slice('/portal'.length);
      } else if (route === '/portal' || route.startsWith('/portal/')) {
        req.url = '/portal.html';
      }
      next();
    });
  }
  return {
    name: 'jb-portal-routes',
    configureServer: addRoutes,
    configurePreviewServer: addRoutes,
  };
}

export default defineConfig(({ command }) => ({
  // Dev and preview serve both the public site at / and the React portal.
  base: command === 'build' ? '/portal/' : '/',
  plugins: [portalRoutes(), react()],
  build: { rollupOptions: { input: path.join(__dirname, 'portal.html') } },
  css: {
    postcss: path.resolve(__dirname, 'postcss.config.js'),
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: false,
      },
    },
  },
}));
