import type {ManifestOptions} from 'vite-plugin-pwa';

import {brandAssets} from './brandAssets';

export const koyomiPwaManifest = {
  background_color: '#ffffff',
  description: 'A personal library and reader.',
  display: 'standalone',
  icons: [
    {
      purpose: 'any',
      sizes: '1024x1024',
      src: brandAssets.pwaIcon1024,
      type: 'image/png',
    },
    {
      purpose: 'maskable',
      sizes: '1024x1024',
      src: brandAssets.pwaMaskableIcon1024,
      type: 'image/png',
    },
    {
      purpose: 'any',
      sizes: '512x512',
      src: brandAssets.pwaIcon512,
      type: 'image/png',
    },
    {
      purpose: 'maskable',
      sizes: '512x512',
      src: brandAssets.pwaMaskableIcon512,
      type: 'image/png',
    },
    {
      purpose: 'any',
      sizes: '192x192',
      src: brandAssets.pwaIcon192,
      type: 'image/png',
    },
    {
      purpose: 'maskable',
      sizes: '192x192',
      src: brandAssets.pwaMaskableIcon192,
      type: 'image/png',
    },
  ],
  id: '/',
  lang: 'en',
  name: 'Koyomi',
  scope: '/',
  short_name: 'Koyomi',
  start_url: '/',
  theme_color: '#ffffff',
} satisfies Partial<ManifestOptions>;
