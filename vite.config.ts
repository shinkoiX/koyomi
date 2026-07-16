import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

import {clientPerformanceBudgets} from './src/app/performance/clientPerformanceBudget';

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
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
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
