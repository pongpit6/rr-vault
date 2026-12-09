// Crystal Duel: a match for the app (one human vs one bot) on Work's R5.1 engine (model.js).
//
// How it stays 1:1 with Work's model: we never re-implement the turn loop. Every update re-runs
// model.match() from the first card with the same seeds, answering the questions the model asks its
// controls (mulligan, each action, reactions, forced discards) from the human's recorded answers.
// The bot side answers BOT, which runs Work's own bot code. When the model asks the human something
// new, or the bot is about to act and the screen wants to show it one step at a time, we stop the run
// by throwing, and the live state at that moment is what the screen draws. A full match takes a few
// milliseconds, so replaying from the start on each step is cheap and can never drift from the rules.
import { LINEUP, BOT, match, lanes, card, maxHp, attackPower, staticSpecs, activeSpec, gear, manaCurve, value, enact, standing } from './model.js'

export const DECK_BY_ID = Object.fromEntries(LINEUP.map((d) => [d.id, d]))
export const ROUNDS = manaCurve.length
export const WIN_AT = 6
export const LANE_TH = ['ซ้าย', 'กลาง', 'ขวา']

/** bot levels. Normal is Work's bot exactly (the balance numbers come from it). Easy adds a lot of random noise and
 *  skips combos; Hard / Master add a look at the board each option leaves (tests/duel-levels.mjs measures them). */
export const LEVELS = {
  1: { id: 1, name: 'ง่าย', noise: 5, follow: false },
  2: { id: 2, name: 'ปกติ', noise: null, follow: true },
  3: { id: 3, name: 'ยาก', noise: null, follow: true, w: 0.6 },
  4: { id: 4, name: 'มาสเตอร์', noise: null, follow: true, w: 1 },
}

class Stop { constructor(need) { this.need = need } }

/** board value for p (Hard / Master look at the board each option leaves) */
export function boardValue(p, q) {
  const left = ROUNDS - p.round
  let v = (p.score - q.score) * 6 + (standing(p, q) - standing(q, p)) * (2 + Math.min(left, 3))
  for (const i of lanes) {
    const x = p.board[i], y = q.board[i]
    if (x) v += 0.55 * attackPower(p, q, i) + 0.35 * x.hp + 0.25 * x.shield + 0.6 * gear(x).length
    if (y) v -= 0.55 * attackPower(q, p, i) + 0.35 * y.hp + 0.25 * y.shield + 0.6 * gear(y).length
  }
  return v + 0.45 * (p.hand.length - q.hand.length) + (p.quest ? 1 : 0) - (q.quest ? 1 : 0)
}
const strip = (p) => { const { shuffle, chooseDiscard, chooseAlly, ...rest } = p; return rest }
function twin(p, q) {
  const [a, b] = structuredClone([strip(p), strip(q)])
  a.shuffle = b.shuffle = (cards) => [...cards] // lookahead only: never touch the real deck RNG
  return [a, b]
}
/** Hard / Master: Work's action score + how much better the board looks right after the action */
export function lookChoice(p, q, info, w) {
  const base = boardValue(p, q)
  let best = -Infinity, pick = info.follow ? null : 0
  for (const [k, a] of info.options.entries()) {
    let after = base
    if (a.kind !== 'pass') {
      try { const [p1, q1] = twin(p, q); enact(p1, q1, a, { owner: p1, reacted: false }); after = boardValue(p1, q1) } catch { continue }
    }
    const sc = value(p, q, a, 0) + w * (after - base)
    if (sc > best) { best = sc; pick = k }
  }
  if (info.follow && best < 0.37) return null
  return pick
}

/** the bot's answer to "what now?" for a level (p, q = the bot's side and its opponent, live state) */
export function botAnswer(level, info, p, q) {
  const L = LEVELS[level] ?? LEVELS[2]
  if (info.follow && !L.follow) return null
  if (L.w && p) return lookChoice(p, q, info, L.w)
  return L.noise == null ? BOT : { noise: L.noise }
}

/**
 * New match. Side 0 is the human. start 0 = the human plays first in round 1 (then it alternates by round).
 * Seeds are model.match()'s: deck shuffles seed^0x357215 / seed^0x1bc0197, bot choices seed^0xbb32e43.
 */
export function newDuel({ me, foe, seed = (Math.random() * 2 ** 31) | 0, start = seed & 1, level = 2, style = 0 }) {
  const a = DECK_BY_ID[me] ?? me, b = DECK_BY_ID[foe] ?? foe
  const g = { a, b, decks: [a.id, b.id], seed, start, level, style, answers: [], credits: 0, p: null, log: [] }
  return run(g)
}

/** re-run the match up to the next question for the human, the next bot action, or the end */
function run(g) {
  let state = null, cursor = 0, botActs = 0
  const log = [], seq = { n: 0 }
  const say = (e) => { const o = { ...e, n: ++seq.n }; log.push(o); return o }
  let lastAct = null, units = null
  const closeAct = () => {
    if (!lastAct || !state) return
    lastAct.diff = diffOf(lastAct.before, snap(state.p)); delete lastAct.before
    if (units) noteGains(units, lastAct.a, lastAct.side, state.p); units = null; lastAct = null
  }
  const take = (kind) => {
    const x = g.answers[cursor]
    if (!x) return undefined
    if (x.kind !== kind) throw new Error(`duel: replay expected ${kind}, got ${x.kind}`)
    cursor++
    return x.v
  }
  const live = { round: 0, side: null, mana: 0, follow: null, step: 0, turnSteps: 0 }
  const controls = {
    onState: (s) => { state = s },
    mulligan: [(hand) => { const v = take('mulligan'); if (v === undefined) throw new Stop({ kind: 'mulligan', hand }); return v }],
    actionChoice: (side, info) => {
      closeAct()
      live.follow = info.follow; live.mana = info.mana
      if (side === 1) {
        if (botActs >= g.credits) throw new Stop(null) // pause before each bot decision so the screen can show it
        botActs++
        return botAnswer(g.level, info, state.p[1], state.p[0])
      }
      const v = take('action')
      if (v === undefined) throw new Stop({ kind: 'action', ...info })
      return v
    },
    reactionChoice: (side, view) => {
      if (side === 1) return BOT
      const v = take('reaction')
      if (v === undefined) throw new Stop({ kind: 'reaction', ...view })
      return v
    },
    allyChoice: (side, lanes, id) => {
      if (side === 1) return BOT
      const v = take('ally')
      if (v === undefined) throw new Stop({ kind: 'ally', lanes, id })
      return v
    },
    discardChoice: (side, hand) => {
      if (side === 1) return BOT
      const v = take('discard')
      if (v === undefined) throw new Stop({ kind: 'discard', hand })
      return v
    },
  }
  const observe = (e) => {
    if (e.type !== 'reaction') closeAct()
    if (e.type === 'setup') say({ type: 'setup', start: e.start, mulligans: e.mulligans })
    if (e.type === 'turnStart') {
      if (e.side === (g.start + e.round - 1) % 2) {
        // a new round: temporary buffs and shields were cleared, so are their notes
        for (const p of state.p) for (const x of p.board) if (x?._notes) x._notes = x._notes.filter((z) => z.k === 'hp' || z.k === 'str')
        say({ type: 'round', round: e.round })
      }
      Object.assign(live, { round: e.round, side: e.side, mana: e.mana, follow: null, step: 0, turnSteps: 0 })
      say({ type: 'turn', round: e.round, side: e.side, drawn: e.drawn, mana: e.mana })
    }
    if (e.type === 'action') {
      live.step = e.step; live.turnSteps++
      lastAct = say({ type: 'act', side: e.side, round: e.round, step: e.step, a: e.action })
      lastAct.before = snap(state.p); units = noteSnap(state.p)
    }
    if (e.type === 'reaction') say({ type: 'react', side: e.side, id: e.choice, lane: e.lane, damage: e.damage })
    if (e.type === 'turnEnd') say({ type: 'turnEnd', round: e.round, side: e.side, steps: e.steps })
    if (e.type === 'round') say({ type: 'score', round: e.round, got: e.points, score: e.score })
    if (e.type === 'comebackDraw') say({ type: 'comeback', round: e.round, side: e.side })
  }
  let need = null, result = null
  try {
    result = match(g.a, g.b, g.seed, g.start, [g.style, g.style], observe, null, controls)
  } catch (err) {
    if (!(err instanceof Stop)) throw err
    need = err.need
  }
  closeAct()
  g.need = need
  g.over = Boolean(result)
  g.p = (result ?? state)?.p ?? null
  g.round = live.round
  g.side = g.over ? null : live.side ?? null
  g.mana = live.mana
  g.follow = need?.kind === 'action' ? need.follow : null
  g.step = live.step
  g.winner = result ? result.winner : null
  g.reason = result?.reason ?? null
  if (result) say({ type: 'end', winner: result.winner, reason: result.reason, score: result.p.map((x) => x.score) })
  g.log = log
  return g
}

/** what the human may choose now ([] unless the model is waiting for the human's action) */
export function options(g) { return g.need?.kind === 'action' ? g.need.options : [] }

const same = (o, a) => o.kind === a.kind && (o.id ?? null) === (a.id ?? null) && (o.i ?? null) === (a.i ?? null) &&
  (o.j ?? null) === (a.j ?? null) && (o.from ?? null) === (a.from ?? null) && (o.mode ?? null) === (a.mode ?? null)

/** human: take an option (from options(g)); a "pass" option = end turn */
export function act(g, a) {
  const i = options(g).findIndex((o) => same(o, a))
  if (i < 0) return null
  g.answers.push({ kind: 'action', v: i })
  run(g)
  return a
}
/** human: decline an optional follow-up (combo) and keep playing the turn */
export function skipFollow(g) {
  if (g.need?.kind !== 'action' || !g.need.follow) return
  g.answers.push({ kind: 'action', v: null }); run(g)
}
/** human: mulligan by hand positions (0–4) */
export function mulligan(g, idx) {
  if (g.need?.kind !== 'mulligan') return
  g.answers.push({ kind: 'mulligan', v: [...new Set(idx)].filter((i) => i >= 0 && i < 5) }); run(g)
}
/** human: answer a reaction window (card id, or null = do not use) */
export function react(g, id) {
  if (g.need?.kind !== 'reaction') return
  g.answers.push({ kind: 'reaction', v: id ?? null }); run(g)
}
/** human: which neighbour gets the entry buff when both lanes beside the new unit hold allies */
export function allyPick(g, lane) {
  if (g.need?.kind !== 'ally' || !g.need.lanes.includes(lane)) return
  g.answers.push({ kind: 'ally', v: lane }); run(g)
}
/** the die rolled before a match (1–6), seeded so a refresh cannot re-roll; odd/even guess decides who picks the start */
export const dieOf = (seed) => ((seed >>> 4) % 6) + 1
/** when the guess is wrong the bot picks: start 1 (bot first) or 0, seeded */
export const botStartPick = (seed) => ((seed >>> 9) & 1)
/** human: the card to discard when an enemy effect makes us discard */
export function discard(g, id) {
  if (g.need?.kind !== 'discard' || !g.need.hand.includes(id)) return
  g.answers.push({ kind: 'discard', v: id }); run(g)
}

/** bot: let it take its next decision; call again while botTurn(g) */
export const botTurn = (g) => !g.over && !g.need
export function botStep(g) { if (!botTurn(g)) return null; g.credits++; run(g); return g }
/** kept for the screen: the engine itself ends a follow-up with nothing legal */
export const settle = (g) => g

// --- small before/after diff so the screen can float numbers over units ---
function snap(P) { return P.map((p) => ({ board: p.board.map((x) => x && { id: x.id, hp: x.hp, shield: x.shield }), score: p.score, hand: p.hand.length, grave: p.grave.length })) }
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

// --- where a unit's temporary buff / shield / extra HP / stacked power came from (the engine keeps totals only) ---
// Display only: nothing in the rules reads _notes.
function noteSnap(P) { return P.flatMap((p) => p.board.filter(Boolean).map((x) => [x, x.buff, x.shield, x.extraHp ?? 0, x.strength ?? 0])) }
function noteGains(units, a, side, P) {
  const from = a.kind === 'card' ? a.id : a.kind === 'attack' || a.kind === 'move' ? P[side].board[a.kind === 'move' ? a.j : a.i]?.id ?? null : null
  for (const [x, buff, shield, hp, str] of units) {
    const add = (k, n) => { if (n > 0) x._notes = [...(x._notes || []), { k, n, from, side }] }
    add('buff', x.buff - buff); add('shield', x.shield - shield); add('hp', (x.extraHp ?? 0) - hp); add('str', (x.strength ?? 0) - str)
  }
}

/**
 * A unit's attack and HP split into parts: the same sums as the engine's attackPower() / maxHp()
 * (tests/check-duel.mjs checks the totals on every unit of many games). from = the card id the part comes from.
 */
export function statParts(g, side, lane) {
  const p = g.p[side], q = g.p[1 - side], x = p.board[lane]
  if (!x) return null
  const c = card(x.id), e = c.ability, gs = gear(x), fld = p.field?.lane === lane ? p.field.id : null, fe = fld ? card(fld).ability : null
  const atk = [{ n: c.atk, kind: 'base', from: x.id }]
  const put = (n, kind, from) => { if (n) atk.push({ n, kind, from }) }
  let left = x.buff
  for (const nt of (x._notes || []).filter((z) => z.k === 'buff')) { const n = Math.min(nt.n, left); put(n, 'round', nt.from); left -= n }
  put(left, 'round', null)
  let st = x.strength ?? 0
  for (const nt of (x._notes || []).filter((z) => z.k === 'str')) { const n = Math.min(nt.n, st); put(n, 'stack', nt.from); st -= n }
  put(st, 'stack', null)
  for (const id of gs) if (card(id).ability === 'power2') put(2, 'item', id)
  if (e === 'middlePower' && lane === 1) put(1, 'self', x.id)
  if (e === 'armorCenter' && lane === 1) put(c.centerGuardPower ?? 0, 'self', x.id)
  if (e === 'pack') { const mate = p.board.find((y) => y && y !== x && card(y.id).family === c.family); if (mate) put(1, 'ally', mate.id) }
  if (q.board[lane]) put({ contested1: 1, contested2: 2 }[fe] ?? 0, 'field', fld)
  if (q.board[lane] && x.id.endsWith('_glow') && fe === 'millTower') put(card(fld).glowContestPower ?? 0, 'field', fld)
  if (q.board[lane] && fe === 'forgeGym' && gs.some((id) => card(id).category === 'อุปกรณ์')) put(card(fld).gymPower ?? 2, 'field', fld)
  if (e === 'petGuard' && gs.some((id) => card(id).category === 'สัตว์เลี้ยง')) put(c.petPower ?? 0, 'self', x.id)
  for (const id of staticSpecs(p, q, x, lane, 'buff')) put(activeSpec(id).n, id === x.id ? 'self' : gs.includes(id) ? 'item' : 'field', id)
  const hp = [{ n: c.hp, kind: 'base', from: x.id }]
  for (const id of gs) { const n = (card(id).ability === 'hp2' ? 2 : 0) + (card(id).petHp ?? 0); if (n) hp.push({ n, kind: 'item', from: id }) }
  let extra = x.extraHp ?? 0
  for (const nt of (x._notes || []).filter((z) => z.k === 'hp')) { const n = Math.min(nt.n, extra); if (n) hp.push({ n, kind: 'perm', from: nt.from }); extra -= n }
  if (extra) hp.push({ n: extra, kind: 'perm', from: null })
  const shield = (x._notes || []).filter((z) => z.k === 'shield').map((z) => ({ n: z.n, kind: 'round', from: z.from }))
  return { atk, atkTotal: attackPower(p, q, lane), hp, hpMax: maxHp(x), hpNow: x.hp, shield: x.shield, shieldParts: shield,
    ready: x.ready && !x.attacked, attacked: Boolean(x.attacked), moved: Boolean(x.moved), frozen: x.freeze >= p.round, poison: x.poison ?? 0, gear: gs, item: gs[0] ?? null }
}
export const _run = run // tests
