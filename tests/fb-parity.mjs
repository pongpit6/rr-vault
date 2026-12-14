// Replays the FB-01 evidence games (candidate profile) through the JS engine and compares
// winner / score / rounds / reason / card coverage with the reference results.
// Usage: node tests/fb-parity.mjs <final_balance dir> [games.jsonl ...] [--limit N] [--policy P] [--show K]
import fs from 'node:fs'
import path from 'node:path'
import { Engine } from '../src/lib/duel/fb/engine.js'

const args = process.argv.slice(2)
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d }
const limit = Number(opt('--limit', 1e9)), onlyPol = opt('--policy', null), show = Number(opt('--show', 5)), from = Number(opt('--from', 0))
const dir = args[0]
const files = args.length > 1 ? args.slice(1) : ['games.jsonl', 'holdout_games.jsonl']
const cards = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(dir, 'cards_final_balance_rc_892.json'), 'utf8')).cards.map((c) => [c.id, c]))
const decks = JSON.parse(fs.readFileSync(path.join(dir, 'decks.json'), 'utf8'))
const hd = path.join(dir, 'holdout_decks.json')
if (fs.existsSync(hd)) { const h = JSON.parse(fs.readFileSync(hd, 'utf8')); for (const d of Array.isArray(h) ? h : Object.values(h)) decks[d.id] ??= d }
// seats: games.jsonl names seat0/seat1; holdout rows name deck_<profile> + opponent, swapped when focus_seat=1
const seats = (x) => {
  if (x.seat0) return [x.seat0, x.seat1]
  const a = x['deck_' + x.profile], b = x.opponent
  return x.focus_seat ? [b, a] : [a, b]
}

let n = 0, ok = 0, shown = 0
const byPol = {}, fields = { winner: 0, score: 0, rounds: 0, reason: 0, coverage: 0, error: 0 }
const t0 = Date.now()
for (const f of files) {
  const p = path.isAbsolute(f) ? f : path.join(dir, f)
  if (!fs.existsSync(p)) continue
  for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
    if (!line.trim()) continue
    const x = JSON.parse(line)
    // FB-01 cards: every candidate row, plus holdout "swap" baselines (same RC cards, alternative deck)
    if (x.profile && x.profile !== 'candidate' && x.kind !== 'swap') continue
    x.seed = BigInt(line.match(/"seed":(\d+)/)[1]) // exact: some seeds exceed 2^53
    if (onlyPol && x.policy !== onlyPol) continue
    if (n - from >= limit) break
    if (n++ < from) continue
    const [s0, s1] = seats(x), a = decks[s0], b = decks[s1]
    const bp = (byPol[x.policy] ??= { n: 0, ok: 0 })
    bp.n++
    let bad = []
    try {
      const e = new Engine(cards, { opening_bonus_seat: x.bonus, policies: [x.policy, x.policy] })
      const r = e.play_game(a.id, a.list, a.leader, b.id, b.list, b.leader, x.seed)
      if (r.winner !== x.winner) bad.push('winner')
      if (r.score[0] !== x.score[0] || r.score[1] !== x.score[1]) bad.push('score')
      if (r.rounds !== x.rounds) bad.push('rounds')
      if (r.reason !== x.reason) bad.push('reason')
      const cov = Object.fromEntries(['played', 'eligible', 'resolved', 'effective'].map((k) => [k, [...new Set([...r[k][0], ...r[k][1]])].sort()]))
      const covDiff = Object.keys(cov).filter((k) => JSON.stringify(cov[k]) !== JSON.stringify([...x.coverage[k]].sort()))
      if (covDiff.length) bad.push('coverage')
      if (bad.length && shown < show) {
        shown++
        console.log(`MISMATCH pair=${x.pair} pol=${x.policy} seed=${x.seed} ${s0} v ${s1} bonus=${x.bonus}: ${bad.join(',')}`)
        console.log(`  ref  w=${x.winner} s=${x.score} r=${x.rounds} ${x.reason}`)
        console.log(`  mine w=${r.winner} s=${r.score} r=${r.rounds} ${r.reason}`)
        for (const k of covDiff) {
          const A = new Set(cov[k]), B = new Set(x.coverage[k])
          console.log(`  ${k}: extra=${[...A].filter((v) => !B.has(v))} missing=${[...B].filter((v) => !A.has(v))}`)
        }
      }
    } catch (err) {
      bad = ['error']
      if (shown++ < show) console.log(`ERROR pair=${x.pair} pol=${x.policy}: ${err.stack.split('\n').slice(0, 4).join(' | ')}`)
    }
    for (const b2 of bad) fields[b2]++
    if (!bad.length) { ok++; bp.ok++ }
  }
}
console.log(`\n${ok}/${n - from} exact (${((Date.now() - t0) / 1000).toFixed(1)}s)`, fields)
for (const [k, v] of Object.entries(byPol)) console.log(`  ${k.padEnd(16)} ${v.ok}/${v.n}`)
process.exit(ok === n - from ? 0 : 1)
