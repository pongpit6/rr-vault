// Juice kit: every sfx('name') in the app exists, and the juice helpers stay presentation-only. Run: node tests/check-juice.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const root = new URL('../src/', import.meta.url).pathname
const files = []
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(jsx?|mjs)$/.test(f)) files.push(p) } }
walk(root)
const sfxSrc = readFileSync(join(root, 'lib/sfx.js'), 'utf8')
const defined = new Set([...sfxSrc.matchAll(/^\s{2}(\w+): \(\) =>/gm)].map((m) => m[1]))
ok(defined.size >= 25, `sound set has ${defined.size} sounds`)
const used = new Set()
for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/\b(?:sfx|previewSfx)\('(\w+)'\)/g)) used.add(m[1])
for (const u of used) ok(defined.has(u), `sound '${u}' is defined`)
// conditional names: sfx(x ? 'a' : 'b')
for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/\bsfx\(([^)]*\?[^)]*)\)/g)) for (const q of m[1].matchAll(/[?:]\s*'(\w+)'/g)) ok(defined.has(q[1]), `sound '${q[1]}' (conditional) is defined`)
const juice = readFileSync(join(root, 'lib/juice.js'), 'utf8')
ok(!/useStore|saveFarm|setFarm|rpg\./.test(juice), 'juice.js never touches game state')
ok(/motionOn\(\)/.test(juice) && /speed !== 0/.test(juice), 'juice honours the motion setting')
ok(/ui\.sfx\)/.test(sfxSrc) && /sfxVol/.test(sfxSrc), 'sound switch and volume are honoured')
const fish = readFileSync(join(root, 'components/activity/FishV3.jsx'), 'utf8')
ok(/const finish = \(rc\) =>[\s\S]*?setTimeout\(\(\) => \{ setPhase\('idle'\); setResult\(rc\) \}/.test(fish), 'fishing shows the catch before the result sheet')
const scene = readFileSync(join(root, 'components/FarmScene.jsx'), 'utf8')
ok(/stopUntil/.test(scene) && /shakeUntil/.test(scene) && /poofDone/.test(scene), 'hunt scene has hit-stop, shake and the finishing puff')
console.log(`${n - fails}/${n} juice checks passed`)
process.exit(fails ? 1 : 0)
