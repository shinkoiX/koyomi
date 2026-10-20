import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

import {clientPerformanceBudgets} from './src/app/performance/clientPerformanceBudget';
import {koyomiPwaManifest} from './src/app/pwa/appManifest';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  const allowedHosts = env.VITE_ALLOWED_HOSTS
    ? env.VITE_ALLOWED_HOSTS.split(',').map((host) => host.trim()).filter(Boolean)
    : undefined;
  const serverHost = env.SERVER_HOST ?? '127.0.0.1';
  const serverPort = env.SERVER_PORT ?? '4000';
  const apiProxyTarget = env.VITE_API_PROXY_TARGET ?? `http://${serverHost}:${serverPort}`;

  return {
    build: {
      chunkSizeWarningLimit: clientPerformanceBudgets.javascript.rawBytes / 1000,
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        includeManifestIcons: false,
        manifest: koyomiPwaManifest,
        pwaAssets: {disabled: true},
        registerType: 'autoUpdate',
        strategies: 'generateSW',
        workbox: {
          cleanupOutdatedCaches: true,
          globIgnores: [
            '**/TemporaryEpubRoute-*.js',
            '**/TemporaryEpubReaderRoute-*.js',
            '**/browserEpubSessionStore-*.js',
          ],
          globPatterns: ['**/*.{css,html,js,png}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api(?:\/|$)/],
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@shared': path.resolve(__dirname, 'shared'),
      },
    },
    server: {
      allowedHosts,
      proxy: {
        '/api': {
          target: apiProxyTarget,
        },
      },
    },
    preview: {
      allowedHosts,
      proxy: {
        '/api': {
          target: apiProxyTarget,
        },
      },
    },
  };
});
