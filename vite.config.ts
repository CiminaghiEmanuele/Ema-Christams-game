import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwind(),
    VitePWA({
      registerType: 'prompt',
      includeManifestIcons: false,
      manifest: {
        name: "Ema's Christmas Arcade",
        short_name: 'Ema Arcade',
        lang: 'it',
        description: 'Sei sfide nel villaggio di Natale.',
        start_url: '/',
        display: 'standalone',
        background_color: '#071A36',
        theme_color: '#071A36',
        icons: [
          { src: '/assets/icons/arcade-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/assets/icons/arcade-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        clientsClaim: true,
        globPatterns: ['**/*.{html,js,css,svg,png,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
        maximumFileSizeToCacheInBytes: 3_000_000,
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
  optimizeDeps: { include: ['phaser'] },
  server: {
    host: '127.0.0.1',
    proxy: { '/api/arcade': 'http://127.0.0.1:7071' },
  },
})
