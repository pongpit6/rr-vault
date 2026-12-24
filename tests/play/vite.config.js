// npx vite build -c tests/play/vite.config.js → a page that stands alone (relative paths, no app data)
import { fileURLToPath } from 'node:url'
const here = fileURLToPath(new URL('.', import.meta.url)), pub = fileURLToPath(new URL('../../public', import.meta.url))
export default {
  root: here, base: './', publicDir: process.env.PLAY_DEV ? pub : false, server: { host: '127.0.0.1', port: 4180, fs: { allow: ['../..'] } },
  build: { outDir: process.env.PLAY_OUT || '/tmp/playout', emptyOutDir: true, minify: false, modulePreload: false, assetsInlineLimit: 0, rollupOptions: { output: { entryFileNames: 'game.js', assetFileNames: '[name][extname]', codeSplitting: false } }, chunkSizeWarningLimit: 3000 },
  plugins: [{ name: 'plain-tags', transformIndexHtml: { order: 'post', handler: (h) => h.replaceAll(' crossorigin src', ' src').replaceAll(' crossorigin href="./', ' href="./') } }, { name: 'try-store', enforce: 'pre', resolveId: (id) => (/(^|\/)store$/.test(id) ? `${here}store.js` : null), transform: (code, id) => (/arcade\/paint\.js$/.test(id) ? code.replace('`./sprites/${name}.png`', 'window.__art(name)') : /components\/px\.jsx$/.test(id) ? code.replaceAll('ATLAS.src = URL', "ATLAS.src = window.__art('icons-px')") : null) }],
}
