// every picture name the games and the workshop use must exist in the icon atlas or as a sprite: node tests/play/icons.mjs [more names]
import { createServer } from 'vite'
import fs from 'node:fs'
const S = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' }), X = await S.ssrLoadModule('/src/components/px.jsx'), idx = JSON.parse(fs.readFileSync('src/components/px.jsx', 'utf8').match(/IDX = (\{[^}]*\})/)[1])
const used = new Map(), files = [...['src/lib/play', 'src/components/play', 'src/lib/arcade'].flatMap((d) => fs.readdirSync(d).map((f) => `${d}/${f}`)), 'src/lib/bench.js', 'src/lib/starTree.js', 'src/components/arcade/scenesFly.js', 'src/components/arcade/scenes.js']
for (const f of files) { const t = fs.readFileSync(f, 'utf8'); for (const r of [/\be: '([^']+)'/g, /icon\(g, '([^']+)'/g, /\bB\('[^']+', '([^']+)'/g, /<Emo e="([^"]+)"/g]) for (const m of t.matchAll(r)) used.set(m[1], f) }
for (const x of process.argv.slice(2)) used.set(x, 'asked')
let bad = 0; for (const [e, f] of used) { if (e === '⬇' || e === '⬆') continue; const k = X.emoKey(e) || e; if (!(k in idx) && !fs.existsSync(`public/sprites/${k}.png`)) { bad++; console.log('no picture', e, f) } }
console.log(`${used.size - bad}/${used.size} picture names exist`); await S.close(); process.exit(bad ? 1 : 0)
