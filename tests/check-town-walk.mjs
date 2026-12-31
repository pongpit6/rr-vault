/** The walked town at every level of Land: plots with the widest houses, hall, places of play, people, stone, ways out and landing can all be reached, nothing stands in the water
 *  or on a decoration, and nothing that lasts moves from level to level. node tests/check-town-walk.mjs */
import { existsSync } from 'node:fs'
import { createServer } from 'vite'
const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' }), X = (f) => v.ssrLoadModule(`/src/lib/${f}`)
const L = await X('walk/lands.js'), G = await X('walk/grid.js'), T = await X('walk/town.js'), TW = await X('town.js'), GM = await X('gameMap.js')
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log('✗', t) } }, pic = (f) => existsSync(`public/sprites/${f}.png`)
ok(T.PLOTS.length >= TW.HALL.plots[2] + 6, 'a place for every plot he can have')
for (const t of [...Object.keys(TW.BUILDINGS), 'hall']) for (const l of [1, 2, 3]) ok(L.PROP[`wb_${t}_${l}`] && pic(`wb_${t}_${l}`), `house wb_${t}_${l}`)
for (const p of T.PLACES) { ok(L.PROP[p.k] && (!p.who || pic(p.who[0])), `${p.id}: picture`); for (const w of p.what) ok(w === 'swarm' || GM.openOf(w), `${p.id}: opens ${w}`) }
for (const l of Object.values(T.PLAY_WITH)) for (const w of l) ok(GM.openOf(w), `maker plays ${w}`)
{ const all = [...T.PLACES.flatMap((p) => p.what), ...Object.values(T.PLAY_WITH).flat()]; for (const c of GM.GAME_CARDS) for (const w of [c.full ? null : c.g, ...(c.modes || []), c.full].filter(Boolean)) ok(all.includes(w), `${w} can be played in the town`); for (const w of ['duel', 'gate', 'merchant', 'shop', 'board', 'bench', 'sneak', 'swarm']) ok(all.includes(w), `${w} can be played in the town`) }
const from = [30 * 32, 24.8 * 32]
for (let l = 1; l <= 5; l++) {
  const m = L.build('town', l), shut = [], add = (k, x, y) => { const p = L.PROP[k]; if (p.a) shut.push({ x, y: (y * 32 - p.b / 2) / 32 - 0.1, w: (p.a * 2) / 32, h: p.b / 32 }) }
  ok(G.walkable(m, ...from), `${l}: start`); T.PLOTS.forEach(([x, y]) => add('wb_market_3', x, y)); add('wb_hall_3', ...T.HALL_AT); T.PLACES.forEach((p) => add(p.k, p.x, p.y)); for (const [k, p] of Object.entries(T.WORKS_AT)) add(k === 'fountain' && l > 4 ? 'cfountain' : k, ...p)
  for (const f of Object.values(T.FOLK)) shut.push({ x: f.x, y: f.y - 0.1, w: 0.7, h: 0.35 }); for (const p of T.PLACES) if (p.who) shut.push({ x: p.x + p.who[2], y: p.y + 0.4, w: 0.7, h: 0.35 })
  const go = (what, x, y, r = 34) => { const p = G.findPath(m, from, [x * 32, y * 32], shut), e = p?.at(-1), d = e ? Math.hypot(e[0] - x * 32, e[1] - y * 32) : 999; ok(d <= r || Math.hypot(from[0] - x * 32, from[1] - y * 32) < 40, `${l}: ${what} ${Math.round(d)}`) }
  T.PLOTS.forEach(([x, y], i) => go(`plot ${i}`, x, y + 0.5)); go('hall', T.HALL_AT[0], T.HALL_AT[1] + 0.5); T.PLACES.forEach((p) => go(p.id, p.x + (p.who?.[2] || 0), p.y + 1)); for (const [k, f] of Object.entries(T.FOLK)) go(k, f.x, f.y + 0.6); go('stone', L.WARP.town[0], L.WARP.town[1] + 0.6); go('landing', m.fish[0] + 0.5, m.fish[1] + 0.7); go('board', m.board[0], m.board[1] + 0.3); go('works', m.works[0], m.works[1] + 1.6)
  for (const e of m.exits) go(`way ${e.side}`, e.side === 'W' ? 1 : e.side === 'E' ? m.w - 1 : e.at + 1, e.side === 'N' ? 1.3 : e.side === 'S' ? m.h - 1 : e.at + 1, 40)
  T.DECOR_AT.forEach(([x, y], i) => { const o = m.things.find((q) => !q.wall && Math.abs(q.x / 32 - x) < 0.85 && Math.abs(q.y / 32 - y) < 0.7); ok(!o && m.g[Math.floor(y - 0.2)][Math.floor(x)] !== '~', `${l}: decoration ${i} at ${x},${y} meets ${o?.k || 'water'}`) })
  // nothing drawn stands on another thing's foot
  const B = [...m.things.filter((o) => !o.wall && L.PROP[o.k].a > 12).map((o) => [o.k, o.x / 32, o.y / 32, L.PROP[o.k]]), ...T.PLOTS.map(([x, y], i) => [`plot${i}`, x, y, L.PROP.wb_market_3]), ['hall', ...T.HALL_AT, L.PROP.wb_hall_3], ...T.PLACES.map((p) => [p.k, p.x, p.y, L.PROP[p.k]]), ['stone', ...L.WARP.town, L.PROP.warp], ...Object.entries(T.WORKS_AT).map(([k, p]) => [k, ...p, L.PROP[k]])]
  for (let i = 0; i < B.length; i++) for (let j = 0; j < i; j++) { const [a, x, y, p] = B[i], [b, u, w, q] = B[j]; if (/^(wall|tower|gate)/.test(a) && /^(wall|tower|gate)/.test(b)) continue; ok(Math.abs(x - u) * 32 > (p.a + q.a) * 0.92 || (y > w ? (y - w) * 32 > p.b * 0.9 : (w - y) * 32 > q.b * 0.9), `${l}: ${a} (${x.toFixed(1)},${y.toFixed(1)}) stands on ${b} (${u.toFixed(1)},${w.toFixed(1)})`) }
}
{ const a = L.build('town', 1), b = L.build('town', 5); ok(JSON.stringify(a.exits) === JSON.stringify(b.exits) && a.w === b.w && a.h === b.h, 'the ways out stay'); ok(b.things.length > 40, 'there is a town') }
console.log(bad ? `${bad} of ${n} FAILED` : `town walk ok (${n})`); process.exit(bad ? 1 : 0)
