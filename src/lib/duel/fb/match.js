// Crystal Duel FB-01 match for the app: one human seat vs one bot seat on the FB-01 engine (engine.js).
//
// Same idea as before: never keep a live engine between clicks. Every update replays the whole match
// from the seed with the human's recorded answers; the engine stops (by throwing) at the first question
// it has no answer for, and that moment is what the screen draws. A match replays in a few ms.
// Bots use the reference policies unchanged; the human answers every pick the engine would ask a bot.
import { Engine, MANA_CURVE, HAND_CAP, MAX_ROUNDS, PERSISTENT_ATK_CAP, POLICIES } from './engine.js'

export { MANA_CURVE, HAND_CAP, MAX_ROUNDS, POLICIES }
export const WIN_AT = 5
export const LANE_TH = ['ซ้าย', 'กลาง', 'ขวา']
/** bot levels shown to players (owner's choice); every one of the 7 reference policies is still selectable */
export const LEVELS = {
  1: { id: 1, name: 'ง่าย', policy: 'legacy' },
  2: { id: 2, name: 'ปกติ', policy: 'advanced_b1' },
  3: { id: 3, name: 'ยาก', policy: 'advanced_b2' },
  4: { id: 4, name: 'มาสเตอร์', policy: 'advanced_b3_3' },
}
export const POLICY_TH = {
  legacy: 'Legacy — ลงการ์ดตามลำดับความสำคัญเดิม',
  advanced_b1: 'B1 — ประเมินการตอบโต้ + เก็บมานาไว้ตอบโต้',
  advanced_b2: 'B2 — B1 + จัดอันดับเป้าหมาย สนาม และของติดตัว',
  advanced_b3_1: 'B3.1 — B2 + วางแผนภารกิจและการย้าย',
  advanced_b3_2: 'B3.2 — ทดลองประเมินการต่อสู้ (สำหรับทดสอบ)',
  advanced_b3_2r: 'B3.2R — B3.1 + ปรับการโจมตีแบบระวัง',
  advanced_b3_3: 'B3.3 — วางแผนสองจังหวะ (ส่วนลด+ลงการ์ด ฯลฯ)',
}

class Stop { constructor(need) { this.need = need } }

/**
 * New match. human = { id, name, list[20], leader }, foe likewise. first = true → the human is seat 0
 * (acts first in odd rounds and has the round-1 +1 mana); false → seat 1. policy = foe's bot policy.
 */
export function newMatch({ cards, human, foe, seed = (Math.random() * 2 ** 31) | 0, first = true, policy = 'legacy' }) {
  if (!POLICIES.includes(policy)) policy = 'legacy'
  const g = { cards, human, foe, seed, seat: first ? 0 : 1, policy, answers: [], shown: 0 }
  return run(g)
}

/** replay up to the next human question or the end */
export function run(g) {
  const H = g.seat
  let cursor = 0
  const events = []
  let e = null, turn = null // whose action phase it is (the engine clears its own marker when a Stop unwinds)
  const take = (kind) => {
    const x = g.answers[cursor]
    if (!x) return undefined
    if (x.kind !== kind) throw new Error(`duel: replay expected ${kind}, got ${x.kind}`)
    cursor++
    return x.v
  }
  const hooks = {
    isHuman: (pid) => pid === H,
    ask(kind, pid, payload, bot) {
      if (pid !== H) return undefined
      let v = take(kind)
      // "use reactions automatically": record the reference pick as the human's answer (replays stay identical)
      if (v === undefined && kind === 'reaction' && g.autoReact) { v = typeof bot === 'function' ? bot() : bot; g.answers.push({ kind, v }); cursor++ }
      if (v === undefined) throw new Stop({ ...payload, what: payload?.kind, kind })
      return v
    },
    humanTurn(eng, p, opp) {
      for (let guard = 0; guard < 200; guard++) {
        if (eng._resolve_deck_out_winner() != null) return
        const v = take('action')
        if (v === undefined) throw new Stop({ kind: 'action', options: legalActions(eng, p, opp) })
        if (v.k === 'end') return
        doAction(eng, p, opp, v)
      }
    },
    event(ev) {
      if (ev.type === 'turnStart') turn = ev.pid
      const snap = snapshot(e, H); snap.active = turn
      // a leader's own event comes last in the engine; the screen wants it first (scene, then what it does), with the table as it was before
      if (ev.type === 'leader' && leadAt != null && leadAt > 0 && leadAt <= events.length) {
        events.splice(leadAt, 0, { ...ev, snap: events[leadAt - 1].snap }); events.push({ type: 'leaderEnd', side: ev.side, card: ev.card, snap })
        for (let i = leadAt; i < events.length; i++) events[i].seq = i
      } else events.push({ ...ev, seq: events.length, snap })
      if (ev.type === 'turnEnd' || ev.type === 'end') turn = null
    },
  }
  let leadAt = null // how many events there were when the leader was called
  e = new Engine(g.cards, { opening_bonus_seat: 0, policies: H === 0 ? ['legacy', g.policy] : [g.policy, 'legacy'], hooks })
  for (const k of ['_maybe_use_leader', '_use_grad_doctor']) { const f = e[k].bind(e); e[k] = (...a) => { const was = leadAt; if (was == null) leadAt = events.length; try { return f(...a) } finally { leadAt = was } } }
  const [s0, s1] = H === 0 ? [g.human, g.foe] : [g.foe, g.human]
  let need = null, result = null
  try {
    result = e.play_game(s0.id, s0.list, s0.leader, s1.id, s1.list, s1.leader, g.seed)
  } catch (err) {
    if (!(err instanceof Stop)) throw err
    need = err.need
  }
  g.need = need
  g.events = events
  g.over = !!result
  g.result = result && { winner: result.winner, reason: result.reason, score: result.score, rounds: result.rounds, played: [...result.played[H]] }
  g.view = e.players ? snapshot(e, H) : null
  if (g.view) g.view.active = turn
  g.myTurn = need?.kind === 'action'
  g.cursor = cursor
  g._e = e // read-only use by the screen (legality previews); never mutate
  return g
}

/** record a human answer and replay */
export function answer(g, kind, v) {
  if (!g.need || g.need.kind !== kind) return g
  g.answers.push({ kind, v })
  return run(g)
}
/** undo the last answers back to (and including) the last action, while nothing was paid or revealed */
export function cancelable(g) {
  if (!g.need || g.need.kind === 'action' || g.need.kind === 'reaction' || g.need.kind === 'mulligan') return false
  const last = g.answers[g.answers.length - 1]
  if (!last || last.kind !== 'action') return false
  return ['deployLane', 'pick:attach', 'fieldLane'].includes(g.need.kind)
}
export function cancel(g) {
  if (!cancelable(g)) return g
  g.answers.pop()
  return run(g)
}

/* ---------------- human actions ---------------- */
function doAction(e, p, opp, v) {
  const u = v.lane != null ? p.units[v.lane] : null
  if (v.k === 'play') { if (p.hand[v.i]?.id === v.id) e._play_card_from_hand(p, opp, v.i) }
  else if (v.k === 'attack') { if (u) e._attack(p, opp, u) }
  else if (v.k === 'move') { if (u) e._normal_move_unit(p, opp, u, v.to) }
  else if (v.k === 'leader') {
    if (p.leader_card.engine.ability === 'quest2') e._use_grad_doctor(p, v.mode || 'auto')
    else e._maybe_use_leader(p, opp, v.target != null ? p.units[v.target] : null, true)
  } else if (v.k === 'archive') e._use_emergency_archive(p)
}

const why = (ok, reason) => ({ ok, reason: ok ? null : reason })
/** the human's legal actions now; each hand card also gets its real cost and, if it cannot be played, why */
export function legalActions(e, p, opp) {
  const q = (fn) => e.quiet(fn)
  const hand = p.hand.map((c, i) => {
    const t = c.engine.type, cost = e._effective_cost(p, c)
    let r
    if (t === 'reaction') r = why(false, 'ใช้ได้ตอนถูกโจมตี/โดนเอฟเฟกต์เท่านั้น')
    else if (p.mana < cost) r = why(false, `มานาไม่พอ (ต้องใช้ ${cost})`)
    else if (t === 'unit') r = why(p.units.some((x) => x == null), 'ไม่มีเลนว่าง')
    else if (t === 'item') r = why(e.attach_targets(p, c).length > 0, 'ไม่มียูนิตที่ติดได้')
    else if (t === 'field') r = why(e.legal_lanes(p, c).length > 0, 'ไม่มีช่องสนามที่วางได้')
    else if (t === 'quest') r = why(e._quest_allowed(p, c), 'ภารกิจเต็ม 2 ช่องแล้ว')
    else if (t === 'spell' || t === 'resource') r = why(q(() => e._can_play_tactic(p, opp, c)), 'ยังไม่มีเป้าหมาย/เงื่อนไขไม่ครบ')
    else r = why(false, 'เล่นไม่ได้')
    const tax = (t === 'spell' || t === 'resource') && p.tactics_played_this_turn >= 1 ? 1 : 0
    return { k: 'play', i, id: c.id, cost, printed: Math.trunc(Number(c.engine.cost)), tax, off: Math.trunc(Number(c.engine.cost)) + tax - cost, ...r }
  })
  const attacks = [0, 1, 2].filter((l) => { const u = p.units[l]; return u && u.ready && !u.attacked_this_round && opp.units[l] }).map((lane) => ({ k: 'attack', lane }))
  const moves = []
  for (const u of p.units) if (u) for (const to of e._adjacent_lanes(u.lane)) if (e._can_normal_move(p, opp, u, to)) moves.push({ k: 'move', lane: u.lane, to, cost: e._unit_has_free_move(p, opp, u) ? 0 : 1 })
  return { hand, attacks, moves, leader: leaderInfo(e, p, opp), archive: e._can_use_emergency_archive(p), mana: p.mana, discount: p.discount_next, tactics: p.tactics_played_this_turn }
}

/** whether the Leader can be used now, its modes / targets, and why not (same conditions the engine checks) */
export function leaderInfo(e, p, opp) {
  const lc = p.leader_card, eng = lc.engine, ab = eng.ability, cost = Math.trunc(Number(eng.cost))
  const base = { id: lc.id, cost, used: p.leader_used, ok: false, reason: null, targets: null, modes: null }
  if (p.leader_used) return { ...base, reason: 'ใช้ไปแล้ว (ครั้งเดียวต่อเกม)' }
  if (p.mana < cost) return { ...base, reason: `มานาไม่พอ (ต้องใช้ ${cost})` }
  const ok = (extra = {}) => ({ ...base, ok: true, ...extra })
  const no = (reason) => ({ ...base, reason })
  const q = (fn) => e.quiet(fn)
  switch (ab) {
    case 'quest2': {
      const modes = []
      if (e._can_use_grad_doctor_archive(p)) modes.push('archive')
      if (e._active_quest_count(p) > 0) modes.push('quest')
      return modes.length ? ok({ modes }) : no('ต้องมีภารกิจที่ทำอยู่ หรือเข้าเงื่อนไขคืนสุสาน')
    }
    case 'scholarStudy': return p.spells_played_ge2 >= Math.trunc(Number(eng.scholarMinPlays ?? 1)) ? ok() : no('ต้องใช้เวทมานา 2+ ก่อน')
    case 'draw2': return p.hand.length <= 5 ? ok() : no('มือต้องไม่เกิน 5 ใบ')
    case 'discount': return p.hand.some((c) => c.mana >= 4) ? ok() : no('ต้องมีการ์ดมานา 4+ ในมือ')
    case 'hit2': {
      const t = q(() => e._pick_best_enemy(opp, 2))
      return t && (opp.units.some((u) => u && u.hp <= 2) || e.round_num >= 4) ? ok() : no(e.round_num < 4 ? 'ก่อนรอบ 4 ต้องมีศัตรู HP ≤ 2' : 'ไม่มีศัตรู')
    }
    case 'heal3': return p.units.some((u) => u && u.max_hp - u.hp >= 2) ? ok() : no('ต้องมีพวกที่เสีย HP อย่างน้อย 2')
    case 'buff3': case 'forgeCover': case 'hunterCover': case 'glowCover': {
      const ts = e.leader_targets(p, opp).map((u) => u.lane)
      return ts.length ? ok({ targets: ts }) : no({ buff3: 'ต้องมียูนิตพร้อมโจมตีที่มีศัตรูตรงข้าม', forgeCover: 'ต้องมียูนิตที่ใส่อุปกรณ์', hunterCover: 'ต้องมียูนิตที่มีสัตว์เลี้ยง', glowCover: 'ต้องมียูนิตเรืองแสง' }[ab])
    }
    case 'rise': return e._can_revive_from_grave(p, Math.trunc(Number(eng.reviveCap ?? 2))) ? ok() : no('ไม่มียูนิตในสุสานที่ชุบได้/ไม่มีเลนว่าง')
    case 'rangerMove': case 'nomadMove': {
      const can = p.units.some((u) => u && !e._is_frozen(u) && (ab !== 'rangerMove' || Math.trunc(Number(u.eng.cost)) <= 2) && e._adjacent_lanes(u.lane).some((l) => p.units[l] == null))
      return can ? ok() : no('ไม่มียูนิตที่ย้ายได้')
    }
    case 'generic': {
      const sp = eng.spec
      if (!sp) return no('ไม่มีความสามารถ')
      const c1 = q(() => e._check_conditions(p, opp, sp.conditions || [], null, null, sp.target ?? null))
      const c2 = q(() => e._has_valid_spec_target(p, opp, sp, null, null, false))
      return c1 && c2 ? ok() : no('ยังไม่เข้าเงื่อนไข/ไม่มีเป้าหมาย')
    }
    default: return no('ใช้ไม่ได้')
  }
}

/* ---------------- what the screen draws ---------------- */
function unitView(e, p, opp, u) {
  const parts = e._collect_static_atk_contributors(p, opp, u)
  const armor = e._collect_static_armor_contributors(p, opp, u)
  return {
    uid: u.uid, id: u.card.id, lane: u.lane, hp: u.hp, max: u.max_hp, atk: e._get_unit_atk(p, opp, u),
    atkParts: [
      { n: u.base_atk, kind: 'base', from: u.card.id },
      ...(u.persistent_atk ? [{ n: Math.min(PERSISTENT_ATK_CAP, u.persistent_atk), kind: 'stack', from: null }] : []),
      ...(u.temp_atk ? [{ n: u.temp_atk, kind: 'round', from: null }] : []),
      ...parts.map(([from, n]) => ({ n, kind: 'aura', from })),
    ],
    armor: armor.length ? Math.max(...armor.map((x) => x[1])) : 0, armorFrom: armor.map((x) => x[0]),
    shield: u.shield, ready: u.ready, attacked: u.attacked_this_round, moved: u.moved_this_round,
    frozen: e._is_frozen(u), frozenUntil: u.frozen_until_round, poison: u.poison,
    freeMove: e._unit_has_free_move(p, opp, u), att: u.attachments.map((a) => a.id),
  }
}
export function snapshot(e, H) {
  if (!e?.players) return null
  const side = (pid) => {
    const p = e.players[pid], opp = e.players[1 - pid], me = pid === H
    return {
      pid, score: p.score, mana: p.mana, discount: p.discount_next, pendingDiscount: e.pending_discount?.[pid] || 0,
      hand: me ? p.hand.map((c) => c.id) : null, handN: p.hand.length, deckN: p.deck.length,
      grave: p.grave.map((c) => c.id), banished: p.banished.map((c) => c.id),
      leader: { id: p.leader_card.id, used: p.leader_used },
      quests: p.quests.filter((q) => !q.completed).map((q) => ({ id: q.card.id, progress: q.progress, target: q.target })),
      units: p.units.map((u) => (u ? unitView(e, p, opp, u) : null)),
      fields: p.fields.map((f) => (f ? f.id : null)),
      ninjaUsed: !!p.ninja_used_this_round, archiveUsed: !!p.emergency_archive_used, millTaken: p.milled_taken_total || 0,
      tactics: p.tactics_played_this_turn,
    }
  }
  return { round: e.round_num, active: e.active_turn_pid, first: e.round_num % 2 ? 0 : 1, me: side(H), foe: side(1 - H), seat: H }
}

/** the die rolled before a match (1–6), seeded so a refresh cannot re-roll */
export const dieOf = (seed) => ((seed >>> 4) % 6) + 1
/** when the guess is wrong the bot picks: true = bot goes first */
export const botGoesFirst = (seed) => ((seed >>> 9) & 1) === 1
