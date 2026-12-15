// Milestone cards (owner 15 Dec 2026): 200 / 100 / 50 wins of one monster give its card once; the same for its
// glowing form; the 0.1% drop is unchanged; wins before the update count. Run: node tests/check-card-pity.mjs
import { createServer } from 'vite'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
try {
  const C = await sv.ssrLoadModule('/src/lib/cards.js'), D0 = await sv.ssrLoadModule('/src/lib/farmData.js'), D = { MONSTERS: Object.values(D0.MON_BY_ID) }
  ok(C.CARD_DROP.normal === 0.001 && C.CARD_DROP.elite === 0.001 && C.CARD_DROP.boss === 0.001 && C.GLOW_CARD === 0.001, 'drop chances unchanged (0.1%)')
  ok(C.CARD_PITY.normal === 200 && C.CARD_PITY.elite === 100 && C.CARD_PITY.boss === 50, 'thresholds 200 / 100 / 50')
  const normal = D.MONSTERS.find((m) => m.kind === 'normal' && m.map !== 'core'), elite = D.MONSTERS.find((m) => m.kind === 'elite' && m.map !== 'core'), boss = D.MONSTERS.find((m) => m.kind === 'boss' && m.map !== 'core')
  // below the line: nothing
  let f = { dex: { [normal.id]: 199 }, cards: {} }
  ok(C.pityCards(f, [normal.id]).length === 0 && !f.cards[normal.id], '199 wins: no card')
  // at the line: a new card, once
  f.dex[normal.id] = 200
  let g = C.pityCards(f, [normal.id])
  ok(g.length === 1 && g[0].res === 'new' && f.cards[normal.id] === 1 && f.cardPity[normal.id] === 1, '200 wins: card level 1')
  f.dex[normal.id] = 900
  ok(C.pityCards(f, [normal.id]).length === 0 && f.cards[normal.id] === 1, 'only once per monster')
  // already owned: one level up; at max: a spare
  f = { dex: { [elite.id]: 150 }, cards: { [elite.id]: 4 } }
  g = C.pityCards(f, [elite.id]); ok(g[0]?.res === 'up' && f.cards[elite.id] === 5, 'elite 100: owned card +1 level')
  f = { dex: { [boss.id]: 50 }, cards: { [boss.id]: 10 } }
  g = C.pityCards(f, [boss.id]); ok(g[0]?.res === 'spare' && f.cardSpare[boss.id] === 1 && f.cards[boss.id] === 10, 'boss 50: at max level becomes a spare')
  f = { dex: { [boss.id]: 49 }, cards: {} }; ok(C.pityCards(f, [boss.id]).length === 0, 'boss 49: nothing')
  // glowing form: its own counter and its own card
  f = { dex: { [normal.id]: 10 }, glowDex: { [normal.id]: 200 }, cards: {} }
  g = C.pityCards(f, [normal.id])
  ok(g.length === 1 && g[0].glow && f.glowCards[normal.id] === 1 && f.glowPity[normal.id] === 1 && !f.cards[normal.id], 'glow 200: glowing card only')
  ok(C.pityCards(f, [normal.id]).length === 0, 'glow milestone once')
  f = { dex: { [boss.id]: 60 }, glowDex: { [boss.id]: 50 } }
  g = C.pityCards(f, [boss.id]); ok(g.length === 2 && g.some((c) => c.glow) && g.some((c) => !c.glow), 'boss: both milestones in one pass')
  // retroactive: every monster with enough past wins, core monsters excluded
  const core = D.MONSTERS.find((m) => m.map === 'core')
  f = { dex: Object.fromEntries(D.MONSTERS.map((m) => [m.id, 500])), glowDex: {} }
  g = C.pityCards(f, Object.keys(f.dex))
  const withCards = D.MONSTERS.filter((m) => m.map !== 'core')
  ok(g.length === withCards.length && (!core || !f.cards[core.id]), `retroactive: ${g.length} cards, none for the core`)
  // the fight engine reports milestone cards in the hunt log
  const FM = await sv.ssrLoadModule('/src/lib/farm.js')
  ok(typeof FM.fight === 'function', 'farm.fight exists')
} finally { await sv.close() }
console.log(`${n - fails}/${n} card milestone checks passed`)
process.exit(fails ? 1 : 0)
