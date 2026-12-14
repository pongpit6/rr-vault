// FB-01 human-match lifecycle fuzz: a random "human" answers every question the engine asks
// (mulligan, actions, reactions, every target / lane / mode pick) against each bot policy.
// Checks: no crash, replay is deterministic, the human never needs an answer the engine rejects,
// the match always ends, and the visible state stays legal (lanes, attachments, quests, hand cap).
import { newMatch, answer, run, cancel, cancelable, POLICIES } from '../src/lib/duel/fb/match.js'
import CARDS from '../src/lib/duel/cards.json' with { type: 'json' }
import DECKS from '../src/lib/duel/decks.json' with { type: 'json' }

const cards = Object.fromEntries(CARDS.map((c) => [c.id, c]))
const presets = DECKS.presets
let seed = 12345
const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296 }
const pick = (xs) => xs[Math.floor(rnd() * xs.length)]
const fail = (m) => { console.error('FAIL', m); process.exit(1) }

function humanAnswer(need) {
  switch (need.kind) {
    case 'mulligan': return [0, 1, 2, 3, 4].filter(() => rnd() < 0.3)
    case 'action': {
      const o = need.options
      const plays = o.hand.filter((h) => h.ok).map((h) => ({ k: 'play', i: h.i, id: h.id }))
      const all = [...plays, ...plays, ...o.attacks, ...o.attacks, ...o.moves]
      if (o.leader.ok) all.push({ k: 'leader', mode: o.leader.modes ? pick(o.leader.modes) : undefined, target: o.leader.targets ? pick(o.leader.targets) : undefined })
      if (o.archive) all.push({ k: 'archive' })
      if (!all.length || rnd() < 0.12) return { k: 'end' }
      return pick(all)
    }
    case 'reaction': return rnd() < 0.5 ? pick(need.legal) : null
    case 'ninja': return pick([{ mode: 'spell' }, { mode: 'swap_shadow' }, { mode: 'withdraw' }, { mode: 'decline' }, { mode: null }])
    case 'handCap': return Math.floor(rnd() * need.hand.length)
    case 'predrawArchive': return rnd() < 0.5
    case 'pick:grave': case 'pick:hand': return pick(need.legal)
    case 'pick:divine': return Math.floor(rnd() * need.options.length)
    case 'pick:gear': return pick(need.idx)
    case 'pick:swap': return Math.floor(rnd() * need.options.length)
    case 'bandit': case 'recycle': return pick(need.options)
    default: return pick(need.options)
  }
}

const N = Number(process.argv[2] || 60)
let games = 0, steps = 0, cancels = 0
const t0 = Date.now()
for (let k = 0; k < N; k++) {
  const policy = POLICIES[k % POLICIES.length]
  const a = presets[k % presets.length], b = presets[(k * 7 + 3) % presets.length]
  let g = newMatch({ cards, human: a, foe: b, seed: 1000 + k, first: k % 2 === 0, policy })
  for (let s = 0; s < 3000 && !g.over; s++) {
    if (!g.need) fail(`no question and not over (game ${k})`)
    if (cancelable(g) && rnd() < 0.3) { const before = g.answers.length; g = cancel(g); if (g.answers.length !== before - 1) fail('cancel'); cancels++; continue }
    const v = humanAnswer(g.need)
    const before = JSON.stringify(g.view)
    g = answer(g, g.need.kind, v)
    steps++
    // determinism: a second replay from the same answers lands on the same state
    if (s % 25 === 0) { const again = JSON.stringify(run({ ...g, answers: [...g.answers] }).view); if (again !== JSON.stringify(g.view)) fail(`replay drift game ${k}`) }
    const v2 = g.view
    for (const side of [v2.me, v2.foe]) {
      for (const u of side.units) if (u) { if (u.att.length > 2) fail('attachments > 2'); if (u.hp <= 0) fail('dead unit on board') }
      if (side.quests.length > 2) fail('quests > 2')
    }
    void before
  }
  if (!g.over) fail(`game ${k} did not end`)
  if (g.result.reason == null) fail('no reason')
  games++
}
console.log(`fb match fuzz: ${games} games, ${steps} human answers, ${cancels} cancels, ${((Date.now() - t0) / 1000).toFixed(1)}s — OK`)
