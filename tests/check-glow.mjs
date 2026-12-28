// The glowing form of a monster: which way it looks, when the scene draws it, what is fetched when (28 Dec 2026, found by the Codex review).
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
const mem = {}; globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v) }, removeItem: (k) => { delete mem[k] } }
const asked = []; globalThis.Image = class { set src(v) { asked.push(v) } }; globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} }; globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} })
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m) } }
const D = await vite.ssrLoadModule('/src/lib/farmData.js'), { SHEETS } = await vite.ssrLoadModule('/src/lib/spriteSheets.js'), H = await vite.ssrLoadModule('/src/components/huntShow.js')
for (const m of Object.values(D.MON_BY_ID)) ok(D.mirrorMon(`${m.id}_glow`) === D.mirrorMon(m.id, true), `${m.id}: one name or two, the same facing`)
const before = [D.mirrorMon('goblin'), D.mirrorMon('goblin', true)]; D.toggleFaceFix('goblin', true); await new Promise((r) => setTimeout(r, 1100)) // facing is remembered for a second
ok(D.mirrorMon('goblin') === before[0] && D.mirrorMon('goblin', true) !== before[1] && D.mirrorMon('goblin_glow') !== before[1], 'a saved fix of the glowing form turns only the glowing form')
const poses = Object.keys(SHEETS).filter((k) => /_glow_(atk|hurt)$/.test(k))
ok(asked.length > 300 && !asked.some((s) => /_glow_(atk|hurt)\.png/.test(s)), `no glowing pose is fetched at the start (${asked.length} others)`)
const { frame } = await vite.ssrLoadModule('/src/components/BattleScene.jsx'); frame('mon_wolf_glow_atk', 0); ok(asked.filter((s) => /_glow_(atk|hurt)\.png/.test(s)).join() === './sprites/mon_wolf_glow_atk.png', 'asking for one pose fetches that one'); ok(poses.length === 246, `246 glowing poses (${poses.length})`)
// what the hunt draws, through a lost fight, sparring, an ordinary fight and another land
const s = { queue: [], cur: null, monId: 'wolf' }, L = (map, idle = 'bee') => H.newLand(s, map, idle)
ok(!L('meadow') && s.monId === 'wolf' && !H.glowNow(s, null, 'meadow'), 'the first land changes nothing'); ok(H.glowNow(s, null, 'core'), 'the core glows')
s.spawn = 99; s.cur = { mon: 'wolf', glow: true }; s.monGlow = true; s.bg = 'meadow'; s.nextMon = 'wolf'; ok(H.glowNow(s, s.cur, 'meadow'), 'a glowing fight glows')
ok(!L('forest') && s.cur, 'a real fight is not cut short by another land'); s.cur = null; ok(H.glowNow(s, null, 'meadow'), 'the winner stays glowing')
s.cur = { spar: true }; ok(H.glowNow(s, s.cur, 'meadow'), 'and while they spar'); s.queue = [{}]; ok(!L('forest'), 'a waiting fight goes first'); s.queue = []
ok(L('forest') && !s.cur && s.monId === 'bee' && !H.glowNow(s, null, 'forest') && s.bg === null && s.nextMon === null, 'another land: its own monster, plain, on its own ground'); ok(!L('forest'), 'only once'); ok(s.spawn === 0, 'it does not inherit the entrance of the one before')
{ const r = { queue: [], cur: { mon: 'wolf', glow: false, replay: true }, monId: 'wolf', monGlow: false, bg: 'forest', land: 'core' }; ok(!H.glowNow(r, r.cur, 'core'), 'a plain replay is plain'); r.cur = null; ok(!H.newLand(r, 'core', 'bee') && !H.glowNow(r, null, 'core') && !H.glowNow(r, { spar: true }, 'core'), 'and stays plain on its own ground, also while the core is chosen'); r.bg = 'core'; ok(H.glowNow(r, null, 'core'), 'on the ground of the core it glows') }
s.monGlow = true; s.cur = { mon: 'bee', glow: false }; ok(!H.glowNow(s, s.cur, 'forest'), 'an ordinary fight is plain'); s.cur = null; s.monId = null; ok(!H.glowNow(s, null, 'forest'), 'an empty spot does not glow')
const src = readFileSync('src/components/FarmScene.jsx', 'utf8'); ok(!/glow[^\n]{0,60}\|\| still\(`mon_\$\{(mon\.)?id\}`\)/.test(src), 'the hunt never falls back from glowing to plain')
console.log(`${n - bad}/${n} glowing form checks passed`); await vite.close(); process.exit(bad ? 1 : 0)
