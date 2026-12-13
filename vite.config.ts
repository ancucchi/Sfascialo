import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets and screenshots into dist/ and serves /screenshots in dev
      // so relative URLs like "./screenshots/..." work in both README.md and help.html.
      {
        name: 'copy-unbundled-src-assets',
        configureServer(server) {
          const screenshotsDir = path.resolve(import.meta.dirname, 'screenshots');
          server.middlewares.use('/screenshots', (req, res, next) => {
            const reqPath = (req.url ?? '').split('?')[0].replace(/^\/+/, '');
            if (!reqPath || reqPath.includes('..')) return next();
            const fullPath = path.join(screenshotsDir, reqPath);
            if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) return next();
            const ext = path.extname(fullPath).toLowerCase();
            res.setHeader(
              'Content-Type',
              ext === '.png' ? 'image/png' : ext === '.svg' ? 'image/svg+xml' : 'application/octet-stream',
            );
            fs.createReadStream(fullPath).pipe(res);
          });
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const srcScreenshots = path.resolve(import.meta.dirname, 'screenshots');
          const distScreenshots = path.resolve(distDir, 'screenshots');
          if (fs.existsSync(distDir) && fs.existsSync(srcScreenshots)) {
            fs.cpSync(srcScreenshots, distScreenshots, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      chunkSizeWarningLimit: 900,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'three-vendor',
                test: /[\\/]node_modules[\\/]three[\\/]/,
              },
              {
                name: 'react-vendor',
                test: /[\\/]node_modules[\\/](react|react-dom|lucide-react|motion)[\\/]/,
              },
            ],
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
