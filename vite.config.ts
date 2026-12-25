import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

interface RawVersionConfig {
  version?: string;
  releaseDate?: string;
  title?: string;
  highlights?: string[];
}

function createBuildVersionMeta() {
  const now = new Date();
  // Format fallback date in Taiwan time (Asia/Taipei, UTC+8): e.g. 2026.12.16
  const taipeiMs = now.getTime() + 8 * 60 * 60 * 1000;
  const taipei = new Date(taipeiMs);
  const y = taipei.getUTCFullYear();
  const m = String(taipei.getUTCMonth() + 1).padStart(2, '0');
  const d = String(taipei.getUTCDate()).padStart(2, '0');
  const fallbackVersion = `${y}.${m}.${d}`;
  const fallbackReleaseDate = `${y}/${m}/${d}`;

  let raw: RawVersionConfig = {};
  const publicVersionPath = path.resolve(__dirname, 'public/version.json');
  if (fs.existsSync(publicVersionPath)) {
    try {
      raw = JSON.parse(fs.readFileSync(publicVersionPath, 'utf-8')) as RawVersionConfig;
    } catch {
      raw = {};
    }
  }

  const rawVersion =
    typeof raw.version === 'string' && raw.version.trim()
      ? raw.version.trim()
      : fallbackVersion;
  const version = `v${rawVersion.replace(/^v+/i, '')}`;
  const releaseDate =
    typeof raw.releaseDate === 'string' && raw.releaseDate.trim()
      ? raw.releaseDate.trim()
      : fallbackReleaseDate;
  const title =
    typeof raw.title === 'string' && raw.title.trim()
      ? raw.title.trim()
      : '寶寶成長日誌新版上線';
  const highlights = Array.isArray(raw.highlights)
    ? raw.highlights.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];

  const buildTime = now.toISOString();
  const buildId = `${version}-${now.getTime()}`;

  return { version, releaseDate, title, highlights, buildId, buildTime };
}

export default defineConfig(() => {
  const versionMeta = createBuildVersionMeta();
  const versionJsonPayload = `${JSON.stringify(versionMeta, null, 2)}\n`;

  return {
    define: {
      __APP_VERSION__: JSON.stringify(versionMeta.version),
      __APP_BUILD_TIME__: JSON.stringify(versionMeta.buildTime),
      __APP_BUILD_ID__: JSON.stringify(versionMeta.buildId),
      __APP_RELEASE__: JSON.stringify(versionMeta),
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'emit-app-version',
        configureServer(server): void {
          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url || '').split('?')[0];
            if (urlPath === '/version.json') {
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
              res.setHeader('Pragma', 'no-cache');
              res.setHeader('Expires', '0');
              res.end(versionJsonPayload);
              return;
            }
            next();
          });
        },
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          if (fs.existsSync(distDir)) {
            fs.writeFileSync(path.join(distDir, 'version.json'), versionJsonPayload, 'utf-8');
          }
        },
      },
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
        manifest: {
          id: '/',
          name: '寶寶成長日誌 · Nordic Baby Log',
          short_name: '寶寶日誌',
          description: '北歐森林鼠尾草風格的繁體中文寶寶成長日誌，支援深夜護眼、作息分析與 Google 試算表多人同步。',
          theme_color: '#6B9080',
          background_color: '#FAF8F5',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cacheId: `nordic-baby-log-${versionMeta.version}`,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/version.json'],
          navigateFallbackDenylist: [/^\/api\//, /^\/version\.json/],
          runtimeCaching: [
            {
              urlPattern: /\/version\.json(\?.*)?$/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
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
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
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
