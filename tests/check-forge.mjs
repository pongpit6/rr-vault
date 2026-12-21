// Craft forge strike (owner 21 Dec 2026: each activity needs its own play style): seeded beats on the anvil decide
// the command's existing timing result ('perfect' = +1 quality); the craft rules, gauges and rewards do not change.
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const FG = await s.ssrLoadModule('/src/lib/activities/forge.js'), CV = await s.ssrLoadModule('/src/lib/activities/craft.js')
  for (const seed of ['craft:v3:a:0', 'craft:v3:b:3']) for (const d of [0, 1, 2]) for (const used of [0, 1, 2]) {
    const a = FG.forgeScript(seed, d, used), b = FG.forgeScript(seed, d, used)
    ok(JSON.stringify(a) === JSON.stringify(b), `${seed}/${d}/${used}: same action = same beats`)
    ok(a.length === FG.BEATS && a.every((x, i) => x.i === i && x.spot >= 0 && x.spot < FG.SPOTS && x.wind >= 800), `${seed}/${d}/${used}: ${FG.BEATS} beats on the piece with a warning`)
    ok(a.every((x, i) => i === 0 || (x.spot !== a[i - 1].spot && x.at - a[i - 1].at >= 500)), `${seed}/${d}/${used}: the spot moves and there is room between beats`)
    const w = FG.forgeScript(seed, d, used, { slow: 1.7 }); ok(w.at(-1).at > a.at(-1).at * 1.4, `${seed}/${d}/${used}: the word anvil is slower`)
  }
  ok(FG.judge(0, true) === 'perfect' && FG.judge(-200, true) === 'good' && FG.judge(-300, true) === 'miss' && FG.judge(FG.LATE_MS + 1, true) === 'miss' && FG.judge(0, false) === 'miss', 'timing windows; the wrong spot is a miss')
  ok(FG.timingOf(['perfect', 'perfect', 'perfect', 'perfect']) === 'perfect' && FG.timingOf(['perfect', 'perfect', 'perfect', 'miss']) === 'perfect', 'three clean strikes of four = perfect')
  ok(FG.timingOf(['good', 'good', 'good', 'good']) === null && FG.timingOf(['perfect', 'perfect', 'miss', 'miss']) === null && FG.timingOf(['perfect']) === null, 'sloppy or unfinished = the base effect')
  // the craft engine is unchanged: 'perfect' is the same +1 quality the timing bar gave
  const run = CV.newOrder({ week: '2026-W52', ordinal: 0 }), st = CV.startState(run)
  ok(CV.effect(run, st, 'shape', 'perfect').dQ === CV.effect(run, st, 'shape', null).dQ + 1, 'perfect still adds exactly +1 quality')
} finally { await s.close() }
const board = readFileSync(new URL('../src/components/activity/CraftV3.jsx', import.meta.url), 'utf8'), fs = readFileSync(new URL('../src/components/activity/ForgeStrike.jsx', import.meta.url), 'utf8')
ok(/mode === 'timing'\) \{ setSel\(cmd\); setForge\(\{ cmd, band: e\.band \}\); return \}/.test(board) && /commit\(c, tm\)/.test(board), 'shaping in "ตีบนทั่ง" mode plays the anvil and commits its result')
ok(/mode === 'assist'\)/.test(board) && /\['skip', 'ไม่ใช้'\]/.test(board), 'the assist and skip modes stay')
ok(/lensGrade\(/.test(fs) && /useLens\(\)/.test(fs), 'with the language lens the smith calls a letter or word (a real review)')
console.log(`${n - fails}/${n} forge checks passed`)
process.exit(fails ? 1 : 0)
