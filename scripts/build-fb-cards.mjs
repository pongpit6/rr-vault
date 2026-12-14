// Builds the Crystal Duel FB-01 data from the owner's Final Balance package (read-only input):
//   src/lib/duel/cards.json  ← final_balance/cards_final_balance_rc_892.json (display + engine fields)
//   src/lib/duel/decks.json  ← baseline_handoff/decks/preset_21.json + deck notes
// Card IDs, names, rarity and art paths are kept; only rules/stats come from FB-01.
// Usage: node scripts/build-fb-cards.mjs <unzipped FB-01 dir>
import fs from 'node:fs'
import path from 'node:path'

const root = process.argv[2]
if (!root) { console.error('usage: node scripts/build-fb-cards.mjs <FB-01 dir>'); process.exit(1) }
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'))
const fb = read('final_balance/cards_final_balance_rc_892.json').cards
const oldCards = JSON.parse(fs.readFileSync('src/lib/duel/cards.json', 'utf8'))  // art paths are taken from here
const oldDecks = JSON.parse(fs.readFileSync('src/lib/duel/decks.json', 'utf8'))
const OLD = Object.fromEntries(oldCards.map((c) => [c.id, c]))
if (fb.length !== 892 || fb.some((c) => !OLD[c.id]) || oldCards.some((c) => !fb.find((x) => x.id === c.id))) throw new Error('card IDs differ from the current catalogue')

// engine keys the JS engine / AI read; descriptive keys (why, family duplicates) are dropped
const DROP_ENGINE = new Set(['id', 'name', 'why', 'category6'])
const cards = fb.map((c) => {
  const o = OLD[c.id]
  const engine = Object.fromEntries(Object.entries(c.engine).filter(([k]) => !DROP_ENGINE.has(k)))
  const out = {
    id: c.id, name: c.name, type: c.category6, sub: c.subtype, kind: c.engine.type,
    tribe: c.tribe || undefined, group: c.group || undefined, region: c.region || undefined, form: c.form || undefined,
    copyGroup: c.copyGroup, mana: c.mana, atk: c.atk ?? undefined, hp: c.hp ?? undefined, rules: c.rules, rarity: c.rarity,
    art: o.art, placeholder: c.asset?.status === 'placeholder' || undefined, engine,
  }
  return JSON.parse(JSON.stringify(out))
})

// preset notes (combo / caution) from 04_DECKS_AND_COMBOS_TH.md table §1
const md = fs.readFileSync(path.join(root, 'baseline_handoff/04_DECKS_AND_COMBOS_TH.md'), 'utf8')
const NAME = Object.fromEntries(cards.map((c) => [c.id, c.name]))
const notes = {}
for (const line of md.split('\n')) {
  const m = line.match(/^\| ([a-zA-Z0-9_]+) \| (.+) \| (.+) \|$/)
  if (!m || m[1] === 'Deck') continue
  const ids = [...m[2].matchAll(/`([a-zA-Z0-9_]+)`/g)].map((x) => x[1]).filter((id) => NAME[id])
  const named = (s) => s.replace(/`([a-zA-Z0-9_]+)`/g, (_, id) => NAME[id] ?? id)
  notes[m[1]] = { combo: named(m[2]), caution: named(m[3]), key: [...new Set(ids)] }
}
const OLDINFO = Object.fromEntries((oldDecks.decks || oldDecks.presets).map((d) => [d.id, d]))
// plain-Thai play notes written from the package's §1 table (scripts/fb-deck-notes-th.json)
const TH = JSON.parse(fs.readFileSync('scripts/fb-deck-notes-th.json', 'utf8'))
const presets = read('baseline_handoff/decks/preset_21.json').map((d) => ({
  id: d.id, name: d.name.replace(/\s*\((Hybrid|R6\.4 Showcase)\)\s*$/, ''), tier: d.tier_group, leader: d.leader, list: d.list,
  key: OLDINFO[d.id]?.key ?? notes[d.id]?.key ?? [],
  combo: TH[d.id]?.[0] ?? notes[d.id]?.combo ?? '', caution: TH[d.id]?.[1] ?? notes[d.id]?.caution ?? '',
}))
for (const p of presets) if (!notes[p.id]) throw new Error(`no notes for ${p.id}`)

const decks = {
  revision: 'CD892-FB01',
  ruleset: {
    lanes: 3, deckSize: 20, minimumUnits: 12, maximumCopiesPerCopyGroup: 2, leaders: 1, manaByRound: [3, 4, 5, 6, 7, 7, 7],
    openingBonus: 1, scoreStartsRound: 2, winScore: 5, maxRounds: 7, handCap: 8, questSlots: 2, attachmentsPerUnit: 2, petsPerUnit: 1,
    tacticTax: 1, discountCap: 2, followChainCap: 3, millStartRound: 3, millCapPerRound: 2, comebackFromRound: 4,
  },
  rarity: oldDecks.rarity,
  presets,
}
fs.writeFileSync('src/lib/duel/cards.json', JSON.stringify(cards))
fs.writeFileSync('src/lib/duel/decks.json', JSON.stringify(decks, null, 1))
console.log(`cards ${cards.length} (${(fs.statSync('src/lib/duel/cards.json').size / 1024).toFixed(0)} KB), presets ${presets.length}`)
