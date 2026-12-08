/**
 * Crystal Duel bots. Level 2 (normal) is the one used to compare with Work's simulator: it scores every legal action by
 * the board it leaves (lanes held, unit strength, cards in hand, score), with a small attack bias and a little noise.
 * 1 easy: noisy, likes cheap plays · 3 hard: also checks the opponent's best reply · 4 master: wider look-ahead.
 */
import { CARD, legalActions, act, clone, lanesHeld, unitPower } from './engine'

/** board evaluation weights (tuned against Work's R3 bot results) */
export const W = { score: 14, lane: 6, power: 0.5, hp: 0.3, att: 0.8, shield: 0.4, ready: 0.3, hand: 1.6, quest: 3, questStep: 1.5, field: 1.2, cmdr: 0.8, clash: 2.5, grave: 0.5, mana: 0.6 }
export function evaluate(st, s) {
  if (st.over) return st.winner === s ? 1000 : st.winner == null ? 0 : -1000
  const o = 1 - s
  let v = (st.score[s] - st.score[o]) * W.score
  v += (lanesHeld(st, s) - lanesHeld(st, o)) * W.lane
  for (const side of [s, o]) {
    const k = side === s ? 1 : -1, P = st.p[side]
    for (const u of P.board) if (u) v += k * (unitPower(st, u) * W.power + u.hp * W.hp + (u.att ? W.att : 0) + (u.shield ? u.shield * W.shield : 0) + (u.ready ? W.ready : 0))
    v += k * Math.min(P.hand.length, 7) * W.hand
    if (P.quest) v += k * (W.quest + P.quest.prog * W.questStep)
    if (P.field) v += k * W.field
    v += k * (P.cmdr.used ? 0 : W.cmdr)
    v -= k * P.mana * W.mana // unspent mana is wasted at the end of the round
    if (W.grave) v += k * Math.min(4, P.grave.filter((id) => CARD[id].type === 'ยูนิต' && CARD[id].mana <= 2).length) * W.grave
  }
  for (let l = 0; l < 3; l++) {
    const a = st.p[s].board[l], b = st.p[o].board[l]
    if (a && b) v += (Math.min(1, unitPower(st, a) / Math.max(1, b.hp)) - Math.min(1, unitPower(st, b) / Math.max(1, a.hp))) * W.clash
  }
  return v
}

const LEVELS = { 1: { noise: 6, bias: 0, look: 0 }, 2: { noise: 0.4, bias: 0, look: 0 }, 3: { noise: 0.2, bias: 0, look: 5 }, 4: { noise: 0.1, bias: 0, look: 9 } }
/** pick an action for the player to move. opts: { level, bias (attack bias, Work used −0.23/0/+0.23), rnd } */
export function botPick(st, { level = 2, bias = 0, rnd = Math.random } = {}) {
  const s = st.turn, L = LEVELS[level] || LEVELS[2]
  const acts = legalActions(st, s)
  if (acts.length === 1) return acts[0]
  const base = evaluate(st, s)
  const scored = acts.map((a) => {
    const c = clone(st); act(c, a)
    let v = evaluate(c, s) - base
    if (a.type === 'attack') v += (bias + L.bias) * 3
    if (a.type === 'pass' || a.type === 'endChain') v += 0.05
    return { a, v: v + rnd() * L.noise, c }
  }).sort((x, y) => y.v - x.v)
  if (L.look) {
    for (const x of scored.slice(0, L.look)) {
      if (x.c.over || x.c.turn === s) continue
      const reply = bestReply(x.c)
      if (reply) { const c2 = clone(x.c); act(c2, reply); x.v = evaluate(c2, s) - base + rnd() * L.noise }
    }
    scored.sort((x, y) => y.v - x.v)
  }
  return scored[0].a
}
function bestReply(st) {
  const s = st.turn, acts = legalActions(st, s); let best = null, bv = -Infinity
  for (const a of acts) { const c = clone(st); act(c, a); const v = evaluate(c, s); if (v > bv) { bv = v; best = a } }
  return best
}
export { CARD }
