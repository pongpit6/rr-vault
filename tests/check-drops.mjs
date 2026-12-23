// Drops fit their monsters (owner 22 Dec 2026): every trophy picture is the monster's own or its portrait, and each
// monster drops fitting materials while every map's totals stay what they were. Run: node tests/check-drops.mjs
import { createServer } from 'vite'
import { readFileSync } from 'fs'
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, m) => { n++; if (!c) { fails++; if (fails < 30) console.log('FAIL', m) } }
try {
  const D = await s.ssrLoadModule('/src/lib/farmData.js'), F = await s.ssrLoadModule('/src/lib/farm.js'), T = await s.ssrLoadModule('/src/lib/dropFit.js')
  const IDX = JSON.parse(readFileSync('src/components/px.jsx', 'utf8').match(/const IDX = (\{.*?\})/)[1])
  const all = [...D.MAPS, D.CORE_MAP].flatMap((m) => m.mons), slots = Object.values(T.TROPHY_ART)
  ok(new Set(slots).size === slots.length, 'two trophies share one picture')
  for (const [id, slot] of Object.entries(T.TROPHY_ART)) { ok(D.MON_BY_ID[id], `unknown monster ${id}`); ok(`tro_${slot}` in IDX, `no atlas slot ${slot}`) }
  for (const m of all) { const k = F.itemIcon(`t:${m.id}`); ok(k === null || k in IDX, `icon of ${m.id}`); ok(F.itemName(`t:${m.id}`) === m.trophy, `name of ${m.id}`) }
  ok(F.itemIcon('t:duck') === 'tro_spider_c' && F.itemIcon('t:deer') === 'drop_deer' && all.every((m) => F.itemIcon(`t:${m.id}`)) && F.itemIcon('wood') === 'mat_wood', 'icon samples')
  for (const map of D.MAPS) {
    const N = D.normalsOf(map)
    for (const m of map.mons) { ok(Math.abs(Object.values(m.mats).reduce((a, b) => a + b, 0) - 1) < 1e-6, `${m.id} odds add up`); ok(Object.keys(m.mats).every((k) => map.mats.includes(k)), `${m.id} drops only its map's materials`) }
    for (const k of map.mats) { const share = N.reduce((a, m) => a + (m.mats[k] || 0), 0) / N.length; ok(Math.abs(share - 1 / map.mats.length) < 0.004, `${map.id} ${k} total ${share}`) }
    let seen = {}; for (const m of N) for (let i = 0; i < 1000; i++) { const k = D.matOf(m, (i + 0.5) / 1000); seen[k] = (seen[k] || 0) + 1 } for (const k of map.mats) ok(Math.abs(seen[k] / (N.length * 1000) - 1 / map.mats.length) < 0.006, `${map.id} ${k} rolled ${seen[k]}`)
  }
  ok(!D.MON_BY_ID.bee.mats.wood && !D.MON_BY_ID.slime_g.mats.wood && D.MON_BY_ID.owl_s.mats.feather === 1, 'samples fit')
  ok(D.matOf(D.MON_BY_ID.bee, 0.999999) === 'herb', 'last roll lands on a material')
} finally { await s.close() }
console.log(`${n - fails}/${n} drop checks passed`)
process.exit(fails ? 1 : 0)
