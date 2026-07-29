import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';

const harnessDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryDirectory = path.resolve(harnessDirectory, '../..');

export default defineConfig({
  root: harnessDirectory,
  publicDir: path.resolve(repositoryDirectory, 'design/fixtures'),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(repositoryDirectory, 'src'),
    },
  },
  build: {
    emptyOutDir: true,
    outDir: path.resolve(repositoryDirectory, 'build/visual-contract/web-app'),
  },
});
