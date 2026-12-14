// FB-01 engine parity (CI): 700 reference games (100 per bot policy) from the owner's Final Balance
// evidence, replayed through src/lib/duel/fb/engine.js with the shipped card data. Every game must match
// the reference winner, score, rounds, end reason and card coverage (played/eligible/resolved/effective).
// The full 2,710-game check is tests/fb-parity.mjs (needs the unzipped package).
import fs from 'node:fs'
import crypto from 'node:crypto'
import { Engine, POLICIES } from '../src/lib/duel/fb/engine.js'

const cards = Object.fromEntries(JSON.parse(fs.readFileSync('src/lib/duel/cards.json', 'utf8')).map((c) => [c.id, c]))
const decks = { ...JSON.parse(fs.readFileSync('tests/fixtures/fb01-games.json', 'utf8')).decks }
for (const p of JSON.parse(fs.readFileSync('src/lib/duel/decks.json', 'utf8')).presets) decks[p.id] = p
const { games } = JSON.parse(fs.readFileSync('tests/fixtures/fb01-games.json', 'utf8'))
// python json.dumps(sort_keys) with compact separators, for the coverage hash
const covHash = (cov) => crypto.createHash('sha256').update(JSON.stringify(Object.fromEntries(Object.keys(cov).sort().map((k) => [k, cov[k]])))).digest('hex').slice(0, 16)
const ascii = (s) => s.replace(/[\u007f-￿]/g, (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'))

let ok = 0
const bad = []
const per = Object.fromEntries(POLICIES.map((p) => [p, [0, 0]]))
for (const x of games) {
  const a = decks[x.s0], b = decks[x.s1]
  const e = new Engine(cards, { opening_bonus_seat: x.bonus, policies: [x.policy, x.policy] })
  const r = e.play_game(x.s0, a.list, a.leader, x.s1, b.list, b.leader, BigInt(x.seed))
  const cov = Object.fromEntries(['played', 'eligible', 'resolved', 'effective'].map((k) => [k, [...new Set([...r[k][0], ...r[k][1]])].sort()]))
  const same = r.winner === x.winner && r.score[0] === x.score[0] && r.score[1] === x.score[1] && r.rounds === x.rounds && r.reason === x.reason && ascii(covHash(cov)) === x.cov
  per[x.policy][1]++
  if (same) { ok++; per[x.policy][0]++ } else bad.push(x)
}
for (const [k, [a, n]] of Object.entries(per)) console.log(`  ${k.padEnd(15)} ${a}/${n}`)
if (bad.length) { console.error(`FAIL fb engine parity: ${bad.length} of ${games.length} differ, e.g.`, bad.slice(0, 3)); process.exit(1) }
console.log(`fb engine parity: ${ok}/${games.length} reference games identical — OK`)
