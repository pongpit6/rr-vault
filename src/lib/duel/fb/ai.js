// Crystal Duel FB-01 bot policies — a faithful port of the reference advanced_ai*.py modules
// (B1 reserve/reaction, B2 local values, B3.1 quest/move planner, B3.2 combat, B3.2R, B3.3 paired planner),
// with the Approved-A (owner_a_v1) clone changes: no round-1 Leader gate, quest slots via _quest_allowed.
// Pure heuristics over the public board and the bot's own hand; they never read the opponent's hand or deck.
import { maxBy, truthy } from './py.js'
import { Unit } from './engine.js'

const has = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k)
const get = (o, k, d) => (has(o, k) ? o[k] : d)
const intOr = (v, d) => (truthy(v) ? Math.trunc(Number(v)) : d)
const shallow = (o) => Object.assign(Object.create(Object.getPrototypeOf(o)), o)
const round6 = (x) => Number(x.toFixed(6))
const idx = (list, c) => list.findIndex((x) => x === c || x.id === c.id)
const firstActor = (e) => (e.round_num % 2 ? 0 : 1)
const NAMED = ['ninjaChoice', 'splash', 'outerSplash', 'freezeThisRound', 'poisonCombat']

/* ---------------- telemetry helper ---------------- */
export function prevention_outcome(raw, armor, shield, hp) {
  const after = raw > 0 && armor > 0 ? Math.max(1, raw - armor) : raw
  return {
    hp_loss: Math.min(Math.max(0, hp), Math.max(0, after - shield)),
    shield_after: after > 0 && shield > 0 ? 0 : shield,
    armor_used: raw > 0 && armor > 0,
    lethal: after - shield >= hp && hp > 0,
  }
}

/* ---------------- advanced_ai (B1) ---------------- */
export function reaction_value(engine, defender, attacker, target, damage, card, is_combat = false) {
  const e = card.engine
  const cost = Math.trunc(Number(e.cost))
  const draw = Math.trunc(Number(get(e, 'reactionDraw', 0)))
  if (draw > defender.deck.length) return { score: null, reason: 'direct_draw_deck_out', cost }
  let power = Math.trunc(Number(get(e, 'reactionPower', 1)))
  if (defender.score < attacker.score) power = Math.max(power, Math.trunc(Number(get(e, 'behindPrevent', 0))))
  if (target.lane === 1) power = Math.max(power, Math.trunc(Number(get(e, 'centerPrevent', 0))))
  const armor = is_combat ? engine._unit_has_armor(defender, attacker, target) : 0
  const old = prevention_outcome(damage, armor, target.shield, target.hp)
  const nw = prevention_outcome(Math.max(0, damage - power), armor, target.shield, target.hp)
  const saved = old.lethal && !nw.lethal
  const hp_saved = old.hp_loss - nw.hp_loss
  const shield_saved = nw.shield_after - old.shield_after
  const armor_saved = old.armor_used && !nw.armor_used
  const survives = !nw.lethal
  const post_hp = target.hp - nw.hp_loss
  const heal = survives ? Math.min(Math.max(0, target.max_hp - post_hp), Math.trunc(Number(get(e, 'reactionHeal', 0)))) : 0
  const cleanse = !!(survives && target.poison && truthy(e.reactionCleanse))
  const retained = Math.min(draw, Math.max(0, 8 - (defender.hand.length - 1)))
  const buff = Math.trunc(Number(get(e, 'reactionBuff', 0)))
  const ping = Math.trunc(Number(get(e, 'reactionPing', 0)))
  const victim = attacker.units[target.lane]
  let enemy_hp_gain = 0, enemy_kill_gain = false, enemy_shield_gain = false
  if (victim) {
    const counter = is_combat ? engine._get_unit_atk(defender, attacker, target) : 0
    const web = is_combat && victim.eng.ability === 'web' ? 1 : 0
    const enemy_armor = is_combat ? engine._unit_has_armor(attacker, defender, victim) : 0
    const base = prevention_outcome(Math.max(0, counter - web), enemy_armor, victim.shield, victim.hp)
    const extra = prevention_outcome(is_combat ? Math.max(0, counter + buff - web) : 0, enemy_armor, victim.shield, victim.hp)
    const proj = !extra.lethal ? prevention_outcome(ping, 0, extra.shield_after, victim.hp - extra.hp_loss) : { hp_loss: 0, lethal: false, shield_after: extra.shield_after }
    enemy_hp_gain = extra.hp_loss + proj.hp_loss - base.hp_loss
    enemy_kill_gain = !base.lethal && (extra.lethal || proj.lethal)
    enemy_shield_gain = proj.shield_after < base.shield_after
  }
  let benefit = survives ? 1.8 * hp_saved + 0.7 * shield_saved + 0.65 * armor_saved + 1.8 * heal + 1.4 * cleanse : 0
  if (saved) benefit += 5.0 + 0.6 * Math.trunc(Number(target.eng.cost)) + (attacker.score >= 4 ? 1.5 : 0)
  benefit += 1.8 * enemy_hp_gain + 4.0 * enemy_kill_gain + 0.65 * enemy_shield_gain
  benefit += 2.2 * retained
  if (!is_combat && survives && victim && !victim.attacked_this_round) benefit += 0.55 * buff
  if (draw && defender.deck.length - draw < 2 && engine.round_num < 7) benefit -= 1.5
  const score = round6(benefit - (0.9 + 1.3 * cost))
  return { score, reason: score > 0 ? 'positive_local_value' : 'nonpositive_local_value', cost, benefit, lethal_avoided: saved, heal, retained_draw: retained }
}
export function choose_reaction(engine, defender, attacker, target, damage, indices, is_combat) {
  const scored = new Map(indices.map((i) => [i, reaction_value(engine, defender, attacker, target, damage, defender.hand[i], is_combat)]))
  const positive = indices.filter((i) => scored.get(i).score != null && scored.get(i).score > 0)
  if (!positive.length) return null
  return maxBy(positive, (i) => [scored.get(i).score, -scored.get(i).cost, -i])
}
export function reserve_target(engine, p, opp) {
  if (p.pid !== firstActor(engine)) return 0
  const cands = p.hand.filter((c) => c.engine.type === 'reaction' && Math.trunc(Number(c.engine.cost)) <= p.mana)
  let best = [0.0, 0]
  for (const u of p.units) {
    if (u == null) continue
    const enemy = opp.units[u.lane]
    const threats = []
    if (enemy && enemy.ready && !enemy.attacked_this_round) threats.push([engine._get_unit_atk(opp, p, enemy), true])
    if (u.hp <= 2 && u.shield === 0) threats.push([2, false])
    for (const [damage, combat] of threats) {
      if (damage <= 0) continue
      for (const c of cands) {
        const v = reaction_value(engine, p, opp, u, damage, c, combat)
        if (v.score != null && v.score > 1.0) {
          const t = [v.score, -v.cost]
          if (t[0] > best[0] || (t[0] === best[0] && t[1] > best[1])) best = t
        }
      }
    }
  }
  return -best[1]
}

/* ---------------- B2 ---------------- */
function ally_value(e, p, opp, u, op, n = 1, cleanse = false) {
  const enemy = opp.units[u.lane]
  let v
  if (op === 'heal' || op === 'healAlly') v = Math.min(n, Math.max(0, u.max_hp - u.hp)) * 1.6
  else if (op === 'shield' || op === 'shieldAlly') v = Math.max(0, n - u.shield) * (enemy ? 1.6 : 0.65)
  else if (op === 'buff' || op === 'buffAlly' || op === 'buffShield') {
    v = n * (enemy ? 1.7 : 0.45)
    if (enemy && u.ready && !u.attacked_this_round) { const a = e._get_unit_atk(p, opp, u); if (a < enemy.hp && enemy.hp <= a + n) v += 3 }
  } else if (op === 'maxHp') v = n * 1.6
  else if (op === 'armor') v = Math.max(0, n - e._unit_has_armor(p, opp, u)) * (enemy ? 1.4 : 0.65)
  else if (op === 'move' || op === 'freeMove') v = !e._is_frozen(u) && e._adjacent_lanes(u.lane).some((l) => p.units[l] == null) ? 1.5 : 0
  else if (op === 'ready') v = !u.ready && !u.attacked_this_round ? 1.5 : 0
  else if (op === 'cleanse') v = u.poison ? 2 : 0
  else if (op === 'temper') v = u.temper_used_round !== e.round_num ? Math.min(n, Math.max(0, 3 - u.persistent_atk)) * 2 : 0
  else v = 0.5
  return v + (cleanse && u.poison ? 2 : 0)
}
function ally_combo_value(e, p, opp, u, op, n = 1, cleanse = false, bonus_op = null, bonus_n = 1) {
  let v = ally_value(e, p, opp, u, op, n, cleanse || bonus_op === 'cleanse')
  if (bonus_op === 'heal' || bonus_op === 'shield' || bonus_op === 'buff') v += ally_value(e, p, opp, u, bonus_op, bonus_n)
  return v
}
function enemy_value(e, p, opp, u, op = 'hit', n = 1, injured = false, extra = 0) {
  if (op === 'freeze') return u.frozen_until_round < e.round_num + extra ? 1.6 + (u.ready ? 0.5 : 0) : 0
  if (op === 'poison') return u.poison ? 0 : 1.5
  const cost = Number(u.eng.cost)
  if (op === 'bounce') return 2 + cost * 0.5 + u.attachments.length * 1.5 + (p.units[u.lane] ? 1 : 0)
  const d = Math.max(0, n - (injured && u.hp === u.max_hp ? 1 : 0))
  const hp = Math.max(0, d - u.shield)
  return Math.min(hp, u.hp) * 1.4 + (hp >= u.hp ? 4 + cost * 0.4 + (p.units[u.lane] ? 1 : 0) : 0) + Math.min(u.shield, d) * 0.25
}
const condNames = (sp) => new Set(((sp && sp.conditions) || []).filter((x) => Array.isArray(x)).map((x) => x[0]))
function legal_field_lanes(p, c) {
  const eng = c.engine, sp = eng.spec || {}, au = eng.auraSpec || {}
  const cond = condNames(sp), ac = condNames(au)
  const empty = [1, 0, 2].filter((l) => p.fields[l] == null)
  if (cond.has('center') || eng.ability === 'drawCenter' || eng.ability === 'reviveCenter') {
    if (empty.includes(1)) return [1]
    return truthy(au) && !ac.has('center') ? empty.filter((l) => l !== 1) : []
  }
  if (cond.has('outer')) return empty.filter((l) => l !== 1)
  return empty
}
function spec_value(e, p, opp, sp, u = null, lane = null, from_hand = true) {
  const op = get(sp, 'op', null), target = get(sp, 'target', null), event = get(sp, 'event', null)
  const n = intOr(get(sp, 'n', 1), 1)
  const [general, tc] = e._split_conditions(get(sp, 'conditions', []), target, lane, u)
  if (!e._check_general_conditions(p, opp, general, u, lane, target)) return 0
  let allies, enemies
  if (target === 'self') allies = u ? [u] : []
  else if (target === 'ownLane') allies = lane != null && p.units[lane] ? [p.units[lane]] : []
  else if (target === 'nearAlly') allies = lane != null ? e._filter_ally_candidates(p, opp, e._adjacent_lanes(lane).filter((l) => p.units[l]).map((l) => p.units[l]), tc) : []
  else allies = e._filter_ally_candidates(p, opp, p.units.filter((x) => x), tc)
  if (target === 'enemyLane') enemies = lane != null && opp.units[lane] ? [opp.units[lane]] : []
  else if (target === 'nearEnemy') enemies = lane != null ? e._filter_enemy_candidates(p, opp, e._adjacent_lanes(lane).filter((l) => opp.units[l]).map((l) => opp.units[l]), tc) : []
  else enemies = e._filter_enemy_candidates(p, opp, opp.units.filter((x) => x), tc)
  if (event === 'static' && (target === 'ownLane' || target === 'self') && u == null) return e.round_num < 7 ? 0.25 : 0
  let main
  if (op === 'draw') main = p.deck.length >= n ? Math.min(n, Math.max(0, 8 - p.hand.length + (from_hand ? 1 : 0))) * 1.7 : -100
  else if (op === 'discount') main = p.hand.some((x) => Number(x.engine.cost) > 1) ? Math.min(n, 2 - p.discount_next) * 1.2 : 0.2
  else if (op === 'questStep') main = p.quests.filter((q) => !q.completed).reduce((s, q) => s + Math.min(n, q.target - q.progress), 0) * 1.1
  else if (op === 'recall') main = e._can_recall_from_grave(p, n, null, from_hand) ? 2.5 : 0
  else if (op === 'revive') main = e._can_revive_from_grave(p, n, target === 'ownLane' ? lane : null) ? 5 : 0
  else if (op === 'hit' || op === 'freeze') {
    const inj = truthy(get(sp, 'injured', null))
    const thisRound = has(sp, 'thisRound') ? sp.thisRound : !truthy(get(sp, 'n', null))
    const vals = enemies.map((x) => enemy_value(e, p, opp, x, op, op === 'hit' ? n + (inj ? 1 : 0) : n, inj, truthy(thisRound) ? 0 : Math.max(1, n)))
    main = target === 'allEnemies' ? vals.reduce((a, b) => a + b, 0) : vals.length ? Math.max(...vals) : 0
  } else {
    const bn = intOr(get(sp, 'bonusN', 1), 1), bop = get(sp, 'bonusOp', null)
    const vs = allies.map((x) => ally_combo_value(e, p, opp, x, op, n, false, bop, bn))
    main = vs.length ? Math.max(...vs) : 0
  }
  const bop = get(sp, 'bonusOp', null)
  let bonus = 0
  if (truthy(bop) && (main > 0 || event === 'attach' || (event === 'entry' && op === 'questStep') || e._has_valid_spec_target(p, opp, sp, u, lane, from_hand))) {
    const bn = intOr(get(sp, 'bonusN', 1), 1)
    const tr = e._parse_conditions(get(sp, 'conditions', [])).find(([cn]) => cn === 'tribe')
    const tribe = tr ? tr[1] : null
    const independent = p.units.filter((x) => x && (!truthy(tribe) || x.family === tribe))
    const bound = ['heal', 'shield', 'buff', 'buffShield', 'maxHp', 'ready', 'move'].includes(op) && ['self', 'ownLane', 'nearAlly', 'ally'].includes(target) && allies.length > 0
    const mx = (xs) => (xs.length ? Math.max(...xs) : 0)
    if (bop === 'draw') bonus = p.deck.length >= bn + (op === 'draw' ? n : 0) ? 1.7 * bn : -100
    else if (bop === 'discount') bonus = Math.min(bn, 2 - p.discount_next) * 1.2
    else if (bop === 'questStep') bonus = p.quests.filter((q) => !q.completed).reduce((s, q) => s + Math.min(bn, q.target - q.progress), 0) * 1.1
    else if (bop === 'recall') bonus = e._can_recall_from_grave(p, bn, null, from_hand) ? 2.5 : 0
    else if (bop === 'hit') bonus = mx(opp.units.filter((x) => x).map((x) => enemy_value(e, p, opp, x, 'hit', bn)))
    else if (bop === 'cleanse') { if (!bound) bonus = mx(independent.map((x) => ally_value(e, p, opp, x, 'cleanse'))) }
    else if (bop.endsWith('Ally') || !bound) {
      let pool = independent
      if (bop === 'shield' && target === 'enemyLane' && lane != null) pool = p.units[lane] ? [p.units[lane]] : []
      bonus = mx(pool.map((x) => ally_value(e, p, opp, x, bop, bn)))
    }
  }
  return main + bonus
}
function field_value(e, p, opp, c, l) {
  const eng = c.engine, ab = eng.ability, u = p.units[l], enemy = opp.units[l]
  if (ab === 'reviveCenter') return l === 1 && e._can_revive_from_grave(p, 1, 1) ? 6 : 0
  if (ab === 'drawCenter') return l === 1 ? (p.deck.length >= 2 ? 3.4 : -100) : 0
  if (ab === 'pingEntry') return enemy ? enemy_value(e, p, opp, enemy) : 0
  if (ab === 'contested1') return u && enemy ? 2 : 0.35
  if (ab === 'forgeGym') return u && enemy && u.has_equip() ? 2.5 : 0.35
  if (ab === 'millTower') return (u && u.is_glow && enemy ? 2 : 0) + (u && !enemy && e.round_num >= 3 ? 2 : 0.3)
  if (ab === 'endFieldHeal') return u && enemy ? ally_value(e, p, opp, u, 'heal') : 0.25
  if (ab === 'move') { const vs = p.units.filter((x) => x).map((x) => ally_value(e, p, opp, x, 'move')); return vs.length ? Math.max(...vs) : 0 }
  let total = 0
  for (const sp of [eng.spec, eng.auraSpec]) {
    if (!truthy(sp)) continue
    let v = spec_value(e, p, opp, sp, u, l)
    if (sp.event === 'static') v *= e.round_num < 6 ? 1.6 : 1
    else if (['end', 'move', 'attack'].includes(sp.event)) v *= e.round_num < 6 ? 1.25 : 1
    total += v
  }
  return total
}
function choose_field(e, p, opp, c) {
  const lanes = legal_field_lanes(p, c)
  if (!lanes.length) return [null, 0]
  const vals = lanes.map((l) => [l, field_value(e, p, opp, c, l)])
  return maxBy(vals, (x) => x[1])
}
function attachment_value(e, p, opp, c, u) {
  const eng = c.engine, ab = eng.ability
  let v = 0
  if (ab === 'power2') v += ally_value(e, p, opp, u, 'buff', 2)
  else if (ab === 'armor') v += ally_value(e, p, opp, u, 'armor', 1)
  else if (ab === 'hp2' || ab === 'moveReady') v += 2
  else if (ab === 'drawEntry') v += p.deck.length ? 1.7 : -100
  else if (ab === 'guardItem') v += ally_value(e, p, opp, u, 'shield', get(eng, 'equipShield', 2))
  else if (ab === 'bunnyTrail') v += ally_value(e, p, opp, u, 'move')
  else if (ab === 'splash') v += opp.units[u.lane] ? 2 : 0.5
  else {
    const projected = shallow(u); projected.attachments = [...u.attachments, c]
    for (const sp of [eng.spec, eng.auraSpec]) {
      if (truthy(sp)) {
        let val = spec_value(e, p, opp, sp, projected, u.lane)
        if (!['attach', 'entry', 'static'].includes(sp.event)) val = Math.max(e.round_num < 7 ? 0.35 : 0, val)
        v += val
      }
    }
  }
  if ((c.subtype === 'คู่หู' || eng.source === 'สัตว์เลี้ยง') && u.eng.ability === 'petGuard') v += 2
  return v + (v > 0 ? 0.12 * u.hp : 0)
}
function is_gear(a) { return a.subtype === 'อุปกรณ์' || a.engine.category === 'อุปกรณ์' }
function gear_value(e, p, opp, u, a) {
  const eng = a.engine
  let v = Number(eng.cost)
  if (eng.ability === 'power2') v += 2
  else if (eng.ability === 'armor') v += 1
  for (const sp of [eng.spec, eng.auraSpec]) {
    if (!truthy(sp)) continue
    const event = sp.event, op = sp.op
    if (event === 'entry' || event === 'attach') continue
    if (!e._check_conditions(opp, p, get(sp, 'conditions', []), u, u.lane, get(sp, 'target', null))) continue
    v += Math.max(0, intOr(get(sp, 'n', 1), 1)) * (event === 'static' ? 1 : 0.5)
    if (op === 'freeMove' && e._is_frozen(u)) v -= 0.5
  }
  return v + (p.units[u.lane] ? 1 : 0)
}
function tactic_value(e, p, opp, c) {
  const eng = c.engine, ab = eng.ability, sp = eng.spec || {}
  const mx = (xs) => (xs.length ? Math.max(...xs) : 0)
  if (ab === 'generic') return spec_value(e, p, opp, sp)
  if (ab === 'draw1' || ab === 'draw2') return spec_value(e, p, opp, { op: 'draw', n: Number(ab.slice(-1)) })
  if (ab === 'banditResource') {
    const strip = p.units.some((u) => u && u.eng.ability === 'caravanTrader') && e.round_num >= 3 && opp.hand.length >= 4 && p.strip_dealt_this_round < 1
    return strip ? 2.0 : p.deck.length >= 2 && p.hand.length >= 2 ? 2.0 : -100
  }
  if (ab === 'heal3') return mx(p.units.filter((u) => u).map((u) => ally_value(e, p, opp, u, 'heal', 3)))
  if (ab === 'temper') return mx(p.units.filter((u) => u).map((u) => ally_value(e, p, opp, u, 'temper', get(eng, 'temperPower', 2))))
  if (ab === 'poisonGrave') return mx(opp.units.filter((u) => u && u.hp < u.max_hp).map((u) => enemy_value(e, p, opp, u, 'poison')))
  if (ab === 'slimeFreeze') return mx(opp.units.filter((u) => u && p.units[u.lane]).map((u) => enemy_value(e, p, opp, u, 'freeze')))
  if (ab === 'breakGear' || ab === 'bounceGear') return mx(opp.units.filter((u) => u).flatMap((u) => u.attachments.filter(is_gear).map((a) => gear_value(e, p, opp, u, a))))
  if (ab === 'bounceTarot') return mx(opp.units.filter((u) => u && Number(u.eng.cost) <= get(eng, 'bounceCap', 2)).map((u) => enemy_value(e, p, opp, u, 'bounce')))
  return null
}
function b2_card_value(e, p, opp, c) {
  const t = c.engine.type
  if (t === 'field') return choose_field(e, p, opp, c)[1]
  if (t === 'item') { const u = e._choose_attach_target(p, opp, c); return u ? attachment_value(e, p, opp, c, u) : 0 }
  if (t === 'spell' || t === 'resource') return tactic_value(e, p, opp, c)
  return null
}
export const b2 = { ally_value, ally_combo_value, enemy_value, legal_field_lanes, spec_value, field_value, choose_field, attachment_value, is_gear, gear_value, tactic_value, card_value: b2_card_value }

/* ---------------- B3.1 ---------------- */
function trigger(c) { const eng = c.engine; return get(eng.spec || {}, 'trigger', eng.ability) }
function quest_target(c) { return intOr(get(c.engine.spec || {}, 'n', 2), 2) }
function reward_draws(c) {
  const e = c.engine, a = e.ability, r = (e.spec || {}).reward || {}
  if (a === 'deployQuest') return [Math.trunc(Number(get(e, 'questDraw', 1)))]
  if (a === 'killQuest') return [2]
  return (r.op === 'draw' ? [Math.trunc(Number(get(r, 'n', 1)))] : []).concat(e.questBonusOp === 'draw' ? [intOr(get(e, 'questBonusN', 1), 1)] : [])
}
function direct_draw_safe(p, draws = [], progress = null, steps = 1, progress_first = false) {
  let remaining = p.deck.length
  const active = p.quests.map((q) => [q.card, q.progress, q.target, !(q.completed || q.rewarded)])
  const draw = (n) => { if (n <= 0) return true; remaining -= n; return remaining >= 0 && advance('drawQuest', 1) }
  const advance = (name, n) => {
    for (const q of active) {
      if (q[3] && (name === 'any' || trigger(q[0]) === name)) {
        q[1] += n
        if (q[1] >= q[2]) { q[3] = false; for (const k of reward_draws(q[0])) if (!draw(k)) return false }
      }
    }
    return true
  }
  if (progress_first && progress != null && !advance(progress, steps)) return false
  for (const n of draws) if (!draw(n)) return false
  return progress_first || progress == null || advance(progress, steps)
}
function draw_ops(eng, events) {
  const out = []
  for (const sp of [eng.spec, eng.auraSpec]) {
    if (!truthy(sp) || !events.has(sp.event)) continue
    if (sp.op === 'draw') out.push(intOr(get(sp, 'n', 1), 1))
    if (sp.bonusOp === 'draw') out.push(intOr(get(sp, 'bonusN', 1), 1))
  }
  return out
}
function hand_support(p, c) {
  const e = c.engine, t = e.type, a = e.ability
  const specs = [e.spec, e.auraSpec].filter(truthy)
  const names = new Set([...specs.map((s) => get(s, 'op', null)), ...specs.map((s) => get(s, 'bonusOp', null)), a])
  const accel = specs.reduce((sum, s) => sum + (s.op === 'questStep' ? intOr(get(s, 'n', 1), 1) : s.bonusOp === 'questStep' ? intOr(get(s, 'bonusN', 1), 1) : 0), 0)
  return [t, names, accel]
}
function move_options(e, p, opp, budget) {
  const out = []
  for (const u of p.units) {
    if (!u) continue
    for (const dest of e._adjacent_lanes(u.lane)) {
      if (!e._can_normal_move(p, opp, u, dest)) continue
      const cost = e._unit_has_free_move(p, opp, u) ? 0 : 1
      if (cost <= budget) out.push([u, dest, cost])
    }
  }
  return out
}
function project_move(p, u, dest, cost) {
  const q = shallow(p); q.units = [...p.units]
  const v = shallow(u); q.units[u.lane] = null; q.units[dest] = v
  v.lane = dest; v.ready = false; v.poison = false; v.moved_this_round = true; q.mana -= cost
  return q
}
function move_capacity(e, p, opp, budget) {
  const opts = move_options(e, p, opp, budget)
  if (!opts.length) return 0
  return opts.some(([u, l, c]) => move_options(e, project_move(p, u, l, c), opp, budget - c).length > 0) ? 2 : 1
}
const hasAny = (set, xs) => xs.some((x) => set.has(x))
function quest_forecast(e, p, opp, c) {
  const tr = trigger(c), need = quest_target(c), future = 7 - e.round_num
  const budget = Math.max(0, p.mana - e._effective_cost(p, c) - reserve_target(e, p, opp))
  const hand = [...p.hand]
  const ci = idx(hand, c); if (ci >= 0) hand.splice(ci, 1)
  const support = hand.map((x) => hand_support(p, x))
  const open_lanes = p.units.filter((u) => u == null).length, units = 3 - open_lanes
  const affordable = hand.map((x, i) => [x, support[i]]).filter(([x]) => e._effective_cost(p, x) <= budget)
  let accel = affordable.reduce((s, [, hs]) => s + hs[2], 0)
  const lc = p.leader_card
  if (!p.leader_used && lc.engine.ability === 'quest2' && budget >= Number(lc.engine.cost)) accel += 2
  let current, later
  if (tr === 'moveQuest') {
    current = move_capacity(e, p, opp, budget)
    const movable = p.units.some((u) => u && !e._is_frozen(u) && e._adjacent_lanes(u.lane).some((l) => p.units[l] == null))
    if (movable) current += affordable.filter(([, hs]) => hasAny(hs[1], ['move', 'bunnyTrail', 'rangerMove', 'nomadMove'])).length
    if (movable && !p.leader_used && budget >= Number(lc.engine.cost) && hasAny(hand_support(p, lc)[1], ['move', 'rangerMove', 'nomadMove'])) current += 1
    later = Math.min(2, future) * (open_lanes > 0 && (units > 0 || support.some((hs) => hs[0] === 'unit')) ? 1 : 0)
    later += future >= 3 && units === 3 ? 1 : 0
  } else if (tr === 'centerQuest') {
    current = p.units[1] != null && opp.units[1] == null ? 1 : 0
    later = future
  } else if (['deployQuest', 'itemQuest', 'fieldQuest', 'spellQuest', 'resourceQuest'].includes(tr)) {
    const t = { deployQuest: 'unit', itemQuest: 'item', fieldQuest: 'field', spellQuest: 'spell', resourceQuest: 'resource' }[tr]
    current = affordable.filter(([, hs]) => hs[0] === t).length
    if (t === 'unit') current = Math.min(current, open_lanes)
    if (t === 'field') current = Math.min(current, p.fields.filter((x) => x == null).length)
    if (t === 'item') current = affordable.filter(([x, hs]) => hs[0] === 'item' && e._choose_attach_target(p, opp, x) != null).length
    later = Math.min(future, support.filter((hs) => hs[0] === t).length + (future >= 2 ? 1 : 0))
  } else if (tr === 'healQuest' || tr === 'drawQuest') {
    const names = tr === 'healQuest' ? ['heal', 'healAlly', 'moveHeal', 'heal3', 'endFieldHeal'] : ['draw', 'draw2', 'drawEntry', 'drawCenter', 'scholarStudy']
    current = affordable.filter(([, hs]) => hasAny(hs[1], names)).length
    later = future && (current || p.units.some((u) => u)) ? Math.min(future, 2) : 0
  } else if (tr === 'killQuest') {
    current = p.units.filter((u, i) => { const v = opp.units[i]; return u && u.ready && !u.attacked_this_round && v && e._get_unit_atk(p, opp, u) >= v.hp + v.shield }).length
    current += affordable.filter(([, hs]) => hasAny(hs[1], ['hit', 'hit2', 'banish', 'pingEntry'])).length
    later = future
  } else return [need, need]
  return [current + accel, current + accel + later]
}
function quest_priority(e, p, opp, c) {
  const [now, total] = quest_forecast(e, p, opp, c), need = quest_target(c)
  if (total < need && (e.round_num >= 6 || (trigger(c) === 'moveQuest' && e.round_num >= 4))) return [null, now, total]
  if (e.round_num === 7 && now < need) return [null, now, total]
  return [(now >= need ? 5 : 0) - (total < need ? 12 : 0), now, total]
}
function best_move(e, p, opp, precombat = false) {
  const keep = reserve_target(e, p, opp), budget = p.mana - keep
  const active = p.quests.filter((q) => !q.completed && trigger(q.card) === 'moveQuest')
  const center_quests = p.quests.filter((q) => !q.completed && trigger(q.card) === 'centerQuest')
  const tavern = p.hand.find((x) => x.id === 'bld_tavern_3') ?? null
  if (!active.length && !center_quests.length && precombat && !tavern) return null
  let best = null
  for (const [u, l, cost] of move_options(e, p, opp, budget)) {
    if (!direct_draw_safe(p, [], 'moveQuest')) continue
    const old = u.lane, enemy = opp.units[old], dest = opp.units[l]
    const delta = (dest == null ? 1 : 0) - (enemy == null ? 1 : 0)
    const weight = e.round_num >= 5 || Math.max(p.score, opp.score) >= 4 ? 3.5 : 2.3
    let score = delta * weight - 0.85 * cost
    if (delta < 0 && e.round_num >= 5) continue
    if (u.poison) score += u.hp <= 1 ? 2 : 1.1
    const projected = project_move(p, u, l, cost)
    const can_next = move_options(e, projected, opp, budget - cost).length > 0
    let quest_gain = 0
    for (const q of active) {
      const left = q.target - q.progress
      quest_gain += left <= 1 ? 3.8 : can_next ? 2.8 : e.round_num < 7 ? 1.9 : 0
    }
    score += quest_gain
    if (center_quests.length && l === 1 && dest == null) score += 2.0
    if (center_quests.length && old === 1 && enemy == null) score -= 2.0
    const tavern_ready = !!(tavern && old === 1 && p.fields[1] == null && e._find_grave_unit_index(p, 1, null, true) != null && budget - cost >= e._effective_cost(p, tavern))
    if (tavern_ready) score += 4.8
    if (precombat && enemy && u.ready && !u.attacked_this_round) { if (e._get_unit_atk(p, opp, u) >= enemy.hp + enemy.shield) score -= 3 }
    if (precombat && !(active.length || center_quests.length || tavern_ready)) continue
    if (precombat && !(quest_gain > 0 || tavern_ready || center_quests.length)) continue
    if (score > 0.65 && (best == null || score > best[0])) best = [score, u, l, cost, quest_gain, tavern_ready]
  }
  return best
}
function b3_execute_move(e, p, opp, precombat = false) {
  const best = best_move(e, p, opp, precombat)
  if (!best) return false
  return e._normal_move_unit(p, opp, best[1], best[2])
}
function b3_leader_allowed(e, p, opp) {
  const eng = p.leader_card.engine, ab = eng.ability, sp = eng.spec || {}
  const draws = ab === 'draw2' || ab === 'scholarStudy' ? [2] : draw_ops(eng, new Set(['active']))
  if (!direct_draw_safe(p, draws)) return [false, 'direct_or_quest_draw_risk']
  if (ab === 'quest2' && !e._can_use_grad_doctor_archive(p)) {
    if (!direct_draw_safe(p, [], 'any', 2)) return [false, 'quest_reward_draw_risk']
    if (!p.quests.some((q) => !q.completed && q.target - q.progress <= 2) && e.round_num < 7) return [false, 'wait_for_completion']
  }
  if (ab === 'discount' && p.discount_next >= 2) return [false, 'discount_full']
  if (ab === 'generic') {
    // Approved A (R04): no round gate here
    if (sp.op === 'ready' && !p.units.some((u) => u && !u.ready && !u.attacked_this_round && opp.units[u.lane])) return [false, 'no_useful_ready']
    if (spec_value(e, p, opp, sp, null, null, false) <= 0.25) return [false, 'low_immediate_value']
  }
  return [true, 'eligible_estimate']
}
function b3_card_value(e, p, opp, c) {
  const eng = c.engine, t = eng.type, a = eng.ability
  const tr = { unit: 'deployQuest', item: 'itemQuest', field: 'fieldQuest', spell: 'spellQuest', resource: 'resourceQuest' }[t] ?? null
  const events = new Set({ unit: ['entry'], item: ['attach', 'entry'], field: ['entry'], spell: ['cast', 'active'], resource: ['cast', 'active'] }[t] || [])
  const draws = draw_ops(eng, events)
  if (a === 'drawEntry' || a === 'drawCenter') draws.push(a === 'drawCenter' ? 2 : 1)
  if ((draws.length || tr) && !direct_draw_safe(p, draws, tr, 1, ['unit', 'item', 'field'].includes(t))) return -100
  let val = b2_card_value(e, p, opp, c)
  if (t === 'item' && e.round_num < 6 && val != null && val >= 0 && val <= 0.25) {
    const u = e._choose_attach_target(p, opp, c)
    if (u && !e._is_frozen(u) && e._adjacent_lanes(u.lane).some((l) => p.units[l] == null)) {
      if (['spec', 'auraSpec'].some((k) => (eng[k] || {}).op === 'freeMove') && !e._unit_has_free_move(p, opp, u)) val = 0.6
      else if (a === 'bunnyTrail') val = 0.6
    }
  }
  return val
}
export const b3 = { trigger, quest_target, reward_draws, direct_draw_safe, draw_ops, hand_support, move_options, project_move, move_capacity, quest_forecast, quest_priority, best_move, execute_move: b3_execute_move, leader_allowed: b3_leader_allowed, card_value: b3_card_value, early_leader: () => false, combat: null }

/* ---------------- B3.2 ---------------- */
function project_exchange(e, p, opp, u, bonus = 0, shield = 0, prevent = 0) {
  const v = opp.units[u.lane]
  if (!v) return null
  const atk = e._get_unit_atk(p, opp, u) + bonus
  const counter = Math.max(0, e._get_unit_atk(opp, p, v) - (u.eng.ability === 'web' ? 1 : 0))
  const out = prevention_outcome(Math.max(0, atk - prevent), e._unit_has_armor(opp, p, v), v.shield, v.hp)
  const inc = prevention_outcome(counter, e._unit_has_armor(p, opp, u), Math.max(shield, u.shield), u.hp)
  return [out, inc]
}
function board_outcome(e, p, opp, u = null, out = null, inc = null) {
  const own = p.units.map((x) => x != null), enemy = opp.units.map((x) => x != null)
  let hp = p.units.filter((x) => x).reduce((s, x) => s + x.hp, 0) - opp.units.filter((x) => x).reduce((s, x) => s + x.hp, 0)
  if (u != null) { own[u.lane] = !inc.lethal; enemy[u.lane] = !out.lethal; hp += out.hp_loss - inc.hp_loss }
  const a = p.score + own.filter((x, i) => x && !enemy[i]).length, b = opp.score + own.filter((x, i) => enemy[i] && !x).length
  if (e.round_num < 2) return 0
  if (a !== b && (Math.max(a, b) >= 6 || e.round_num === 7)) return a > b ? 1 : -1
  if (e.round_num === 7) {
    const diff = own.filter(Boolean).length - enemy.filter(Boolean).length || hp
    return (diff > 0 ? 1 : 0) - (diff < 0 ? 1 : 0)
  }
  return 0
}
function exchange_value(e, p, opp, u, bonus = 0, shield = 0, prevent = 0) {
  const [out, inc] = project_exchange(e, p, opp, u, bonus, shield, prevent)
  const v = opp.units[u.lane], weight = e.round_num >= 5 || Math.max(p.score, opp.score) >= 4 ? 5 : 3
  let gain = 1.15 * out.hp_loss - 0.95 * inc.hp_loss
  gain += 0.55 * (v.shield > out.shield_after ? 1 : 0) - 0.45 * (Math.max(shield, u.shield) > inc.shield_after ? 1 : 0)
  gain += 0.35 * out.armor_used - 0.3 * inc.armor_used
  gain += (2 + 0.55 * Number(v.eng.cost) + 0.5 * v.attachments.length) * out.lethal
  gain -= (2 + 0.55 * Number(u.eng.cost) + 0.5 * u.attachments.length) * inc.lethal
  if (out.lethal !== inc.lethal) gain += weight * (out.lethal ? 1 : -1)
  if (e.round_num >= 2) gain += 8 * (board_outcome(e, p, opp, u, out, inc) - board_outcome(e, p, opp))
  if (!inc.lethal && NAMED.includes(u.eng.ability)) gain += 0.7
  return gain
}
function attack_value(e, p, opp, u, bonus = 0, shield = 0) {
  if (!u || !u.ready || u.attacked_this_round || !opp.units[u.lane]) return null
  if (e._get_unit_atk(p, opp, u) + bonus <= 0) return null
  const base = exchange_value(e, p, opp, u, bonus, shield)
  const risk = opp.mana > 0 ? exchange_value(e, p, opp, u, bonus, shield, 1) : base
  return 0.8 * base + 0.2 * risk
}
function b32_combat(e, p, opp) {
  for (let k = 0; k < 3; k++) {
    if (e._resolve_deck_out_winner() != null) return
    const choices = []
    for (const u of p.units) { const v = attack_value(e, p, opp, u); if (v != null) choices.push([v, u]) }
    if (!choices.length) return
    const [score, u] = maxBy(choices, (x) => x[0])
    if (!(score > 0.15)) return
    e._attack(p, opp, u)
  }
}
const LEADER_NAMED = ['buff3', 'forgeCover', 'hunterCover', 'glowCover']
function b32_leader_target(e, p, opp) {
  const eng = p.leader_card.engine, ab = eng.ability
  if (!LEADER_NAMED.includes(ab)) return [null, 0]
  const eligible = p.units.filter((u) => u && ((ab === 'buff3' && u.ready && !u.attacked_this_round && opp.units[u.lane]) || (ab === 'forgeCover' && u.has_equip()) || (ab === 'hunterCover' && u.has_pet()) || (ab === 'glowCover' && u.is_glow)))
  const power = ab === 'buff3' ? 3 : ab === 'forgeCover' ? Math.trunc(Number(get(eng, 'coverPower', 2))) : 1
  const shield = ab === 'buff3' ? 0 : 2
  const value = (u) => {
    const a = attack_value(e, p, opp, u), b = attack_value(e, p, opp, u, power, shield)
    if (a != null && b != null) return Math.max(0, b) - Math.max(0, a) + 0.2 * power
    return opp.units[u.lane] && p.pid === firstActor(e) ? power * 0.5 + Math.max(0, shield - u.shield) * 0.7 : 0
  }
  if (!eligible.length) return [null, 0]
  const best = maxBy(eligible, value)
  return [best, value(best)]
}
function b32_leader_allowed(e, p, opp) {
  const [ok, reason] = b3_leader_allowed(e, p, opp)
  if (!ok) return [ok, reason]
  const eng = p.leader_card.engine, ab = eng.ability, sp = eng.spec || {}
  if (LEADER_NAMED.includes(ab)) return b32_leader_target(e, p, opp)[1] > 0.65 ? [true, 'named_buff_value'] : [false, 'wait_for_buff_value']
  if (ab === 'generic' && (sp.op === 'buff' || sp.op === 'shield') && !truthy(sp.bonusOp)) {
    const n = Math.trunc(Number(get(sp, 'n', 1))), vals = []
    for (const u of p.units) {
      if (!u) continue
      const a = attack_value(e, p, opp, u), b = attack_value(e, p, opp, u, sp.op === 'buff' ? n : 0, sp.op === 'shield' ? n : 0)
      if (a != null && b != null) vals.push(Math.max(0, b) - Math.max(0, a))
    }
    if ((vals.length ? Math.max(...vals) : 0) < 0.65 && (p.pid !== firstActor(e) || !p.units.some((u) => u && opp.units[u.lane]))) return [false, 'wait_for_combat_value']
  }
  if (ab === 'generic' && sp.bonusOp === 'questStep' && !direct_draw_safe(p, draw_ops(eng, new Set(['active'])), 'any', Math.trunc(Number(get(sp, 'bonusN', 1))))) return [false, 'quest_chain_draw_risk']
  return [true, reason]
}
function b32_early_leader(e, p, opp) {
  if (p.leader_used) return false
  const eng = p.leader_card.engine, ab = eng.ability, sp = eng.spec || {}, cost = Number(eng.cost)
  if (cost > p.mana - reserve_target(e, p, opp)) return false
  if (p.units.some((u) => u == null) && p.hand.some((c) => c.engine.type === 'unit' && e._effective_cost(p, c) <= p.mana)) return false
  if (LEADER_NAMED.includes(ab)) return b32_leader_target(e, p, opp)[1] >= 2.5
  if (ab === 'generic' && sp.op === 'discount' && e.round_num >= 2) return p.hand.some((c) => c.engine.type !== 'reaction' && e._effective_cost(p, c) > 1 && e._effective_cost(p, c) <= p.mana - cost + 1)
  if (ab === 'generic' && sp.op === 'buff' && !truthy(sp.bonusOp) && e.round_num >= 2) {
    const n = Math.trunc(Number(get(sp, 'n', 1)))
    for (const u of p.units) { const a = attack_value(e, p, opp, u), b = attack_value(e, p, opp, u, n); if (a != null && b != null && Math.max(0, b) - Math.max(0, a) >= 3) return true }
  }
  return false
}
function b32_execute_move(e, p, opp, precombat = false) {
  const best = best_move(e, p, opp, precombat)
  if (!best) return false
  const [score, u, l, , , tavern] = best
  const attack = attack_value(e, p, opp, u)
  if (precombat && attack != null && attack > Math.max(2, score) && !tavern) return false
  if (!e._normal_move_unit(p, opp, u, l)) return false
  if (!precombat && e._resolve_deck_out_winner() == null) { const v = attack_value(e, p, opp, u); if (v != null && v > 0.15) e._attack(p, opp, u) }
  return true
}
export const b32 = { project_exchange, board_outcome, exchange_value, attack_value, combat: b32_combat, leader_target: b32_leader_target, leader_allowed: b32_leader_allowed, early_leader: b32_early_leader, execute_move: b32_execute_move }

/* ---------------- B3.2R ---------------- */
function legacy_attack(e, p, opp, u) {
  const v = opp.units[u.lane], a = e._get_unit_atk(p, opp, u), b = e._get_unit_atk(opp, p, v)
  const kills = a >= v.hp, survives = u.hp - b >= 2 || u.shield >= b
  const trade = kills && (b < u.hp || Number(v.eng.cost) >= Number(u.eng.cost))
  const proc = NAMED.includes(u.eng.ability)
  return a > 0 && (trade || kills || (survives && (proc || a >= b)) || e.round_num >= 6)
}
function attack_decision(e, p, opp, u) {
  if (attack_value(e, p, opp, u) == null) return [false, 'unavailable']
  const [out, inc] = project_exchange(e, p, opp, u)
  const old = legacy_attack(e, p, opp, u)
  const before = board_outcome(e, p, opp), after = board_outcome(e, p, opp, u, out, inc)
  if (e.round_num === 7 && before >= 0 && after < before && inc.lethal && !out.lethal) return [false, 'avoid_losing_terminal_lane']
  if (inc.lethal && !out.lethal && out.hp_loss === 0 && out.shield_after === opp.units[u.lane].shield && !out.armor_used) return [false, 'avoid_no_damage_sacrifice']
  if (!old && out.lethal && !inc.lethal) return [true, 'mitigation_enabled_kill']
  return [old, 'b31_tempo']
}
function b32r_combat(e, p, opp) {
  for (const l of [1, 0, 2]) {
    if (e._resolve_deck_out_winner() != null) return
    const u = p.units[l]
    if (!u || !opp.units[l] || !u.ready || u.attacked_this_round) continue
    if (attack_decision(e, p, opp, u)[0]) e._attack(p, opp, u)
  }
}
function b32r_leader_allowed(e, p, opp) {
  const [ok, reason] = b3_leader_allowed(e, p, opp)
  if (!ok) return [ok, reason]
  const eng = p.leader_card.engine, sp = eng.spec || {}
  if (sp.bonusOp === 'questStep' && !direct_draw_safe(p, draw_ops(eng, new Set(['active'])), 'any', Math.trunc(Number(get(sp, 'bonusN', 1))))) return [false, 'quest_chain_draw_risk']
  if (eng.ability === 'generic' && sp.op === 'shield' && !truthy(sp.bonusOp)) {
    if (!p.units.some((u) => u && u.shield < Math.trunc(Number(get(sp, 'n', 1))))) return [false, 'shield_already_full']
  }
  return [true, reason]
}
function b32r_leader_target(e, p, opp) { const [u, v] = b32_leader_target(e, p, opp); return v >= 2.5 ? [u, v] : [null, 0] }
function b32r_early_leader(e, p, opp) {
  if (p.leader_used) return false
  const eng = p.leader_card.engine, cost = Number(eng.cost)
  if (!LEADER_NAMED.includes(eng.ability)) return false
  if (cost > p.mana - reserve_target(e, p, opp)) return false
  if (p.hand.some((c) => c.engine.type !== 'reaction' && e._effective_cost(p, c) <= p.mana)) return false
  return b32r_leader_target(e, p, opp)[1] >= 2.5
}
function b32r_execute_move(e, p, opp, precombat = false) {
  const best = best_move(e, p, opp, precombat)
  if (!best) return false
  const [, u, l, , , tavern] = best
  if (precombat && e.round_num >= 5 && u.ready && !u.attacked_this_round && opp.units[u.lane] && !tavern) {
    const [out, inc] = project_exchange(e, p, opp, u)
    if (out.lethal && !inc.lethal && opp.units[l] != null) return false
  }
  if (!e._normal_move_unit(p, opp, u, l)) return false
  if (!precombat && e._resolve_deck_out_winner() == null) { if (attack_decision(e, p, opp, u)[0]) e._attack(p, opp, u) }
  return true
}
export const b32r = { legacy_attack, attack_decision, combat: b32r_combat, leader_allowed: b32r_leader_allowed, leader_target: b32r_leader_target, early_leader: b32r_early_leader, execute_move: b32r_execute_move }

/* ---------------- B3.3 ---------------- */
const specs = (c) => ['spec', 'auraSpec'].map((k) => c.engine[k]).filter(truthy)
function payable(e, p, opp, c) {
  const t = c.engine.type
  if (t === 'unit') return p.units.some((u) => u == null)
  if (t === 'item') return e._choose_attach_target(p, opp, c) != null
  if (t === 'field') return e._choose_field_lane(p, opp, c) != null
  if (t === 'quest') return e._quest_allowed(p, c) && quest_priority(e, p, opp, c)[0] != null
  if (t === 'spell' || t === 'resource') return e._can_play_tactic(p, opp, c)
  return false
}
function draw_sequence_safe(p, events) {
  let remaining = p.deck.length
  const active = p.quests.map((q) => [q.card, q.progress, q.target, !(q.completed || q.rewarded)])
  const draw = (n) => { if (n <= 0) return true; remaining -= n; return remaining >= 0 && progress('drawQuest', 1) }
  const progress = (name, n) => {
    for (const q of active) {
      if (q[3] && (name === 'any' || trigger(q[0]) === name)) {
        q[1] += n
        if (q[1] >= q[2]) { q[3] = false; for (const k of reward_draws(q[0])) if (!draw(k)) return false }
      }
    }
    return true
  }
  for (const [op, n] of events) if (!(op === 'draw' ? draw(n) : progress(op, n))) return false
  return true
}
function card_events(c) {
  const eng = c.engine, t = eng.type, ab = eng.ability
  const tr = { unit: 'deployQuest', item: 'itemQuest', field: 'fieldQuest', spell: 'spellQuest', resource: 'resourceQuest' }[t] ?? null
  const ev = []
  if (['unit', 'item', 'field'].includes(t) && tr) ev.push([tr, 1])
  for (const s of specs(c)) {
    if (!['attach', 'entry', 'cast', 'active'].includes(s.event)) continue
    for (const [op, k] of [['op', 'n'], ['bonusOp', 'bonusN']]) {
      if (s[op] === 'draw' || s[op] === 'questStep') ev.push([s[op] === 'draw' ? 'draw' : 'any', intOr(get(s, k, 1), 1)])
    }
  }
  if (['draw1', 'draw2', 'drawEntry', 'drawCenter'].includes(ab)) ev.push(['draw', ab === 'draw2' || ab === 'drawCenter' ? 2 : 1])
  if (t === 'spell' || t === 'resource') ev.push([tr, 1])
  return ev
}
function value(e, p, opp, c) {
  let v = b3_card_value(e, p, opp, c)
  const ev = card_events(c)
  if (ev.length && !draw_sequence_safe(p, ev)) return -100
  if (c.id === 'eq_meadow_body' && v != null && v >= 0 && v <= 0.25) {
    const u = e._choose_attach_target(p, opp, c)
    if (u && e._unit_has_armor(p, opp, u) < 1 && (opp.units[u.lane] || e.round_num < 5)) v = opp.units[u.lane] ? 0.8 : 0.35
  }
  return v
}
function after_pay(e, p, c) {
  const q = shallow(p); q.hand = [...p.hand]; q.hand.splice(idx(q.hand, c), 1)
  q.mana -= e._effective_cost(p, c)
  if (Number(c.engine.cost) + (e._is_tactic(c) && p.tactics_played_this_turn >= 1 ? 1 : 0) > 1) q.discount_next = 0
  if (e._is_tactic(c)) q.tactics_played_this_turn += 1
  return q
}
function discount_plan(e, p, opp) {
  if (p.leader_used || !e._leader_round_legal(p)) return null
  const c = p.leader_card, eng = c.engine, sp = eng.spec || {}, ab = eng.ability
  let n, draw
  if (ab === 'discount') {
    if (!p.hand.some((x) => x.mana >= 4)) return null
    n = Math.trunc(Number(get(eng, 'discountPower', 2))); draw = 0
  } else if (ab === 'generic' && sp.op === 'discount' && e._leader_round_legal(p)) {
    n = Math.trunc(Number(get(sp, 'n', 1))); draw = sp.bonusOp === 'draw' ? Math.trunc(Number(get(sp, 'bonusN', 1))) : 0
    if (!(get(sp, 'bonusOp', null) == null || sp.bonusOp === 'draw')) return null
  } else return null
  if (p.discount_next >= 2 || !direct_draw_safe(p, [draw])) return null
  if (draw && p.hand.length >= 8) return null
  const q = shallow(p); q.mana -= Math.trunc(Number(eng.cost)); q.discount_next = Math.min(2, p.discount_next + n)
  const budget = q.mana - reserve_target(e, p, opp)
  let best = null
  p.hand.forEach((x, i) => {
    if (!payable(e, q, opp, x)) return
    const cost = e._effective_cost(q, x), old = e._effective_cost(p, x), v = value(e, q, opp, x)
    if (cost > budget || old <= cost || (v != null && v <= 0.25)) return
    const gain = old - cost - Math.trunc(Number(eng.cost)) + draw * 1.3
    if (gain <= 0) return
    if (!draw_sequence_safe(p, [['draw', draw], ...card_events(x)])) return
    const score = gain + (old > p.mana ? 1 : 0) + 0.2 * (v || 0)
    if (best == null || score > best[0]) best = [score, i, x]
  })
  return best
}
function b33_leader_allowed(e, p, opp) {
  const eng = p.leader_card.engine, ab = eng.ability, sp = eng.spec || {}
  if (ab === 'discount' || (ab === 'generic' && sp.op === 'discount')) return [false, 'require_actual_discount_followup']
  if (ab === 'hit2') { const t = e.quiet(() => e._pick_best_enemy(opp, 2)); if (t && t.shield >= 2) return [false, 'hit_absorbed'] }
  if (ab === 'heal3' && !p.units.some((u) => u && u.max_hp - u.hp >= 2)) return [false, 'no_engine_heal_target']
  return b32r_leader_allowed(e, p, opp)
}
function attachment_move_plan(e, p, opp, c) {
  if (c.engine.type !== 'item') return null
  const ss = specs(c), ab = c.engine.ability
  if (!(ab === 'moveReady' || ab === 'bunnyTrail' || ss.some((s) => s.op === 'freeMove' || s.event === 'move'))) return null
  const u = e._choose_attach_target(p, opp, c)
  if (u == null || !u.ready || u.moved_this_round || e._is_frozen(u)) return null
  const cost = e._effective_cost(p, c), keep = reserve_target(e, p, opp)
  if (p.mana - cost < keep || (value(e, p, opp, c) || 0) < 0) return null
  const q = after_pay(e, p, c); q.units = [...p.units]
  const v = shallow(u); v.attachments = [...u.attachments, c]; q.units[u.lane] = v
  let best = null
  for (const dest of e._adjacent_lanes(u.lane)) {
    if (!e._can_normal_move(q, opp, v, dest)) continue
    const move_cost = e._unit_has_free_move(q, opp, v) ? 0 : 1
    if (q.mana - move_cost < keep || !draw_sequence_safe(p, [...card_events(c), ['moveQuest', 1], ...draw_ops(c.engine, new Set(['move'])).map((n) => ['draw', n])])) continue
    const delta = (opp.units[dest] == null ? 1 : 0) - (opp.units[u.lane] == null ? 1 : 0)
    if (delta < 0 && e.round_num >= 5) continue
    const quest = p.quests.filter((x) => !x.completed && trigger(x.card) === 'moveQuest').reduce((s, x) => s + (x.target - x.progress > 1 ? 1.5 : 3), 0)
    const poison = u.poison ? 1.5 : 0
    const saved = move_cost === 0 && !e._unit_has_free_move(p, opp, u) ? 1 : 0
    const moved = project_move(q, v, dest, move_cost), w = moved.units[dest]
    const bonus = ss.filter((s) => s.event === 'move').reduce((sm, s) => sm + Math.max(0, spec_value(e, moved, opp, s, w, dest)), 0)
    let ready_gain = 0
    if (ab === 'moveReady' && u.move_ready_used_round !== e.round_num && opp.units[dest] && !u.attacked_this_round) ready_gain = e._get_unit_atk(moved, opp, w) >= opp.units[dest].hp + opp.units[dest].shield ? 2 : 0.5
    const attack_loss = opp.units[u.lane] && !u.attacked_this_round && legacy_attack(e, p, opp, u) ? 2.5 : 0
    const gain = saved + bonus + ready_gain - cost * 0.8
    const score = delta * 2.5 + quest + poison + gain - attack_loss - move_cost * 0.8
    if (gain <= 0.15 || score < 3 || !(delta > 0 || quest || poison || ready_gain)) continue
    if (best == null || score > best[0]) best = [score, u.lane, dest]
  }
  return best
}
function quest_step_plan(e, p, opp) {
  if (e._active_quest_count(p) >= 2) return null
  const keep = reserve_target(e, p, opp)
  let best = null
  p.hand.forEach((c, i) => {
    if (c.engine.type !== 'quest' || !payable(e, p, opp, c)) return
    const tr = trigger(c), need = quest_target(c)
    if (need !== 2 || !['itemQuest', 'fieldQuest', 'spellQuest', 'resourceQuest'].includes(tr)) return
    const q = after_pay(e, p, c); q.quests = [...p.quests, { card: c, progress: 0, target: need, completed: false, rewarded: false }]
    if (q.mana < keep) return
    for (const x of q.hand) {
      const ev = card_events(x)
      if (!ev.some(([a, b]) => a === tr && b === 1) || !ev.some(([a, b]) => a === 'any' && b === 1)) continue
      if (!specs(x).some((s) => s.op === 'questStep' && !truthy(get(s, 'conditions', null)))) continue
      if (e._effective_cost(q, x) > q.mana - keep || !payable(e, q, opp, x) || !draw_sequence_safe(q, ev)) continue
      const v = value(e, q, opp, x)
      if (v != null && v <= 0.25) continue
      if (!p.units.some((u) => u)) continue
      const score = 4 - e._effective_cost(p, c) * 0.5 - e._effective_cost(q, x) * 0.5
      if (best == null || score > best[0]) best = [score, i, c, x]
    }
  })
  return best
}
function deploy_field_plan(e, p, opp) {
  if (p.units.some((u) => u) || e.round_num >= 6 || p.quests.length) return null
  const keep = reserve_target(e, p, opp)
  const units = []
  p.hand.forEach((c, i) => { if (c.engine.type === 'unit' && e._effective_cost(p, c) <= p.mana - keep) { const v = value(e, p, opp, c); if (v == null || value(e, p, opp, c) > 0.25) units.push([i, c]) } })
  if (units.length !== 1) return null
  const [i, c] = units[0], eng = c.engine
  const q = after_pay(e, p, c); q.units = [...p.units]
  const lane = e.quiet(() => e._choose_deploy_lane(p, opp, c, [1, 0, 2]))
  const hp = Math.trunc(Number(eng.hp))
  q.units[lane] = new Unit({ card: c, owner: p.pid, lane, max_hp: hp, hp, base_atk: Math.trunc(Number(eng.atk)) })
  let best = null
  for (const x of q.hand) {
    if (x.engine.type !== 'field' || !specs(x).some((s) => s.event === 'static')) continue
    if (e._effective_cost(q, x) > q.mana - keep || e.quiet(() => e._choose_field_lane(q, opp, x)) !== lane) continue
    if (!draw_sequence_safe(p, [...card_events(c), ...card_events(x)])) continue
    const v = field_value(e, q, opp, x, lane), old = field_value(e, p, opp, x, lane)
    if (v < 1.5 || v - old < 1.5) continue
    if (best == null || v > best[0]) best = [v, i, c, x]
  }
  return best
}
function pay_followup(e, p, opp, c) {
  if (e._resolve_deck_out_winner() != null || idx(p.hand, c) < 0 || !payable(e, p, opp, c)) return false
  const v = value(e, p, opp, c)
  if (e._effective_cost(p, c) > p.mana - reserve_target(e, p, opp) || (v != null && v <= 0.25)) return false
  return e._play_card_from_hand(p, opp, idx(p.hand, c))
}
function b33_combat(e, p, opp) {
  for (const l of [1, 0, 2]) {
    if (e._resolve_deck_out_winner() != null) return
    const u = p.units[l]
    if (!u || !opp.units[l] || !u.ready || u.attacked_this_round) continue
    let [yes] = attack_decision(e, p, opp, u)
    if (yes && project_exchange(e, p, opp, u)[0].lethal && !draw_sequence_safe(p, [['killQuest', 1]])) yes = false
    if (yes) e._attack(p, opp, u)
  }
}
function paired_action(e, p, opp) {
  if (e._resolve_deck_out_winner() != null) return false
  const d = discount_plan(e, p, opp)
  if (d) {
    const [, , c] = d
    e._maybe_use_leader(p, opp)
    if (p.leader_used) {
      if (e._resolve_deck_out_winner() == null && idx(p.hand, c) >= 0 && payable(e, p, opp, c) && e._effective_cost(p, c) <= p.mana - reserve_target(e, p, opp) && (value(e, p, opp, c) == null || value(e, p, opp, c) > 0.25)) {
        e._play_card_from_hand(p, opp, idx(p.hand, c))
      }
      return true
    }
  }
  for (const selector of [quest_step_plan, deploy_field_plan]) {
    const plan = selector(e, p, opp)
    if (plan) {
      const [, i, , x] = plan
      if (e._play_card_from_hand(p, opp, i)) { pay_followup(e, p, opp, x); return true }
    }
  }
  if (p.hand.some((c) => c.id === 'bld_tavern_3')) {
    const plan = best_move(e, p, opp, true)
    if (plan && plan[plan.length - 1] && b32r_execute_move(e, p, opp, true)) {
      const tavern = p.hand.find((x) => x.id === 'bld_tavern_3') ?? null
      if (tavern) pay_followup(e, p, opp, tavern)
      return true
    }
  }
  let best = null
  p.hand.forEach((c, i) => { const plan = attachment_move_plan(e, p, opp, c); if (plan && (best == null || plan[0] > best[0])) best = [...plan, i, c] })
  if (best) {
    const [, src, dest, i, c] = best
    if (e._play_card_from_hand(p, opp, i)) {
      const u = p.units[src]
      if (e._resolve_deck_out_winner() == null && u && u.attachments.some((a) => a === c || a.id === c.id) && e._can_normal_move(p, opp, u, dest) && p.mana - (e._unit_has_free_move(p, opp, u) ? 0 : 1) >= reserve_target(e, p, opp) && direct_draw_safe(p, [], 'moveQuest')) e._normal_move_unit(p, opp, u, dest)
      return true
    }
  }
  return false
}
export const b33 = { payable, draw_sequence_safe, card_events, value, after_pay, discount_plan, leader_allowed: b33_leader_allowed, early_leader: b32r_early_leader, leader_target: b32r_leader_target, execute_move: b32r_execute_move, attachment_move_plan, quest_step_plan, deploy_field_plan, combat: b33_combat, paired_action }
