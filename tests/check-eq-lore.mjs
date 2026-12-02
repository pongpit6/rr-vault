// Equipment/camp/market lore: every equipment id, market buyer and camp routine has its story,
// and src/lib/eqLore.js is in step with docs/EQUIPMENT_CAMP_MARKET_LORE_TH.md (regenerate with python3 tests/gen-eq-lore.py).
// Run: node tests/check-eq-lore.mjs
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const eq = await s.ssrLoadModule('/src/lib/equip.js'), camp = await s.ssrLoadModule('/src/lib/camp.js'), L = await s.ssrLoadModule('/src/lib/eqLore.js')
  const doc = readFileSync(new URL('../docs/EQUIPMENT_CAMP_MARKET_LORE_TH.md', import.meta.url), 'utf8')
  for (const x of eq.EQ_ITEMS) {
    ok(L.ITEM_LORE[x.id]?.length > 20, `no story for ${x.id}`)
    ok(doc.includes(L.ITEM_LORE[x.id] || '\u0000'), `eqLore.js out of step with the doc for ${x.id}`)
    ok(eq.loreOf(x.id) === L.ITEM_LORE[x.id], `loreOf(${x.id}) does not use the item story`)
  }
  ok(Object.keys(L.ITEM_LORE).every((k) => eq.EQ_BY_ID[k]), 'story for an id that is not in EQ_ITEMS')
  for (const b of eq.BUYERS) ok(L.BUYER_LORE[b], `no story for buyer ${b}`)
  for (const r of camp.ROUTINES) ok(L.CAMP_LORE[r.id]?.story && L.CAMP_LORE[r.id]?.line, `no camp story for ${r.id}`)
  for (const k of ['hall', 'motto', 'rite']) ok(L.MUSEUM_LORE[k], `no museum ${k}`)
  ok(L.MERCHANT_LORE, 'no merchant story')
} finally { await s.close() }
console.log(`check-eq-lore: ${n - fails}/${n} ok`)
process.exit(fails ? 1 : 0)
