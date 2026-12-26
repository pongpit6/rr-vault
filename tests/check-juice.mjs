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
ok(/sfxOn = \(ui\) => ui\?\.sfx \?\? true/.test(sfxSrc) && /on === false \|\| \(on == null && !inGame\(\)\)/.test(sfxSrc) && /sfxVol/.test(sfxSrc), 'his own switch wins; untouched = on inside a game, silent on the money pages')
const fish = readFileSync(join(root, 'components/activity/FishV3.jsx'), 'utf8')
ok(/const finish = \(rc\) =>[\s\S]*?setTimeout\(\(\) => \{ setPhase\('idle'\); if \(full && rc\.caught\) setShow\(rc\); else setResult\(rc\) \}/.test(fish), 'fishing shows the catch before the result sheet')
const scene = readFileSync(join(root, 'components/FarmScene.jsx'), 'utf8')
ok(/stopUntil/.test(scene) && /shakeUntil/.test(scene) && /poofDone/.test(scene), 'hunt scene has hit-stop, shake and the finishing puff')
// round 3: table boards and Crystal Duel
for (const b of ['GardenV3', 'CraftV3', 'TrailV3', 'CardPuzzleV3', 'MerchantV3', 'BoardV3']) ok(/actFx\('/.test(readFileSync(join(root, `components/activity/${b}.jsx`), 'utf8')), `${b} plays table FX`)
const actKinds = new Set([...juice.matchAll(/(\w+): \['\w+'/g)].map((m) => m[1]))
for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/\bactFx\('(\w+)'/g)) ok(actKinds.has(m[1]), `actFx kind '${m[1]}' exists`)
for (const m of juice.matchAll(/\w+: \['(\w+)'/g)) ok(defined.has(m[1]), `actFx sound '${m[1]}' is defined`)
const duelFx = readFileSync(join(root, 'components/duelFx.js'), 'utf8'), duelSnd = duelFx.slice(duelFx.indexOf('export function sound'))
ok(/stage\.sound\(cur, H\)/.test(readFileSync(join(root, 'components/DuelBoard.jsx'), 'utf8')), 'the board plays a sound for every event')
for (const t of ['attack', 'combat', 'damage', 'tactic', 'leader', 'turnStart', 'score', 'quest', 'end', 'draw']) ok(duelSnd.includes(`t === '${t}'`), `duel: ${t} has a sound`)
for (const m of (duelFx.match(/const SND = \{([^}]*)\}/)?.[1] || 'x: \'\'').matchAll(/'(\w*)'/g)) ok(defined.has(m[1]), `duel sound '${m[1]}' is defined`)
// round 4: background music
const music = readFileSync(join(root, 'lib/music.js'), 'utf8')
ok(/musicOn = \(ui\) => ui\?\.music \?\? true/.test(music) && /musicVol/.test(music) && /inGame/.test(music), 'music has its own switch and volume: soft and on in games unless he turned it off')
ok(!/saveFarm|setFarm|setUi|rpg\./.test(music), 'music never touches game state')
for (const t of ['field', 'town', 'battle', 'chill', 'work', 'duel']) ok(new RegExp(`\\b${t}: \\{ bpm`).test(music), `music theme ${t}`)
ok(/pushTheme\(/.test(readFileSync(join(root, 'screens/VaultRpg.jsx'), 'utf8')) && /pushTheme\('duel'\)/.test(readFileSync(join(root, 'components/DuelBoard.jsx'), 'utf8')) && /pushTheme\(BOARD_THEME/.test(readFileSync(join(root, 'components/activity/ActivityShell.jsx'), 'utf8')), 'game screen, boards and the duel pick a theme')
// round 5: light, living sprites, choreography, scene life
const fxSrc = readFileSync(join(root, 'lib/fx.js'), 'utf8'), animSrc = readFileSync(join(root, 'lib/anim.js'), 'utf8'), life = readFileSync(join(root, 'components/SceneLife.jsx'), 'utf8')
for (const [nm, src] of [['fx.js', fxSrc], ['anim.js', animSrc], ['SceneLife.jsx', life]]) {
  ok(!/useStore|saveFarm|setFarm|rpg\./.test(src), `${nm} never touches game state`)
  ok(/motionOn\(\)/.test(src) && /\.full/.test(src), `${nm} follows the motion setting`)
}
for (const e of ['spark', 'glow', 'ring', 'slash', 'smoke', 'debris', 'rays', 'heal', 'sparkle', 'impact', 'projectile', 'dissolve']) ok(new RegExp(`export function ${e}\\(`).test(fxSrc), `fx.${e} exists`)
for (const e of ['lunge', 'hurt', 'faint', 'hop', 'cast', 'spawn', 'windup', 'strike', 'poseSwap']) ok(new RegExp(`export (async )?function ${e}\\(`).test(animSrc), `anim.${e} exists`)
ok(/onHit\?\.\(\); return Promise\.resolve\(\)/.test(animSrc), 'a lunge still lands its hit when motion is off')
ok(/if \(!ok\(\)\) \{ onHit\?\.\(\); return \}/.test(fxSrc), 'a projectile still lands its hit when effects are off')
const gs = readFileSync(join(root, 'components/GameScene.jsx'), 'utf8')
ok(/data-actor=\{who\}/.test(gs) && /actor-shadow/.test(gs) && /breathe/.test(gs), 'every Actor is findable, stands on a shadow and still sprites breathe')
ok(/mon_\$\{id\}_\$\{act\}/.test(gs), 'monster pose sheets drop in by name')
const bs = readFileSync(join(root, 'components/BattleScene.jsx'), 'utf8')
ok(/const sp = SHEETS\[name\]; if \(!sp\) return null/.test(bs), 'frame() never requests a sheet that does not exist')
ok(/export function banner\(/.test(juice) && /kind: 'banner'/.test(juice), 'banner exists')
for (const b of ['SiegeV3', 'BossV3', 'TourneyV3', 'CardPuzzleV3', 'CraftV3', 'GardenV3', 'MerchantV3', 'TrailV3']) ok(/lib\/fx'/.test(readFileSync(join(root, `components/activity/${b}.jsx`), 'utf8')), `${b} draws light effects`)
for (const f of files) { const t = readFileSync(f, 'utf8'); if (/import \* as fx from/.test(t)) ok(!/\[fx, setFx\]|const fx =|let fx =/.test(t), `${f.split('/src/')[1]}: the fx import is not shadowed`) }
ok(/SceneLife/.test(readFileSync(join(root, 'components/activity/ActivityShell.jsx'), 'utf8')), 'boards have scene life')
const fs2 = readFileSync(join(root, 'components/FarmScene.jsx'), 'utf8')
ok(/pixelsOf\(/.test(fs2) && /kind: 'bloom'/.test(fs2) && /_hurt`/.test(fs2), 'hunt scene: pixel dissolve, bloom and hurt-pose slots')
console.log(`${n - fails}/${n} juice checks passed`)
process.exit(fails ? 1 : 0)
