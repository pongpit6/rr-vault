// Crystal Duel FB-01 checks (catalogue, rules constants, presets, saved decks, screen texts).
// Engine parity with the reference games: tests/check-fb-engine.mjs · human lifecycle fuzz: tests/check-fb-match.mjs.
// Run: node tests/check-duel.mjs
import fs from 'node:fs'
import { createServer } from 'vite'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const E = await sv.ssrLoadModule('/src/lib/duel/fb/engine.js')
  const M = await sv.ssrLoadModule('/src/lib/duel/fb/match.js')
  const R = await sv.ssrLoadModule('/src/lib/duel/rules.js')
  const CL = await sv.ssrLoadModule('/src/lib/duel/collection.js')
  const CARDS = (await sv.ssrLoadModule('/src/lib/duel/cards.json')).default
  const DECKS = (await sv.ssrLoadModule('/src/lib/duel/decks.json')).default
  const C = Object.fromEntries(CARDS.map((c) => [c.id, c]))

  // 1. catalogue: 892 unique ids, 6 categories, engine types, D5 changes, art files exist
  ok(DECKS.revision === 'CD892-FB01', 'revision FB-01')
  ok(CARDS.length === 892 && new Set(CARDS.map((c) => c.id)).size === 892, '892 unique cards')
  const cat = {}; for (const c of CARDS) cat[c.type] = (cat[c.type] || 0) + 1
  ok(cat['ยูนิต'] === 327 && cat['ของติดตัว'] === 157 && cat['กลยุทธ์'] === 213 && cat['ตอบโต้'] === 16 && cat['สนาม'] === 122 && cat['เป้าหมายและผู้นำ'] === 57, `6 categories ${JSON.stringify(cat)}`)
  const kinds = {}; for (const c of CARDS) kinds[c.kind] = (kinds[c.kind] || 0) + 1
  ok(kinds.unit === 327 && kinds.leader === 31 && kinds.quest === 26 && kinds.reaction === 16, `engine kinds ${JSON.stringify(kinds)}`)
  ok(CARDS.every((c) => c.engine && c.engine.type === c.kind && Number(c.engine.cost) === c.mana && (c.kind !== 'unit' || (c.engine.atk === c.atk && c.engine.hp === c.hp))), 'display stats = engine stats')
  ok(C.goblin_glow.hp === 3 && C.goblin_glow.atk === 5 && C.goblin_glow.mana === 3, 'D5 Goblin Glow 3 mana 5/3')
  ok(/ความเสียหาย 2/.test(C.party_skill_arrow.rules), 'D5 Arrow deals 2')
  ok(CARDS.filter((c) => c.group === 'ไพ่ยิปซี').length === 78, '78 tarot cards')
  const missingArt = CARDS.filter((c) => !c.art || !fs.existsSync(`public/${c.art.replace(/^\.\//, '')}`))
  ok(!missingArt.length, `every card art file exists (${missingArt.slice(0, 5).map((c) => c.id)})`)
  ok(CARDS.filter((c) => c.placeholder).length === 60, '60 placeholder-art cards flagged')

  // 2. rules numbers in help texts = engine constants
  ok(JSON.stringify(R.DUEL_MANA) === JSON.stringify(E.MANA_CURVE) && R.DUEL_ROUNDS === E.MAX_ROUNDS, 'mana curve / rounds')
  ok(R.DUEL_WIN_AT === M.WIN_AT && M.WIN_AT === 5, 'win at 5 (R01)')
  ok(R.DUEL_HAND_MAX === E.HAND_CAP && R.DUEL_CHAIN === E.FOLLOW_CHAIN_CAP && R.DUEL_GEAR === E.MAX_ATTACHMENTS, 'hand cap / chain / gear')
  ok(R.DUEL_MIN_UNITS === CL.DECK_MIN_UNITS && R.DUEL_DECK === DECKS.ruleset.deckSize, 'deck size / units')
  ok(DECKS.ruleset.winScore === 5 && DECKS.ruleset.questSlots === 2, 'ruleset block')

  // 3. presets: 21 legal decks, the earlier 15 keep their ids, 6 new
  const P = DECKS.presets
  ok(P.length === 21, '21 presets')
  for (const d of P) ok(CL.deckProblem(d) === null && d.combo && d.caution, `preset ${d.id} legal with notes: ${CL.deckProblem(d)}`)
  ok(['rush', 'fort', 'spell', 'shadow', 'pets', 'forge', 'grave', 'field', 'materials', 'quests', 'dragons', 'glow', 'arcana', 'arcanaForge', 'arcanaGrave'].every((id) => CL.PRESET[id]), 'the 15 earlier preset ids are kept')
  ok(CL.STARTERS.every((s) => CL.PRESET[s]), 'starter decks exist')
  // a saved deck in the old shape still works (id, name, list[20], leader)
  const saved = { id: 'my_rush', name: 'สัตว์ป่าบุกเร็ว', list: [...CL.PRESET.rush.list], leader: CL.PRESET.rush.leader }
  ok(CL.deckProblem(saved, Object.fromEntries([...saved.list, saved.leader].map((id) => [id, 2]))) === null, 'old saved deck is legal under FB-01')

  // 4. every NPC / visitor / league deck is a legal preset
  const N = await sv.ssrLoadModule('/src/lib/duel/npcs.js'), G = await sv.ssrLoadModule('/src/lib/duel/league.js')
  ok(N.DUELISTS.every((x) => CL.PRESET[x.deck] && M.LEVELS[x.level]), 'town duelists use presets + levels')
  for (let r = 0; r < 5; r++) for (let k = 0; k < 5; k++) ok(CL.PRESET[G.leagueOpponent('2026-12-14', '2026-12-14', r, k).deck], 'league deck')

  // 5. a human match: legal options carry real costs; the board view is complete
  const g = M.newMatch({ cards: C, human: { id: 'me', ...CL.PRESET.rush }, foe: { id: 'fort', ...CL.PRESET.fort }, seed: 42, first: true, policy: 'advanced_b3_3' })
  ok(g.need?.kind === 'mulligan' && g.need.hand.length === 5, 'starts at the mulligan')
  M.answer(g, 'mulligan', [])
  ok(g.need?.kind === 'action' && g.view.me.mana === 4 && g.view.foe.mana === 3, 'round 1: we act first with 4 mana (opening bonus)')
  const o = g.need.options
  ok(o.hand.every((h) => typeof h.cost === 'number' && typeof h.ok === 'boolean' && (h.ok || h.reason)), 'every hand card has a real cost and a reason when not playable')
  ok(o.leader && typeof o.leader.ok === 'boolean' && (o.leader.ok || o.leader.reason), 'leader legality with reason')
  ok(g.view.me.units.length === 3 && g.view.me.fields.length === 3 && Array.isArray(g.view.me.quests), 'view has 3 lanes, 3 field slots, quests')
} finally { await sv.close() }
console.log(`check-duel: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
