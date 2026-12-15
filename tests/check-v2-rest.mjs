// V2 remaining items: Crystal Duel lessons, ch.14 game menu, free fishing practice, per-day building history. Run: node tests/check-v2-rest.mjs
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
try {
  // lessons: 3 chapters, real preset decks, each deck holds the card type its chapter teaches
  const C = await sv.ssrLoadModule('/src/lib/duel/collection.js')
  ok(C.TUTORIALS.length === 3 && C.TUTORIALS.map((t) => t.id).join() === 't1,t2,t3', '3 lesson chapters')
  for (const t of C.TUTORIALS) {
    ok(!!C.PRESET[t.deck] && !!C.PRESET[t.foe], `${t.id}: decks exist`)
    ok(C.PRESET[t.deck].list.some((id) => C.CARD[id]?.kind === t.focus), `${t.id}: deck has ${t.focus} cards`)
    ok(t.steps.length >= 3, `${t.id}: has steps`)
  }
  ok(C.PRESET.fort.list.some((id) => C.CARD[id]?.kind === 'reaction'), 't2 foe brings counters')
  const rpg = src('src/lib/rpg.js')
  const begin = rpg.slice(rpg.indexOf('const duelBegin'), rpg.indexOf('const duelFinish'))
  ok(begin.indexOf('foe.tutorial') > 0 && begin.indexOf('foe.tutorial') < begin.indexOf('d.decks.find'), 'lesson starts without an owned deck')
  const fin = rpg.slice(rpg.indexOf('const duelFinish'), rpg.indexOf('const duelLeagueClaim'))
  const tb = fin.slice(fin.indexOf("live.kind === 'tutorial'"), fin.indexOf('const today'))
  ok(tb.includes('none: true') && !tb.includes('coin:') && !tb.includes('addCards') && !tb.includes('stats:') && !tb.includes('npc:'), 'a lesson pays nothing and records nothing')
  // ch.14 menu
  const G = await sv.ssrLoadModule('/src/lib/gameRoutes.js')
  ok(G.GAME_TABS.every((t) => G.RAIL_LABEL[t]), 'every category has a rail label')
  ok(G.PHONE_BAR.length === 4 && [...G.PHONE_BAR, ...G.PHONE_MORE].sort().join() === [...G.GAME_TABS].sort().join(), 'phone bar 4 + more holds all 8')
  ok(G.PHONE_BAR.join() === 'status,adv,play,party', 'phone bar order')
  const nav = src('src/components/GameNav.jsx')
  ok(nav.includes('w-[184px]') && nav.includes('w-16') && nav.includes('h-16') && nav.includes('safe-area'), 'rail 184/64 and bar 64 + safe area')
  ok(/APP_PAGES[\s\S]*'home'/.test(nav) && nav.includes('game-app-'), 'more sheet leads back to the main app')
  const vr = src('src/screens/VaultRpg.jsx')
  ok(vr.includes('pushState') && vr.includes('popstate') && vr.includes('restoreScroll'), 'back button + scroll kept')
  ok(!vr.includes('px-tabs" role="tablist" style'), 'old top tab row is gone')
  ok(src('src/App.jsx').includes("tab !== 'vault' && <nav"), 'no second bottom bar in the game')
  // fishing practice
  const fish = src('src/components/activity/FishV3.jsx')
  ok(fish.includes("day: 'practice'") && fish.includes('practice: true'), 'practice casts are local')
  // building history
  ok((rpg.match(/collectReady && collect\) collect\(\)/g) || []).length >= 3, 'build, upgrade and demolish pay earned days first')
  ok(rpg.includes('log: townLogged(town, { i, type, lv: 1 })'), 'build is logged per day')
} finally { await sv.close() }
console.log(`${n - fails}/${n} V2 remaining-item checks passed`)
process.exit(fails ? 1 : 0)
