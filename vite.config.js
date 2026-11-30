import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  define: { __BUILD__: JSON.stringify(new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'short', timeStyle: 'short' })) },
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'avatar.jpg'],
      manifest: {
        name: "LifeQuest · Ronnakrit's Journey",
        short_name: 'LifeQuest',
        description: 'การผจญภัยของรณกฤต: เงิน นิสัย การลงทุน และเมืองพิกเซลที่โตไปพร้อมชีวิต',
        theme_color: '#ffffff',
        background_color: '#f5f7fa',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        lang: 'th',
        share_target: {
          action: './share-target',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: { files: [{ name: 'slips', accept: ['image/*'] }] },
        },
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // precache only the app shell so a new version installs fast and reliably on phones;
        // sprites and the icon atlas are cached at runtime the first time they are shown
        globPatterns: ['**/*.{js,css,html,woff2}', '*.{png,jpg,svg}'],
        globIgnores: ['icons-px.png', 'push/**'],
        navigateFallback: 'index.html',
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024, // the main bundle passed 2 MB with the course and lore text
        importScripts: ['share-target.js'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/(sprites\/.*|icons-px)\.png$/.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'art', expiration: { maxEntries: 2000 } },
          },
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 20, maxAgeSeconds: 31536000 } },
          },
        ],
      },
    }),
  ],
})
