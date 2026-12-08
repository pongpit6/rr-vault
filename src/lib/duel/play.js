// Crystal Duel: a step-by-step match for the app (one human vs one bot).
// It drives Work's rules engine (model.js) exactly the way model.match() does, one action at a time,
// so a bot's turn is the same as in every balance sim. Only the human side differs: it picks its own
// actions and targets from legal(), may skip an optional follow-up, and may hold its reaction cards.
import { LINEUP, legal, enact, value, rng, manaCurve, draw, endEffects, questStep, standing, verify, player, lanes, attackPower } from './model.js'

export const DECK_BY_ID = Object.fromEntries(LINEUP.map((d) => [d.id, d]))
export const ROUNDS = manaCurve.length
export const WIN_AT = 6
export const LANE_TH = ['ซ้าย', 'กลาง', 'ขวา']

/** bot levels: Normal is Work's bot exactly (the balance numbers come from it); Easy blunders more and never chains;
 *  Hard / Master also look one reply ahead (they try their best few actions and assume the opponent answers well) */
export const LEVELS = {
  1: { id: 1, name: 'ง่าย', noise: 5, follow: false },
  2: { id: 2, name: 'ปกติ', noise: 0.5, follow: true },
  3: { id: 3, name: 'ยาก', noise: 0.3, follow: true, look: 4, replies: 10, w: 4 },
  4: { id: 4, name: 'มาสเตอร์', noise: 0.15, follow: true, look: 5, replies: 12, w: 4 },
}

/** board value for `p` (used only by the Hard/Master lookahead) */
export function boardValue(p, q, roundsLeft) {
  let v = (p.score - q.score) * 6 + (standing(p, q) - standing(q, p)) * (2 + Math.min(roundsLeft, 3))
  for (const i of lanes) {
    const x = p.board[i], y = q.board[i]
    if (x) v += 0.55 * attackPower(p, q, i) + 0.35 * x.hp + 0.25 * x.shield + (x.item ? 0.6 : 0)
    if (y) v -= 0.55 * attackPower(q, p, i) + 0.35 * y.hp + 0.25 * y.shield + (y.item ? 0.6 : 0)
  }
  v += 0.45 * (p.hand.length - q.hand.length) + (p.quest ? 1 : 0) - (q.quest ? 1 : 0)
  return v
}
const twin = (p, q) => { const [a, b] = structuredClone([p, q]); return [a, b] }
function lookahead(p, q, a, L, roundsLeft) {
  const [p1, q1] = twin(p, q)
  if (a.kind !== 'pass') enact(p1, q1, a, { owner: p1, reacted: false })
  const replies = legal(q1, p1, null).map((b) => [b, value(q1, p1, b, 0)]).sort((x, y) => y[1] - x[1]).slice(0, L.replies)
  let worst = Infinity
  for (const [b] of replies) {
    const [q2, p2] = twin(q1, p1)
    if (b.kind !== 'pass') enact(q2, p2, b, { owner: q2, reacted: false })
    worst = Math.min(worst, boardValue(p2, q2, roundsLeft))
  }
  return worst === Infinity ? boardValue(p1, q1, roundsLeft) : worst
}

/** Work's choose() with the noise as a parameter (level 2 = the same numbers and RNG calls as choose()) */
export function botChoose(p, q, random, style, follow, level = 2) {
  const L = LEVELS[level] ?? LEVELS[2]
  if (follow && !L.follow) return null
  let move = null, best = follow ? 0.37 : -Infinity
  const scored = []
  for (const a of legal(p, q, follow)) {
    const score = value(p, q, a, style) + (random() - 0.5) * L.noise
    scored.push([a, score])
    if (score > best) { move = a; best = score }
  }
  if (!L.look || follow || scored.length < 2) return move
  const roundsLeft = ROUNDS - p.round
  const top = scored.sort((x, y) => y[1] - x[1]).slice(0, L.look)
  let pick = null, bestV = -Infinity
  for (const [a, s] of top) {
    const v = s + L.w * lookahead(p, q, a, L, roundsLeft)
    if (v > bestV) { bestV = v; pick = a }
  }
  return pick
}

/**
 * New match. Side 0 is the human. `start` 0 = the human acts first in round 1 (then it alternates by round, as in match()).
 * The same seeds as match(): deck shuffles use seed^0x357215 / seed^0x1bc0197, the bot's choices seed^0xbb32e43.
 */
export function newDuel({ me, foe, seed = (Math.random() * 2 ** 31) | 0, start = seed & 1, level = 2, style = 0 }) {
  const a = DECK_BY_ID[me] ?? me, b = DECK_BY_ID[foe] ?? foe
  const g = {
    p: [player(a, rng(seed ^ 0x357215)), player(b, rng(seed ^ 0x1bc0197))],
    botRng: rng(seed ^ 0xbb32e43), seed, start, level, style,
    decks: [a.id, b.id], round: 0, side: start, passes: 0, actions: 0,
    follow: null, step: 0, ctx: null, winner: null, over: false, log: [], seq: 0,
  }
  g.p[0].human = true
  beginRound(g, 1)
  return g
}

function beginRound(g, round) {
  g.round = round
  for (const side of [0, 1]) {
    const own = g.p[side], opp = g.p[1 - side]
    own.round = round; own.mana = manaCurve[round - 1]; own.discount = 0
    for (const x of own.board) if (x) Object.assign(x, { ready: true, shield: 0, buff: 0, used: new Set() })
    if (round > 1) draw(own, opp, 1, false)
  }
  g.side = (g.start + round - 1) % 2; g.passes = 0; g.actions = 0; g.follow = null; g.step = 0
  say(g, { type: 'round', round })
}

function say(g, e) { g.log.push({ ...e, n: ++g.seq }); if (g.log.length > 60) g.log.shift() }

/** what the human may do now ([] when it is not the human's turn) */
export function options(g) {
  if (g.over || g.side !== 0) return []
  return legal(g.p[0], g.p[1], g.follow)
}

/** one action by whoever's turn it is (side 0 needs `a` from options()); returns the action taken */
function doAction(g, a) {
  const side = g.side, own = g.p[side], opp = g.p[1 - side]
  if (!g.follow) {
    if (++g.actions > 110) throw new Error('duel: round action cap')
    g.passes = a.kind === 'pass' ? g.passes + 1 : 0
    g.ctx = { owner: own, reacted: false }; g.step = 0
  }
  const before = snap(g)
  const next = a.kind === 'pass' ? undefined : enact(own, opp, a, g.ctx)
  if (g.step === 2) own.events.triple = (own.events.triple ?? 0) + 1
  say(g, { type: 'act', side, round: g.round, step: g.step, a, diff: diffOf(before, snap(g)) })
  if (next && g.step < 2) { g.follow = next; g.step++ } else endTurn(g)
  return a
}

/** human: take an option from options(g) */
export function act(g, a) {
  if (g.over || g.side !== 0) return null
  const ok = options(g).find((o) => same(o, a))
  if (!ok) return null
  return doAction(g, ok)
}

/** human: decline the optional follow-up a card granted */
export function skipFollow(g) {
  if (g.over || g.side !== 0 || !g.follow) return
  endTurn(g)
}

/** bot: one action (or the end of its chain); call again while botTurn(g) */
export const botTurn = (g) => !g.over && g.side === 1
export function botStep(g) {
  if (!botTurn(g)) return null
  const own = g.p[1], opp = g.p[0]
  const a = botChoose(own, opp, g.botRng, g.style, g.follow, g.level)
  if (!a) { endTurn(g); return null } // a follow-up the bot declines (choose() returned null)
  return doAction(g, a)
}

function endTurn(g) {
  g.follow = null; g.step = 0; g.ctx = null
  // a human follow-up with no legal option ends like a bot's (choose() → null); same for the bot
  g.side = 1 - g.side
  if (g.passes >= 2) endRound(g)
}

function endRound(g) {
  const p = g.p
  for (const side of [0, 1]) endEffects(p[side], p[1 - side])
  for (const side of [0, 1]) if (p[side].board[1] && !p[1 - side].board[1]) questStep(p[side], p[1 - side], 'centerQuest')
  const got = [0, 0]
  for (const side of [0, 1]) {
    const own = p[side], opp = p[1 - side]
    if (g.round > 1) { got[side] = standing(own, opp); own.score += got[side] }
    verify(own)
  }
  say(g, { type: 'score', round: g.round, got, score: p.map((x) => x.score) })
  if (g.round === ROUNDS || (Math.max(p[0].score, p[1].score) >= WIN_AT && p[0].score !== p[1].score)) {
    g.over = true
    g.winner = p[0].score === p[1].score ? -1 : p[0].score > p[1].score ? 0 : 1
    say(g, { type: 'end', winner: g.winner, score: p.map((x) => x.score) })
    return
  }
  beginRound(g, g.round + 1)
}

/** after an action, skip a human follow-up that has nothing legal (the engine would end it too) */
export function settle(g) {
  if (!g.over && g.side === 0 && g.follow && !options(g).length) endTurn(g)
  return g
}

const same = (o, a) => o.kind === a.kind && (o.id ?? null) === (a.id ?? null) && (o.i ?? null) === (a.i ?? null) && (o.j ?? null) === (a.j ?? null) && (o.from ?? null) === (a.from ?? null)

// --- small before/after diff so the screen can float numbers over units ---
function snap(g) {
  return g.p.map((p) => ({ board: p.board.map((x) => x && { id: x.id, hp: x.hp, shield: x.shield }), score: p.score, hand: p.hand.length, grave: p.grave.length }))
}
function diffOf(a, b) {
  const out = []
  for (const s of [0, 1]) for (const i of lanes) {
    const x = a[s].board[i], y = b[s].board[i]
    if (x && !y) out.push({ s, i, kind: 'dead', id: x.id })
    else if (x && y && x.id === y.id && y.hp !== x.hp) out.push({ s, i, kind: 'hp', n: y.hp - x.hp })
    else if (!x && y) out.push({ s, i, kind: 'new', id: y.id })
    else if (x && y && x.id !== y.id) out.push({ s, i, kind: 'new', id: y.id })
    if (x && y && x.id === y.id && y.shield > x.shield) out.push({ s, i, kind: 'shield', n: y.shield })
  }
  return out
}
