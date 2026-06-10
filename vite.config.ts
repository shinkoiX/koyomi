import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  const allowedHosts = env.VITE_ALLOWED_HOSTS
    ? env.VITE_ALLOWED_HOSTS.split(',').map((host) => host.trim()).filter(Boolean)
    : undefined;
  const serverPort = env.SERVER_PORT ?? '4000';

  return {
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
          target: `http://127.0.0.1:${serverPort}`,
        },
      },
    },
    preview: {
      allowedHosts,
      proxy: {
        '/api': {
          target: `http://127.0.0.1:${serverPort}`,
        },
      },
    },
  };
});
