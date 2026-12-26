/** Game juice, second part (components/play/show.js): looks only. The bars, the half-life of a boss, the ways to come in and the weather, without a browser.
 *  node tests/check-show.mjs */
import fs from 'node:fs'
import { createServer } from 'vite'
globalThis.Image ??= class {}
{ const on = { addEventListener() {}, removeEventListener() {} }; globalThis.window ??= { ...on, matchMedia: () => ({ matches: false, ...on }) }; globalThis.document ??= { ...on, documentElement: { dataset: {} }, createElement: () => ({ style: {}, getContext: () => null }) } }
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' }), S = await vite.ssrLoadModule('/src/components/play/show.js'), { MAPS } = await vite.ssrLoadModule('/src/lib/farmData.js')
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m) } }
const calls = [], g = new Proxy({}, { get: (_, k) => (...a) => { calls.push([k, ...a]); return { addColorStop() {} } }, set: () => true }), fx = new Proxy({ l: [] }, { get: (_, k) => (...a) => calls.push([`fx.${String(k)}`, ...a]) }), V = (o = {}) => ({ t: 0, w: 390, h: 844, calm: false, slow: 0, fx, ...o })
// a bar: the lost part stays, then runs down to the real life and never under it; healing is shown at once
{ const v = V(); const at = (p, o) => { v.t += 0.016; S.life(g, v, 'a', 0, 0, 100, 8, p, '#f00', o); return v.lb.get('a') }; at(1); let q = at(0.4); ok(q.v === 1, 'the blow leaves the pale part'); for (let i = 0; i < 10; i++) q = at(0.4); ok(q.v === 1, 'it holds for a moment'); let last = 1; for (let i = 0; i < 90; i++) { q = at(0.4); ok(q.v <= last && q.v >= 0.4, 'it only runs down, never below the life'); last = q.v } ok(q.v === 0.4, 'it arrives within a second and a half'); ok(at(0.9).v === 0.9, 'healing shows at once')
  const c = V({ calm: true }); S.life(g, c, 'b', 0, 0, 100, 8, 1, '#f00', { boss: true }); c.t = 0.05; ok(S.life(g, c, 'b', 0, 0, 100, 8, 0.2, '#f00', { boss: true }) === 0, 'calm: no shaking') }
// half its life: said once a boss, again for the next one, forgotten with a new run
{ const v = V(); const boom = () => calls.filter((c) => c[0] === 'fx.gv' && c[1] === 'shieldshatter').length, b0 = boom(); ok(!S.half(v, 1, 0.51, 9, 9, 9), 'not before the half'); ok(S.half(v, 1, 0.5, 9, 9, 9) && S.half(v, 1, 0.3, 9, 9, 9) && boom() === b0 + 1, 'the armour bursts once'); ok(!S.half(v, 1, 0, 9, 9, 9), 'nothing for the fallen'); S.half(v, 2, 0.4, 9, 9, 9); ok(boom() === b0 + 2, 'the next boss has its own'); S.freshShow(v); S.half(v, 1, 0.4, 9, 9, 9); ok(boom() === b0 + 3, 'a new run starts fresh') }
// the near miss: seldom, slow motion short, none when calm
{ const v = V({ t: 5 }); ok(S.close(v, 9, 9, 9) && v.slow > 0 && v.slow <= 0.25, 'a breath of slow motion'); v.t = 5.8; ok(!S.close(v, 9, 9, 9), 'not twice in a row'); v.t = 6.6; ok(S.close(v, 9, 9, 9), 'but again later'); const c = V({ t: 5, calm: true }); S.close(c, 9, 9, 9); ok(!c.slow, 'calm: no slow motion') }
// every monster has a way in, all four are really used, and at the end it stands exactly where it always stands
{ const w = {}; for (const m of MAPS.flatMap((x) => x.mons)) w[S.arriveOf(m.id)] = (w[S.arriveOf(m.id)] || 0) + 1; for (const k of ['portal', 'rise', 'fall', 'leap']) ok(w[k] >= 8, `${k}: ${w[k] || 0}`); for (const k of Object.keys(w)) { let d = 0; calls.length = 0; S.pose(g, V(), k, 1, 9, 9, 9, () => d++); ok(d === 1 && !calls.length, `${k}: untouched at the end`); for (const u of [0, 0.3, 0.8]) S.pose(g, V(), k, u, 9, 9, 9, () => d++); ok(d === 4, `${k}: drawn once a frame`) } console.log(JSON.stringify(w)) }
// weather for every land of the hunt, a sane number of pieces on the widest screen, none when calm
for (const m of MAPS) { ok(S.WEATHER[m.id], `${m.id}: has a weather`); const v = V({ w: 1920, h: 1000 }); S.weather(g, v, m.id, 0.016); ok(v.wx.length > 10 && v.wx.length <= 140, `${m.id}: ${v.wx?.length} pieces`); const c = V({ calm: true }); S.weather(g, c, m.id, 0.016); ok(!c.wx, `${m.id}: none when calm`) }
const T = fs.readFileSync('src/components/play/show.js', 'utf8'); ok(!/\b(s|f|b)\.(hp|gate|score|coin|loot|life|heart)\s*[-+*]?=[^=]/.test(T), 'writes no game state')
console.log(`${n - bad}/${n}`); await vite.close(); process.exit(bad ? 1 : 0)
