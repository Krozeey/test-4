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
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'serve-itch-zip',
        apply: 'serve',
        configureServer(server) {
          const serveZip = (filename: string) => (_req: unknown, res: any, next: () => void) => {
            const zipPath = path.resolve(__dirname, 'itch-build.zip');
            if (!fs.existsSync(zipPath)) {
              next();
              return;
            }
            const stat = fs.statSync(zipPath);
            res.setHeader('Content-Type', 'application/zip');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            res.setHeader('Content-Length', String(stat.size));
            fs.createReadStream(zipPath).pipe(res);
          };
          server.middlewares.use('/itch-build.zip', serveZip('itch-build.zip'));
          server.middlewares.use('/realm-of-pixelmancers-itch.zip', serveZip('realm-of-pixelmancers-itch.zip'));
        },
        transformIndexHtml() {
          return [
            {
              tag: 'div',
              attrs: {
                id: 'ais-itch-dl-bar',
                style:
                  'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:99999;display:flex;align-items:center;gap:6px;background:rgba(15,23,42,0.95);border:1px solid #f59e0b;padding:5px 10px;font-family:system-ui,sans-serif;font-size:12px;color:#fef3c7;box-shadow:0 8px 24px rgba(0,0,0,0.6);',
              },
              children: [
                {
                  tag: 'button',
                  attrs: {
                    id: 'ais-itch-dl-btn',
                    type: 'button',
                    style:
                      'background:#f59e0b;color:#090b10;border:none;padding:4px 10px;font-weight:700;cursor:pointer;font-size:12px;',
                  },
                  children: 'Download itch-build.zip',
                },
                {
                  tag: 'button',
                  attrs: {
                    id: 'ais-itch-dl-close',
                    type: 'button',
                    title: 'Hide',
                    style:
                      'background:transparent;color:#94a3b8;border:none;cursor:pointer;font-size:13px;padding:2px 4px;',
                  },
                  children: '✕',
                },
              ],
              injectTo: 'body',
            },
            {
              tag: 'script',
              children: `
                (function () {
                  var btn = document.getElementById('ais-itch-dl-btn');
                  var bar = document.getElementById('ais-itch-dl-bar');
                  var closeBtn = document.getElementById('ais-itch-dl-close');
                  if (closeBtn && bar) {
                    closeBtn.addEventListener('click', function () { bar.style.display = 'none'; });
                  }
                  if (btn) {
                    btn.addEventListener('click', function () {
                      btn.disabled = true;
                      btn.textContent = 'Preparing zip...';
                      fetch('./itch-build.zip', { credentials: 'same-origin' })
                        .then(function (r) {
                          if (!r.ok) throw new Error('HTTP ' + r.status);
                          return r.blob();
                        })
                        .then(function (blob) {
                          var url = URL.createObjectURL(blob);
                          var a = document.createElement('a');
                          a.href = url;
                          a.download = 'itch-build.zip';
                          document.body.appendChild(a);
                          a.click();
                          a.remove();
                          setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
                          btn.textContent = 'Downloaded!';
                          setTimeout(function () { btn.disabled = false; btn.textContent = 'Download itch-build.zip'; }, 2000);
                        })
                        .catch(function (err) {
                          btn.disabled = false;
                          btn.textContent = 'Retry Download';
                          console.error('itch-build.zip download failed:', err);
                        });
                    });
                  }
                })();
              `,
              injectTo: 'body',
            },
          ];
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
