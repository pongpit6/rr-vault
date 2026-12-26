/** The Pixel Grove strips and icons (public/sprites/gv, CC0) and what the games do with them: every file exists in the size the code expects, every name used in the code
 *  exists, every monster has its way to die, and the show never touches a rule. node tests/check-gv.mjs */
import fs from 'node:fs'
import { createServer } from 'vite'
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' }), { GV } = await vite.ssrLoadModule('/src/lib/gvSheets.js'), { MAPS } = await vite.ssrLoadModule('/src/lib/farmData.js')
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m) } }
const D = 'public/sprites/gv/', size = (f) => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)] }
for (const [k, s] of Object.entries(GV)) { const f = `public/sprites/${k}.png`; ok(fs.existsSync(f), `${k}: no file`); if (fs.existsSync(f)) { const [w, h] = size(f); ok(w === s.w * s.n && h === s.h, `${k}: ${w}×${h}, expected ${s.w * s.n}×${s.h}`) } }
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.jsx?$/.test(e.name) ? [`${d}/${e.name}`] : [])), src = Object.fromEntries(walk('src').map((f) => [f, fs.readFileSync(f, 'utf8')])), used = new Set()
for (const [f, t] of Object.entries(src)) {
  if (f.endsWith('gvSheets.js')) continue
  for (const m of t.matchAll(/(?:fx|F)\.gv\(([^)]*?), /g)) for (const q of m[1].matchAll(/'([a-z]+)'/g)) { used.add(q[1]); ok(GV[`gv/${q[1]}`], `${f}: strip ${q[1]}`) }
  for (const m of t.matchAll(/(?:aura\(g|strip\('[^']+'), '([a-z]+)'/g)) { used.add(m[1]); ok(GV[`gv/${m[1]}`], `${f}: strip ${m[1]}`) }
  for (const m of t.matchAll(/'gv\/([\w]+)'/g)) { used.add(m[1]); ok(fs.existsSync(`${D}${m[1]}.png`), `${f}: picture gv/${m[1]}`) }
}
for (const m of src['src/components/play/viewDelve.js'].matchAll(/: \['([a-z]+)', (?:x|tx), /g)) { used.add(m[1]); ok(GV[`gv/${m[1]}`], `delve skill: ${m[1]}`) }
// nothing lies there unused: the page loads every strip when a game opens
for (const f of fs.readdirSync(D).filter((x) => x.endsWith('.png'))) ok(used.has(f.slice(0, -4)), `gv/${f} is not used`)
// deaths: every monster has one, and the four ways are all really there
const T = src['src/components/arcade/paint.js'], body = T.match(/export const deathOf = (.*)$/m)[1], deathOf = new Function(`return ${body}`)(), ways = {}
for (const m of MAPS.flatMap((x) => x.mons)) { const w = deathOf(m.id); ways[w] = (ways[w] || 0) + 1 }
for (const w of ['melt', 'crumble', 'soul', 'fling']) { ok(ways[w] >= 8, `only ${ways[w] || 0} monsters ${w}`); ok(w === 'fling' || T.includes(`p.st === '${w}'`), `${w} is drawn`) }
// a show only: the rules in lib/play and lib/arcade know nothing of it, and the show writes nothing into the game
for (const f of Object.keys(src).filter((x) => /src\/lib\/(play|arcade)\//.test(x))) ok(!/juice|gvSheets|components\//.test(src[f].replace(/\/\*[\s\S]*?\*\//g, '').match(/^import .*$/gm)?.join('\n') || ''), `${f} must not import the show`)
const J = src['src/components/play/juice.js']; ok(!/\bs\.(hp|gate|score|coin|loot|life)\s*[-+*]?=/.test(J), 'juice.js writes no game state'); ok(/V\.calm/.test(J), 'calm mode is respected')
for (const g of ['Ride', 'Delve', 'Fort', 'Keep', 'Brawl', 'Blade', 'Fling', 'Pot']) ok(/bossIn\(V/.test(src[`src/components/play/view${g}.js`]), `${g}: its boss has an entrance`)
console.log(`${n - bad}/${n}`, JSON.stringify(ways)); await vite.close(); process.exit(bad ? 1 : 0)
