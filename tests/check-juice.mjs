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
// round 3: table boards and Crystal Duel
for (const b of ['GardenV3', 'CraftV3', 'TrailV3', 'CardPuzzleV3', 'MerchantV3', 'BoardV3']) ok(/actFx\('/.test(readFileSync(join(root, `components/activity/${b}.jsx`), 'utf8')), `${b} plays table FX`)
const actKinds = new Set([...juice.matchAll(/(\w+): \['\w+'/g)].map((m) => m[1]))
for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/\bactFx\('(\w+)'/g)) ok(actKinds.has(m[1]), `actFx kind '${m[1]}' exists`)
for (const m of juice.matchAll(/\w+: \['(\w+)'/g)) ok(defined.has(m[1]), `actFx sound '${m[1]}' is defined`)
const duel = readFileSync(join(root, 'components/DuelBoard.jsx'), 'utf8')
const snd = duel.match(/const SND = \{([^}]*)\}/)
ok(!!snd, 'duel has a sound per event')
if (snd) for (const m of snd[1].matchAll(/'(\w+)'/g)) ok(defined.has(m[1]), `duel sound '${m[1]}' is defined`)
// round 4: background music
const music = readFileSync(join(root, 'lib/music.js'), 'utf8')
ok(/u\.music \?/.test(music) && /musicVol/.test(music), 'music needs its own switch (off by default) and volume')
ok(!/saveFarm|setFarm|setUi|rpg\./.test(music), 'music never touches game state')
for (const t of ['field', 'town', 'battle', 'chill', 'work']) ok(new RegExp(`\\b${t}: \\{ bpm`).test(music), `music theme ${t}`)
ok(/pushTheme\(/.test(readFileSync(join(root, 'screens/VaultRpg.jsx'), 'utf8')) && /pushTheme\(/.test(duel) && /pushTheme\(BOARD_THEME/.test(readFileSync(join(root, 'components/activity/ActivityShell.jsx'), 'utf8')), 'game screen, boards and the duel pick a theme')
console.log(`${n - fails}/${n} juice checks passed`)
process.exit(fails ? 1 : 0)
