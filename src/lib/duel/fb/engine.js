/**
 * Crystal Duel FB-01 engine — a JS port of the reference Python simulator
 * (crystal_duel_simulator.py, CD892-R6.4.3) with the owner-approved "owner_a_v1" profile layered on top
 * (experimental_approved_a.ApprovedA: CenterDelay, FreeField, RuleTrial, ScoreFive, PreDrawArchive, CounterNextOwn,
 * RoundBudget). Method names keep the reference's snake_case so each one can be checked line by line.
 * Every bot pick is a hook (this.ask): the human answers through play.js; bots use the reference pick.
 */
import { PyRandom, maxBy, minBy, sortedBy, sum, any, all, truthy, Counter, pyRound, fdiv, pmod } from './py.js'
import * as AI from './ai.js'

export const MANA_CURVE = [3, 4, 5, 6, 7, 7, 7]
export const MAX_ROUNDS = 7
export const SCORE_TARGET = 6 // owner_a_v1 wins at 5 through _resolve_score_phase (ScoreFive)
export const HAND_CAP = 8
export const MAX_ATTACHMENTS = 2
export const MAX_PETS = 1
export const PERSISTENT_ATK_CAP = 3
export const FOLLOW_CHAIN_CAP = 3
export const MILL_START_ROUND = 3
export const MILL_CAP_PER_ROUND = 2
export const CENTER_TEMP = new Set(['quest_ice_dragon', 'quest_frost_knight', 'core_story_2'])
export const COUNTER_KILL_ITEMS = new Set(['eq_meadow_staff1', 'eq_forest_sword', 'eq_forest_staff1', 'eq_forest_headTop', 'eq_mine_staff1', 'eq_mine_headMid', 'eq_swamp_body', 'eq_swamp_headMid', 'eq_desert_body', 'eq_desert_headMid', 'eq_snow_body', 'eq_snow_headMid', 'eq_volcano_body', 'eq_volcano_headMid', 'eq_shadow_body', 'eq_shadow_headMid', 'career_armor_1', 'career_boots_1', 'career_satchel_3', 'career_ring_3'])
export const POLICIES = ['legacy', 'advanced_b1', 'advanced_b2', 'advanced_b3_1', 'advanced_b3_2', 'advanced_b3_2r', 'advanced_b3_3']
const ADV = new Set(['advanced_b1', 'advanced_b2', 'advanced_b3_1', 'advanced_b3_2', 'advanced_b3_2r', 'advanced_b3_3'])

let UID = 0
/** ActiveQuest is a Python dataclass: `in` / remove compare by value */
const questEq = (a, b) => a === b || (a.card === b.card && a.progress === b.progress && a.target === b.target && a.completed === b.completed && a.rewarded === b.rewarded)
const questIn = (list, q) => list.some((x) => questEq(x, q))
const questRemove = (list, q) => { const i = list.findIndex((x) => questEq(x, q)); if (i >= 0) list.splice(i, 1) }
export const B2PLUS = new Set(['advanced_b2', 'advanced_b3_1', 'advanced_b3_2', 'advanced_b3_2r', 'advanced_b3_3'])
export const B3PLUS = new Set(['advanced_b3_1', 'advanced_b3_2', 'advanced_b3_2r', 'advanced_b3_3'])
export const B33PLUS = new Set(['advanced_b3_2', 'advanced_b3_2r', 'advanced_b3_3'])
export class Unit {
  constructor({ card, owner, lane, max_hp, hp, base_atk }) {
    this.uid = ++UID
    this.card = card; this.owner = owner; this.lane = lane; this.max_hp = max_hp; this.hp = hp; this.base_atk = base_atk
    this.ready = false; this.moved_this_round = false; this.attacked_this_round = false
    this.temp_atk = 0; this.persistent_atk = 0; this.temper_used_round = -1; this.shield = 0; this.poison = false
    this.frozen_until_round = 0; this.armor_used_round = -1; this.counter_heal_used_round = -1
    this.move_bonus_used_round = -1; this.move_ready_used_round = -1; this.freeze_proc_round = -1; this.poison_proc_round = -1
    this.attachments = []
  }
  get eng() { return this.card.engine }
  get family() { return this.eng.family || this.card.tribe || '' }
  get is_glow() { return this.card.form === 'เรืองแสง' || this.card.subtype === 'มอนสเตอร์เรืองแสง' || this.card.id.endsWith('_glow') }
  has_pet() { return this.attachments.some((a) => a.subtype === 'คู่หู' || a.engine.source === 'สัตว์เลี้ยง') }
  has_equip() { return this.attachments.some((a) => a.subtype === 'อุปกรณ์' || a.engine.category === 'อุปกรณ์') }
  has_attachment() { return this.attachments.length > 0 }
}
export class ActiveQuest {
  constructor(card, target = 2) { this.card = card; this.progress = 0; this.target = target; this.completed = false; this.rewarded = false }
}
export class PlayerState {
  constructor({ pid, deck_id, leader_card, deck }) {
    Object.assign(this, { pid, deck_id, leader_card, deck })
    this.hand = []; this.grave = []; this.banished = []; this.units = [null, null, null]; this.fields = [null, null, null]; this.quests = []
    this.score = 0; this.mana = 0; this.discount_next = 0; this.tactics_played_this_turn = 0
    this.leader_used = false; this.emergency_archive_used = false; this.chronicler_archive_used = false
    this.milled_taken_total = 0; this.mill_dealt_this_round = 0; this.strip_dealt_this_round = 0
    this.ninja_used_this_round = false; this.merchant_proc_round = -1; this.spells_played_ge2 = 0
    this.deck_out_lost = false; this.auto_decline_reaction = false
    this.cards_played = new Set(); this.cards_eligible = new Set(); this.cards_resolved = new Set(); this.cards_effective = new Set(); this.cards_triggered = new Set()
    this.played_counts = new Counter(); this.eligible_counts = new Counter(); this.resolved_counts = new Counter(); this.effective_counts = new Counter()
  }
}

export class Engine {
  /**
   * opening_bonus_seat: 0 = seat 0 gets +1 mana in round 1 (canonical). policies: one of POLICIES per seat.
   * hooks (optional): { ask(kind, pid, payload, botAnswer) → answer, event(ev) } — ask lets a human seat answer a pick.
   */
  constructor(cards_by_id, { opening_bonus_seat = 0, policies = ['legacy', 'legacy'], hooks = null } = {}) {
    if (policies.length !== 2 || policies.some((p) => !POLICIES.includes(p))) throw new Error('Explicit supported policy required for each seat')
    this.policies = [...policies]
    this.cards_by_id = cards_by_id
    this.opening_bonus_seat = opening_bonus_seat
    this.feature_hits = new Counter()
    this.active_turn_pid = null
    this._in_pre_score_phase = false
    this._action_depth = 0
    this._reaction_used_in_action = false
    this._current_action_actor_pid = null
    this.reaction_controller = null
    this.diagnostics = null
    this.hooks = hooks
    this.profile = 'r07_counter_kill_items'
    this.trial_events = []
    // CenterDelay
    this.pending = []; this.natural = false; this.direct = false
    this.pending_discount = {}
    this.field_controller = null
    this.archive_controller = null
    this.probing = 0
  }
  /** run fn without asking any human (AI lookahead, legality previews) */
  quiet(fn) { this.probing++; try { return fn() } finally { this.probing-- } }
  /** a pick point: a human seat answers through hooks.ask, otherwise the reference (bot) pick is used */
  ask(kind, pid, payload, bot) {
    if (this.hooks?.ask && !this.probing && (!this.hooks.isHuman || this.hooks.isHuman(pid))) { const v = this.hooks.ask(kind, pid, payload, bot); if (v !== undefined) return v }
    return typeof bot === 'function' ? bot() : bot
  }
  emit(ev) { this.hooks?.event?.(ev) }

  /* ---------- telemetry ---------- */
  _record_played(p, card_id) {
    if (!card_id) return
    p.cards_played.add(card_id); p.played_counts.add(card_id)
  }
  _record_telemetry(p, card_id, eligible = false, resolved = false, effective = false) {
    if (!card_id) return
    if (effective) { resolved = true; eligible = true } else if (resolved) eligible = true
    if (eligible) { p.cards_eligible.add(card_id); p.eligible_counts.add(card_id) }
    if (resolved) { p.cards_resolved.add(card_id); p.resolved_counts.add(card_id) }
    if (effective) { p.cards_effective.add(card_id); p.cards_triggered.add(card_id); p.effective_counts.add(card_id) }
  }
  _diag() {}
  _grant_shield(u, amount) {
    if (u == null || amount <= 0) return false
    const before = u.shield
    u.shield = Math.max(u.shield, amount)
    return u.shield > before
  }
  /** re-entrant action boundary: at most one paid Reaction per outer action */
  _action_scope(actor_pid, fn) {
    const is_outer = this._action_depth === 0
    if (is_outer) {
      this._action_depth = 1
      this._reaction_used_in_action = false
      this._current_action_actor_pid = this.active_turn_pid != null ? this.active_turn_pid : actor_pid
    } else this._action_depth += 1
    try { return fn() } finally {
      this._action_depth -= 1
      if (this._action_depth <= 0) { this._action_depth = 0; this._reaction_used_in_action = false; this._current_action_actor_pid = null }
    }
  }
  make_player(pid, deck_id, card_ids, leader_id, rng) {
    const deck = card_ids.map((cid) => this.cards_by_id[cid])
    rng.shuffle(deck)
    return new PlayerState({ pid, deck_id, leader_card: this.cards_by_id[leader_id], deck })
  }
  /** ApprovedA.play_game → CenterDelay.reset_trial → … → CrystalDuelEngine.play_game */
  play_game(deck_a_id, deck_a_cards, leader_a, deck_b_id, deck_b_cards, leader_b, seed) {
    this.pending = []; this.natural = false; this.direct = false; this.trial_events = []; this.pending_discount = {}
    try { return this._play_game(deck_a_id, deck_a_cards, leader_a, deck_b_id, deck_b_cards, leader_b, seed) } finally {
      this.pending = []; this.pending_discount = {}
    }
  }
  _play_game(deck_a_id, deck_a_cards, leader_a, deck_b_id, deck_b_cards, leader_b, seed) {
    UID = 0 // unit ids restart each match so a replay gives the same ids
    const rng = new PyRandom(seed)
    const p0 = this.make_player(0, deck_a_id, deck_a_cards, leader_a, rng)
    const p1 = this.make_player(1, deck_b_id, deck_b_cards, leader_b, rng)
    const players = [p0, p1]
    this.round_num = 1; this.rng = rng; this.players = players
    for (const p of players) {
      for (let i = 0; i < 5; i++) if (p.deck.length) p.hand.push(p.deck.pop())
      this._do_mulligan(p)
    }
    let winner = null, end_reason = 'score'
    for (let r = 1; r <= MAX_ROUNDS; r++) {
      [winner, end_reason] = this._execute_round(r)
      if (winner != null || end_reason === 'deck_out') break
    }
    if (winner == null && end_reason !== 'deck_out') [winner, end_reason] = this._resolve_tiebreaker()
    this.emit({ type: 'end', winner, reason: end_reason, score: [p0.score, p1.score] })
    return {
      winner, rounds: this.round_num, reason: end_reason, score: [p0.score, p1.score],
      played: [p0.cards_played, p1.cards_played], eligible: [p0.cards_eligible, p1.cards_eligible],
      resolved: [p0.cards_resolved, p1.cards_resolved], effective: [p0.cards_effective, p1.cards_effective],
      played_counts: [p0.played_counts, p1.played_counts], eligible_counts: [p0.eligible_counts, p1.eligible_counts],
      resolved_counts: [p0.resolved_counts, p1.resolved_counts], effective_counts: [p0.effective_counts, p1.effective_counts],
    }
  }
  _resolve_deck_out_winner() {
    const a = this.players[0].deck_out_lost, b = this.players[1].deck_out_lost
    if (!a && !b) return null
    if (a && b) return -1
    return a ? 1 : 0
  }
  _enforce_hand_cap(p) {
    while (p.hand.length > HAND_CAP) { const idx = this._pick_discard_index(p); p.grave.push(p.hand.splice(idx, 1)[0]) }
  }
  /** PreDrawArchive wraps the base draw: optional emergency Archive before the mandatory draw (R08b) */
  _run_start_of_turn_draw(p) {
    const need = Math.max(1, 3 - p.hand.length)
    if (this.round_num >= 2 && this._resolve_deck_out_winner() == null && this._can_use_emergency_archive(p)) {
      const choose = this.ask('predrawArchive', p.pid, { need, deck: p.deck.length }, () => (this.archive_controller ? this.archive_controller(p, need) : p.deck.length < need))
      if (choose) this._use_emergency_archive(p)
    }
    return this._run_start_of_turn_draw_base(p)
  }
  _run_start_of_turn_draw_base(p) {
    if (this.round_num < 2) return this._resolve_deck_out_winner()
    if (!p.deck.length) { p.deck_out_lost = true; return this._resolve_deck_out_winner() }
    const need = Math.max(1, 3 - p.hand.length)
    this._draw_cards(p, need, 'turn')
    return this._resolve_deck_out_winner()
  }
  /** CenterDelay marks natural center completions so their temporary ATK/Shield is queued (R02) */
  _resolve_center_control_quests(turn_order = [0, 1]) {
    const old = this.natural; this.natural = true
    try {
      for (const pid of turn_order) {
        const p = this.players[pid], opp = this.players[1 - pid]
        if (p.units[1] != null && opp.units[1] == null) {
          this._progress_quests(p, 'centerQuest', 1)
          const w = this._resolve_deck_out_winner()
          if (w != null) return w
        }
      }
      return this._resolve_deck_out_winner()
    } finally { this.natural = old }
  }
  _resolve_comeback_draw(gained, turn_order = [0, 1]) {
    if (this.round_num < 4) return this._resolve_deck_out_winner()
    for (const pid of turn_order) {
      const p = this.players[pid], opp = this.players[1 - pid]
      if (p.score < opp.score && gained[1 - pid] > 0 && p.deck.length >= 2) {
        this._draw_cards(p, 1, 'comeback')
        const w = this._resolve_deck_out_winner()
        if (w != null) return w
      }
    }
    return this._resolve_deck_out_winner()
  }
  _refill_turn_mana(p, r = null) {
    const rn = r == null ? this.round_num : r
    let base = MANA_CURVE[rn - 1]
    if (rn === 1 && p.pid === this.opening_bonus_seat) base += 1
    p.mana = base
    return base
  }
  /** ApprovedA turn: due R02 grants, pending R06b discount becomes active, no refill (RoundBudget funds at reset) */
  _execute_player_turn(pid) {
    this._apply_due()
    const p = this.players[pid], opp = this.players[1 - pid]
    p.tactics_played_this_turn = 0
    this._activate_pending_discount(p)
    this.emit({ type: 'turnStart', pid, round: this.round_num, mana: p.mana })
    let w = this._run_start_of_turn_draw(p)
    if (w != null) return [w, 'deck_out']
    this.active_turn_pid = pid
    try { this._run_turn(p, opp) } finally { this.active_turn_pid = null }
    w = this._resolve_deck_out_winner()
    if (w != null) return [w, 'deck_out']
    p.discount_next = 0
    this._enforce_hand_cap(p)
    this.emit({ type: 'turnEnd', pid })
    return [null, 'score']
  }
  /** a seat's action phase: the human seat plays through hooks; otherwise the reference AI turn */
  _run_turn(p, opp) {
    if (this.hooks?.humanTurn && this.hooks.isHuman?.(p.pid)) return this.hooks.humanTurn(this, p, opp)
    return this._run_ai_turn(p, opp)
  }
  /** base score phase + ScoreFive: 5 and higher wins (R01) */
  _resolve_score_phase() {
    let [winner, reason, gained] = this._resolve_score_phase_base()
    if (winner == null && reason !== 'deck_out' && this.round_num >= 2) {
      const [a, b] = this.players.map((p) => p.score)
      if (Math.max(a, b) >= 5 && a !== b) return [a > b ? 0 : 1, 'score', gained]
    }
    return [winner, reason, gained]
  }
  _resolve_score_phase_base() {
    const w = this._resolve_deck_out_winner()
    if (w != null) return [w, 'deck_out', [0, 0]]
    if (this.round_num < 2) return [null, 'score', [0, 0]]
    const P = this.players, gained = [0, 0]
    for (let lane = 0; lane < 3; lane++) {
      const u0 = P[0].units[lane], u1 = P[1].units[lane]
      if (u0 && !u1) gained[0] += 1
      else if (u1 && !u0) gained[1] += 1
    }
    P[0].score += gained[0]; P[1].score += gained[1]
    const s0 = P[0].score, s1 = P[1].score
    if (s0 >= SCORE_TARGET || s1 >= SCORE_TARGET) { if (s0 > s1) return [0, 'score', gained]; if (s1 > s0) return [1, 'score', gained] }
    return [null, 'score', gained]
  }
  /** RoundBudget._execute_round: both sides are funded once at the round reset */
  _execute_round(r) {
    this.round_num = r
    const P = this.players
    for (const p of P) {
      this._refill_turn_mana(p, r)
      p.discount_next = 0
      p.mill_dealt_this_round = 0
      p.strip_dealt_this_round = 0
      p.ninja_used_this_round = false
      for (const u of p.units) if (u) {
        u.ready = true; u.moved_this_round = false; u.attacked_this_round = false
        u.temp_atk = 0; u.shield = 0; u.armor_used_round = -1; u.counter_heal_used_round = -1; u.move_bonus_used_round = -1; u.move_ready_used_round = -1
      }
    }
    const turn_order = r % 2 === 1 ? [0, 1] : [1, 0]
    this.emit({ type: 'roundStart', round: r, first: turn_order[0], mana: P.map((p) => p.mana) })
    for (const pid of turn_order) {
      const [tw, tr] = this._execute_player_turn(pid)
      if (tw != null || tr === 'deck_out') return [tw, tr]
    }
    this._resolve_end_of_round_triggers(turn_order)
    let w = this._resolve_deck_out_winner()
    if (w != null) return [w, 'deck_out']
    if (r >= 2) {
      const [sw, sr, gained] = this._resolve_score_phase()
      this.emit({ type: 'score', round: r, gained, score: P.map((p) => p.score) })
      if (sw != null || sr === 'deck_out') return [sw, sr]
      w = this._resolve_center_control_quests(turn_order); if (w != null) return [w, 'deck_out']
      w = this._resolve_comeback_draw(gained, turn_order); if (w != null) return [w, 'deck_out']
    } else {
      w = this._resolve_center_control_quests(turn_order); if (w != null) return [w, 'deck_out']
    }
    this._clear_expired_freezes(r)
    for (const p of P) { p.mana = 0; p.discount_next = 0 }
    return [null, 'score']
  }
  _resolve_tiebreaker() {
    const w = this._resolve_deck_out_winner()
    if (w != null) return [w, 'deck_out']
    const P = this.players, s0 = P[0].score, s1 = P[1].score
    if (s0 !== s1) return [s0 > s1 ? 0 : 1, 'tiebreak']
    const c0 = P[0].units.filter(Boolean).length, c1 = P[1].units.filter(Boolean).length
    if (c0 !== c1) return [c0 > c1 ? 0 : 1, 'tiebreak']
    const h0 = sum(P[0].units.filter(Boolean), (u) => u.hp), h1 = sum(P[1].units.filter(Boolean), (u) => u.hp)
    if (h0 !== h1) return [h0 > h1 ? 0 : 1, 'tiebreak']
    return [-1, 'draw']
  }

  /* ---------- helpers & rule primitives ---------- */
  /** the reference bot mulligan; a human seat picks the hand indexes to return */
  _do_mulligan(p) {
    const bot = () => {
      const unit_count = p.hand.filter((c) => c.engine.type === 'unit' && c.mana <= 3).length
      const keep = [], ret = []
      for (let i = 0; i < p.hand.length; i++) {
        const c = p.hand[i], t = c.engine.type
        if (t === 'unit' && c.mana <= 3) keep.push(i)
        else if (t === 'quest' && c.mana <= 2 && keep.length >= 2) keep.push(i)
        else if (t === 'field' && c.mana <= 2 && unit_count >= 2) keep.push(i)
        else ret.push(i)
      }
      return ret
    }
    const ret = this.ask('mulligan', p.pid, { hand: p.hand.map((c) => c.id) }, bot)
    const retSet = new Set(ret)
    const to_return = p.hand.filter((_, i) => retSet.has(i))
    if (to_return.length) {
      p.hand = p.hand.filter((_, i) => !retSet.has(i))
      for (let i = 0; i < to_return.length; i++) if (p.deck.length) p.hand.push(p.deck.pop())
      p.deck.push(...to_return)
      this.rng.shuffle(p.deck)
    }
  }
  _draw_cards(p, n, source = 'ability') {
    if (n <= 0) return 0
    let drawn = 0
    for (let i = 0; i < n; i++) {
      if (p.deck_out_lost) break
      if (!p.deck.length) { p.deck_out_lost = true; break }
      const c = p.deck.pop()
      if (p.hand.length >= HAND_CAP) p.grave.push(c)
      else p.hand.push(c)
      drawn += 1
    }
    if (drawn > 0 || p.deck_out_lost) this.emit({ type: 'draw', side: p.pid, n: drawn, source, out: p.deck_out_lost })
    if (source === 'ability' && drawn > 0 && !p.deck_out_lost && this._resolve_deck_out_winner() == null) this._progress_quests(p, 'drawQuest', 1)
    return drawn
  }
  _pick_discard_index(p) {
    let best_i = 0, best = -999
    p.hand.forEach((c, i) => { const sc = c.mana * 2 + (c.engine.type !== 'unit' ? 3 : 0); if (sc > best) { best = sc; best_i = i } })
    return this.ask('handCap', p.pid, { hand: p.hand.map((c) => c.id) }, best_i)
  }
  _is_tactic(card) { return card.engine.type === 'spell' || card.engine.type === 'resource' }
  _effective_cost(p, card, is_follow = false) {
    const base = Math.trunc(Number(card.engine.cost ?? card.mana ?? 0))
    const tax = this._is_tactic(card) && !is_follow && p.tactics_played_this_turn >= 1 ? 1 : 0
    const raw = base + tax
    if (p.discount_next > 0 && raw > 1) return Math.max(1, raw - Math.min(2, p.discount_next))
    return raw
  }
  _pay_mana(p, card, is_follow = false) {
    const cost = this._effective_cost(p, card, is_follow)
    if (p.mana < cost) return false
    p.mana -= cost
    const raw = Math.trunc(Number(card.engine.cost ?? 0)) + (this._is_tactic(card) && !is_follow && p.tactics_played_this_turn >= 1 ? 1 : 0)
    if (p.discount_next > 0 && raw > 1) p.discount_next = 0
    if (this._is_tactic(card) && !is_follow) p.tactics_played_this_turn += 1
    return true
  }
  _parse_conditions(conds) {
    const out = []
    for (const c of conds || []) {
      if (Array.isArray(c) && c.length >= 1) out.push([c[0], c.length > 1 ? c[1] : null])
      else if (typeof c === 'string') out.push([c, null])
    }
    return out
  }
  _split_conditions(conds, target = null, lane = null, unit = null) {
    const general = [], target_only = []
    for (const [cname, cval] of this._parse_conditions(conds)) {
      if (['behind', 'grave', 'ownField', 'otherTribe', 'ownPresent'].includes(cname)) general.push([cname, cval])
      else if (cname === 'tribe') general.push([cname, cval])
      else if (cname === 'enemyHp' || cname === 'injuredEnemy') (target === 'enemy' ? target_only : general).push([cname, cval])
      else if (['center', 'outer', 'contested'].includes(cname)) ((target === 'enemy' || target === 'ally') && lane == null ? target_only : general).push([cname, cval])
      else if (cname === 'attached') ((target === 'ally' && unit == null) || target === 'nearAlly' ? target_only : general).push([cname, cval])
      else general.push([cname, cval])
    }
    return [general, target_only]
  }
  _filter_enemy_candidates(p, opp, cands, target_conds = null) {
    let f = [...cands]
    for (const [cname, cval] of this._parse_conditions(target_conds)) {
      if (cname === 'center') f = f.filter((u) => u.lane === 1)
      else if (cname === 'outer') f = f.filter((u) => u.lane === 0 || u.lane === 2)
      else if (cname === 'contested') f = f.filter((u) => p.units[u.lane] != null)
      else if (cname === 'injuredEnemy') f = f.filter((u) => u.hp < u.max_hp)
      else if (cname === 'enemyHp') { const thr = cval != null ? Math.trunc(Number(cval)) : 4; f = f.filter((u) => u.hp >= thr) }
    }
    return f
  }
  _filter_ally_candidates(p, opp, cands, target_conds = null, tribe_filter = null) {
    let f = [...cands]
    for (const [cname, cval] of this._parse_conditions(target_conds)) {
      if (cname === 'center') f = f.filter((u) => u.lane === 1)
      else if (cname === 'outer') f = f.filter((u) => u.lane === 0 || u.lane === 2)
      else if (cname === 'contested') f = f.filter((u) => opp.units[u.lane] != null)
      else if (cname === 'attached') f = f.filter((u) => u.has_attachment())
      else if (cname === 'tribe') f = f.filter((u) => u.family === cval)
    }
    if (tribe_filter != null) f = f.filter((u) => u.family === tribe_filter)
    return f
  }
  _check_general_conditions(p, opp, general_conds, unit = null, lane = null, target_hint = null) {
    if (lane == null && unit != null) lane = unit.lane
    const ENEMYISH = ['enemy', 'enemyLane', 'nearEnemy']
    for (const [cname, cval] of general_conds) {
      if (cname === 'center') {
        if (lane != null) { if (lane !== 1) return false }
        else if (ENEMYISH.includes(target_hint)) { if (opp.units[1] == null) return false }
        else if (p.units[1] == null) return false
      } else if (cname === 'outer') {
        if (lane != null) { if (lane !== 0 && lane !== 2) return false }
        else if (ENEMYISH.includes(target_hint)) { if (opp.units[0] == null && opp.units[2] == null) return false }
        else if (p.units[0] == null && p.units[2] == null) return false
      } else if (cname === 'contested') {
        if (lane != null) { if (!(p.units[lane] && opp.units[lane])) return false }
        else if (![0, 1, 2].some((l) => p.units[l] && opp.units[l])) return false
      } else if (cname === 'tribe') {
        if (unit != null && (target_hint === 'ownLane' || target_hint === 'self')) { if (unit.family !== cval) return false }
        else if (!p.units.some((u) => u && u.family === cval)) return false
      } else if (cname === 'otherTribe') {
        if (!p.units.some((u) => u && u !== unit && u.family === cval)) return false
      } else if (cname === 'behind') {
        if (p.score >= opp.score) return false
      } else if (cname === 'injuredEnemy') {
        if (lane != null) { if (opp.units[lane] == null || opp.units[lane].hp >= opp.units[lane].max_hp) return false }
        else if (!opp.units.some((u) => u && u.hp < u.max_hp)) return false
      } else if (cname === 'attached') {
        if (unit != null) { if (!unit.has_attachment()) return false }
        else if (!p.units.some((u) => u && u.has_attachment())) return false
      } else if (cname === 'grave') {
        const min_g = cval != null ? Math.trunc(Number(cval)) : 2
        if (p.grave.filter((c) => c.engine.type === 'unit').length < min_g) return false
      } else if (cname === 'ownField') {
        if (!p.fields.some((f) => f != null)) return false
      } else if (cname === 'enemyHp') {
        const thr = cval != null ? Math.trunc(Number(cval)) : 4
        if (lane != null) { if (opp.units[lane] == null || opp.units[lane].hp < thr) return false }
        else if (!opp.units.some((u) => u && u.hp >= thr)) return false
      } else if (cname === 'ownPresent') {
        if (lane != null) { if (p.units[lane] == null) return false }
        else if (!p.units.some((u) => u != null)) return false
      }
    }
    return true
  }
  _check_conditions(p, opp, conds, unit = null, lane = null, target_hint = null) {
    if (!conds || !conds.length) return true
    if (lane == null && unit != null) lane = unit.lane
    const [general, target_conds] = this._split_conditions(conds, target_hint, lane, unit)
    if (!this._check_general_conditions(p, opp, general, unit, lane, target_hint)) return false
    if (target_conds.length) {
      if (target_hint === 'enemy') { if (!this._filter_enemy_candidates(p, opp, opp.units.filter((u) => u != null), target_conds).length) return false }
      else if (target_hint === 'ally') { if (!this._filter_ally_candidates(p, opp, p.units.filter((u) => u != null), target_conds).length) return false }
      else if (target_hint === 'nearAlly') { if (lane == null || this._pick_near_ally(p, lane, 'shield', target_conds, unit, 1, null, 1, true) == null) return false }
      else if (target_hint === 'nearEnemy') { if (lane == null || this._pick_near_enemy(opp, lane, target_conds, 'hit', 1, false, 0, true) == null) return false }
    }
    return true
  }
  _collect_static_atk_contributors(p, opp, u) {
    const contribs = new Map()
    const add = (cid, val) => { if (val > 0) contribs.set(cid, (contribs.get(cid) || 0) + val) }
    const eng = u.eng, ab = eng.ability
    if (ab === 'armorCenter' && u.lane === 1) add(u.card.id, Math.trunc(Number(eng.centerGuardPower ?? 0)))
    else if (ab === 'middlePower' && u.lane === 1) add(u.card.id, 1)
    else if (ab === 'pack' && p.units.some((o) => o && o !== u && o.family === 'สัตว์ป่า')) add(u.card.id, 1)
    else if (ab === 'petGuard' && u.has_pet()) add(u.card.id, Math.trunc(Number(eng.petPower ?? 1)))
    else if (ab === 'generic') {
      const sp = eng.spec
      if (sp && sp.event === 'static' && sp.op === 'buff' && this._check_conditions(p, opp, sp.conditions || [], u, u.lane, sp.target ?? null)) add(u.card.id, Math.trunc(Number(sp.n ?? 1)))
    }
    for (const a of u.attachments) {
      const ae = a.engine
      if (ae.ability === 'power2') add(a.id, 2)
      for (const s of [ae.spec, ae.auraSpec]) if (s && s.event === 'static' && s.op === 'buff' && this._check_conditions(p, opp, s.conditions || [], u, u.lane, s.target ?? null)) add(a.id, Math.trunc(Number(s.n ?? 1)))
    }
    const fld = p.fields[u.lane]
    if (fld) {
      const fe = fld.engine, fab = fe.ability
      if (fab === 'contested1' && opp.units[u.lane]) add(fld.id, 1)
      else if (fab === 'forgeGym' && opp.units[u.lane] && u.has_equip()) add(fld.id, Math.trunc(Number(fe.gymPower ?? 1)))
      else if (fab === 'millTower' && opp.units[u.lane] && u.is_glow) add(fld.id, Math.trunc(Number(fe.glowContestPower ?? 1)))
      for (const s of [fe.spec, fe.auraSpec]) if (s && s.event === 'static' && s.op === 'buff' && this._check_conditions(p, opp, s.conditions || [], u, u.lane, s.target ?? null)) add(fld.id, Math.trunc(Number(s.n ?? 1)))
    }
    return [...contribs.entries()]
  }
  _get_unit_atk(p, opp, u) {
    let atk = u.base_atk + u.temp_atk + Math.min(PERSISTENT_ATK_CAP, u.persistent_atk)
    for (const [, b] of this._collect_static_atk_contributors(p, opp, u)) atk += b
    return Math.max(0, atk)
  }
  _collect_static_armor_contributors(p, opp, u) {
    if (u.armor_used_round === this.round_num) return []
    const contribs = new Map()
    const setMax = (cid, val) => { if (val > 0) contribs.set(cid, Math.max(contribs.get(cid) || 0, val)) }
    const eng = u.eng, ab = eng.ability
    if (ab === 'armor') setMax(u.card.id, 1)
    else if (ab === 'armorCenter' && u.lane === 1) setMax(u.card.id, 1)
    else if (ab === 'petGuard' && u.has_pet()) setMax(u.card.id, 1)
    else if (ab === 'generic') {
      const sp = eng.spec
      if (sp && sp.event === 'static' && sp.op === 'armor' && this._check_conditions(p, opp, sp.conditions || [], u, u.lane, sp.target ?? null)) setMax(u.card.id, Math.trunc(Number(sp.n ?? 1)))
    }
    for (const a of u.attachments) {
      const ae = a.engine
      if (ae.ability === 'armor') setMax(a.id, 1)
      for (const s of [ae.spec, ae.auraSpec]) if (s && s.event === 'static' && s.op === 'armor' && this._check_conditions(p, opp, s.conditions || [], u, u.lane, s.target ?? null)) setMax(a.id, Math.trunc(Number(s.n ?? 1)))
    }
    const fld = p.fields[u.lane]
    if (fld) for (const s of [fld.engine.spec, fld.engine.auraSpec]) if (s && s.event === 'static' && s.op === 'armor' && this._check_conditions(p, opp, s.conditions || [], u, u.lane, s.target ?? null)) setMax(fld.id, Math.trunc(Number(s.n ?? 1)))
    return [...contribs.entries()]
  }
  _unit_has_armor(p, opp, u) {
    const c = this._collect_static_armor_contributors(p, opp, u)
    return c.length ? Math.max(...c.map(([, v]) => v)) : 0
  }

  _collect_static_free_move_contributors(p, opp, u) {
    const cids = []
    const add = (cid) => { if (!cids.includes(cid)) cids.push(cid) }
    if (u.eng.ability === 'freeMove') add(u.card.id)
    const sp = u.eng.spec
    if (sp && sp.event === 'static' && sp.op === 'freeMove' && this._check_conditions(p, opp, sp.conditions || [], u, u.lane, sp.target ?? null)) add(u.card.id)
    for (const a of u.attachments) for (const s of [a.engine.spec, a.engine.auraSpec]) if (s && s.event === 'static' && s.op === 'freeMove' && this._check_conditions(p, opp, s.conditions || [], u, u.lane, s.target ?? null)) add(a.id)
    const fld = p.fields[u.lane]
    if (fld) for (const s of [fld.engine.spec, fld.engine.auraSpec]) if (s && s.event === 'static' && s.op === 'freeMove' && this._check_conditions(p, opp, s.conditions || [], u, u.lane, s.target ?? null)) add(fld.id)
    return cids
  }
  _unit_has_free_move(p, opp, u) { return this._collect_static_free_move_contributors(p, opp, u).length > 0 }
  _adjacent_lanes(lane) { return [lane - 1, lane + 1].filter((l) => l >= 0 && l <= 2) }
  /** single-target adjacent rule; with two legal neighbours the acting human picks (probe = legality check only) */
  _pick_near_ally(p, lane, op, conds = null, source_unit = null, n = 1, bonus_op = null, bonus_n = 1, probe = false) {
    let cands = this._adjacent_lanes(lane).filter((l) => p.units[l] != null).map((l) => p.units[l])
    const opp = this.players[1 - p.pid]
    if (conds && conds.length) cands = this._filter_ally_candidates(p, opp, cands, this._parse_conditions(conds))
    if (!cands.length) return null
    if (cands.length === 1) return cands[0]
    const bot = () => {
      if (B2PLUS.has(this.policies[p.pid])) return maxBy(cands, (u) => AI.b2.ally_combo_value(this, p, opp, u, op, n, false, bonus_op, bonus_n))
      let s
      if (op === 'heal') s = sortedBy(cands, (u) => [-(u.max_hp - u.hp), u.lane])
      else if (op === 'buff') s = sortedBy(cands, (u) => [-(u.ready && opp.units[u.lane] ? 1 : 0), -u.base_atk, u.lane])
      else s = sortedBy(cands, (u) => [-(opp.units[u.lane] ? 1 : 0), u.hp, u.lane])
      return s[0]
    }
    if (probe) return cands[0]
    return this.pickUnit('ally', p.pid, cands, bot, { op, lane })
  }
  _pick_near_enemy(opp, lane, conds = null, op = 'hit', n = 1, injured = false, extra = 0, probe = false) {
    let cands = this._adjacent_lanes(lane).filter((l) => opp.units[l] != null).map((l) => opp.units[l])
    const p = this.players[1 - opp.pid]
    if (conds && conds.length) cands = this._filter_enemy_candidates(p, opp, cands, conds)
    if (!cands.length) return null
    if (probe) return cands[0]
    const bot = () => {
      if (B2PLUS.has(this.policies[p.pid])) return maxBy(cands, (u) => AI.b2.enemy_value(this, p, opp, u, op, n, injured, extra))
      return sortedBy(cands, (u) => [u.hp, u.lane])[0]
    }
    return this.pickUnit('enemy', p.pid, cands, bot, { op, lane, n })
  }
  /** a unit pick: the human seat chooses among the legal units (by lane); the bot keeps the reference choice */
  pickUnit(kind, pid, cands, bot, info = {}) {
    if (cands.length === 1) return cands[0]
    const lanes = cands.map((u) => [u.owner, u.lane])
    const v = this.ask('pick:' + kind, pid, { ...info, options: lanes }, () => { const u = bot(); return u ? [u.owner, u.lane] : null })
    if (v == null) return null
    return cands.find((u) => u.owner === v[0] && u.lane === v[1]) ?? null
  }
  _heal_unit(p, u, amount) {
    if (!u || amount <= 0) return 0
    const before = u.hp
    u.hp = Math.min(u.max_hp, u.hp + amount)
    const healed = u.hp - before
    if (healed > 0) this.emit({ type: 'heal', side: p.pid, lane: u.lane, card: u.card.id, n: healed })
    if (healed > 0) this._progress_quests(p, 'healQuest', 1)
    return healed
  }
  _is_frozen(u) { return u != null && u.frozen_until_round >= this.round_num }
  _clear_expired_freezes(round_num = null) {
    const r = round_num == null ? this.round_num : round_num
    for (const p of this.players) for (const u of p.units) if (u && u.frozen_until_round <= r) u.frozen_until_round = 0
  }
  _apply_freeze(target, extra_rounds = 0) {
    if (target == null) return 0
    const until = this.round_num + Math.max(0, Math.trunc(extra_rounds))
    target.frozen_until_round = Math.max(target.frozen_until_round, until)
    return target.frozen_until_round
  }
  _apply_mitigation(attacker_p, defender_p, target, dmg, is_combat, deferred = null) {
    if (dmg <= 0) return 0
    if (is_combat) {
      const arm = this._collect_static_armor_contributors(defender_p, attacker_p, target)
      if (arm.length) {
        const a = Math.max(...arm.map(([, v]) => v)), raw = dmg
        dmg = Math.max(1, raw - a)
        target.armor_used_round = this.round_num
        for (const [cid, v] of arm) {
          const reduced = raw - Math.max(1, raw - v)
          if (deferred != null) deferred.set(cid, (deferred.get(cid) || false) || reduced > 0)
          else this._record_telemetry(defender_p, cid, true, true, reduced > 0)
        }
      }
    }
    if (target.shield > 0 && dmg > 0) { const absorbed = Math.min(target.shield, dmg); dmg -= absorbed; target.shield = 0 }
    return dmg
  }
  _can_defender_react(defender, attacker) {
    if (this._in_pre_score_phase || this._reaction_used_in_action) return false
    if (defender.pid === attacker.pid) return false
    const active = this.active_turn_pid != null ? this.active_turn_pid : this._current_action_actor_pid
    if (active != null && defender.pid === active) return false
    if (defender.auto_decline_reaction) return false
    return true
  }
  _damage_unit(attacker_p, defender_p, target, amount, is_combat = false, allow_reaction = true, banish_on_kill = false) {
    if (amount <= 0 || target == null || defender_p.units[target.lane] !== target) return [0, false]
    return this._action_scope(attacker_p.pid, () => {
      let dmg = amount, deferred_heal = 0, deferred_ping = 0
      if (allow_reaction && this._can_defender_react(defender_p, attacker_p)) {
        [dmg, deferred_heal, deferred_ping] = this._maybe_trigger_reaction(defender_p, attacker_p, target, dmg, is_combat)
        if (this._resolve_deck_out_winner() != null) return [0, false]
      }
      dmg = this._apply_mitigation(attacker_p, defender_p, target, dmg, is_combat)
      let hp_lost = 0, died = false
      if (dmg > 0) {
        target.hp -= dmg; hp_lost = dmg
        this.emit({ type: 'damage', side: defender_p.pid, lane: target.lane, card: target.card.id, n: dmg, combat: is_combat })
        if (target.hp <= 0) { died = true; this._kill_unit(defender_p, attacker_p, target, banish_on_kill) }
      }
      if (deferred_heal > 0 && !died && defender_p.units[target.lane] === target) this._heal_unit(defender_p, target, deferred_heal)
      if (deferred_ping > 0) {
        const victim = attacker_p.units[target.lane]
        if (victim) this._damage_unit(defender_p, attacker_p, victim, deferred_ping, false, false)
      }
      return [hp_lost, died]
    })
  }
  /** RoundBudget wrapper is telemetry only; returns [reduced_dmg, deferred_heal, deferred_ping] */
  _maybe_trigger_reaction(defender, attacker, target, dmg, is_combat = false) {
    if (dmg <= 0 || !this._can_defender_react(defender, attacker)) return [dmg, 0, 0]
    const legal = []
    defender.hand.forEach((c, i) => { if (c.engine.type === 'reaction' && defender.mana >= Math.trunc(Number(c.engine.cost))) legal.push(i) })
    if (!legal.length) return [dmg, 0, 0]
    const bot = () => {
      if (this.reaction_controller != null) { const ch = this.reaction_controller(defender, attacker, target, dmg, legal); return ch != null && legal.includes(ch) ? ch : null }
      if (ADV.has(this.policies[defender.pid])) return AI.choose_reaction(this, defender, attacker, target, dmg, legal, is_combat)
      let best_idx = null, best_val = 0
      for (const i of legal) {
        const eng = defender.hand[i].engine
        let prev = Math.trunc(Number(eng.reactionPower ?? 1))
        if (eng.behindPrevent && defender.score < attacker.score) prev = Math.max(prev, Math.trunc(Number(eng.behindPrevent)))
        if (eng.centerPrevent && target.lane === 1) prev = Math.max(prev, Math.trunc(Number(eng.centerPrevent)))
        const would_die = dmg >= target.hp
        const saved = would_die && dmg - prev < target.hp
        const post_hp = target.hp - Math.max(0, dmg - prev)
        const heal_val = post_hp > 0 ? Math.min(Math.max(0, target.max_hp - post_hp), Math.trunc(Number(eng.reactionHeal ?? 0))) * 1.5 : 0
        const cleanse_val = eng.reactionCleanse && target.poison && post_hp > 0 ? 2.5 : 0
        const val = Math.min(dmg, prev) * 2 + (saved ? 5 : 0) + heal_val + cleanse_val + Math.trunc(Number(eng.reactionDraw ?? 0)) * 3 + Math.trunc(Number(eng.reactionPing ?? 0)) * 2 + Math.trunc(Number(eng.reactionBuff ?? 0)) * 1.5
        if (val > best_val && (saved || val >= 4)) { best_val = val; best_idx = i }
      }
      return best_idx
    }
    const pick = this.ask('reaction', defender.pid, { options: legal.map((i) => defender.hand[i].id), legal, target: [target.owner, target.lane], dmg, combat: is_combat, attacker: attacker.pid }, bot)
    const best_idx = pick != null && legal.includes(pick) ? pick : null
    if (best_idx == null) return [dmg, 0, 0]
    const rc = defender.hand.splice(best_idx, 1)[0], eng = rc.engine
    defender.mana -= Math.trunc(Number(eng.cost))
    this._reaction_used_in_action = true
    defender.grave.push(rc)
    this._record_played(defender, rc.id)
    this.feature_hits.add('reaction_played')
    this.emit({ type: 'reaction', side: defender.pid, card: rc.id, lane: target.lane })
    let prev = Math.trunc(Number(eng.reactionPower ?? 1))
    if (eng.behindPrevent && defender.score < attacker.score) prev = Math.max(prev, Math.trunc(Number(eng.behindPrevent)))
    if (eng.centerPrevent && target.lane === 1) prev = Math.max(prev, Math.trunc(Number(eng.centerPrevent)))
    const new_dmg = Math.max(0, dmg - prev)
    const was_poisoned = target.poison
    if (eng.reactionCleanse) target.poison = false
    const cleansed = was_poisoned && !target.poison
    const rbuff = Math.trunc(Number(eng.reactionBuff || 0))
    if (rbuff) target.temp_atk += rbuff
    const rdraw = Math.trunc(Number(eng.reactionDraw || 0))
    let drew_eff = false
    if (rdraw) { const drawn = this._draw_cards(defender, rdraw, 'ability'); drew_eff = drawn > 0 || defender.deck_out_lost }
    const deferred_heal = Math.trunc(Number(eng.reactionHeal || 0)), deferred_ping = Math.trunc(Number(eng.reactionPing || 0))
    const eff = new_dmg < dmg || cleansed || rbuff !== 0 || drew_eff
    this._record_telemetry(defender, rc.id, true, true, eff)
    return [new_dmg, deferred_heal, deferred_ping]
  }
  _remove_dead_unit(owner, killer, u, banish = false, defer_kill_quest = false) {
    if (owner.units[u.lane] !== u) return null
    const lane = u.lane
    owner.units[lane] = null
    for (const a of u.attachments) owner.grave.push(a)
    if (banish) owner.banished.push(u.card); else owner.grave.push(u.card)
    this.emit({ type: 'death', side: owner.pid, lane, card: u.card.id, banish })
    if (killer.pid !== owner.pid && !defer_kill_quest) this._progress_quests(killer, 'killQuest', 1)
    return lane
  }
  _exec_card_event_specs(p, opp, card_id, specs, events, unit, lane) {
    let el = false, rs = false, ef = false
    for (const s of specs) {
      if (s && events.includes(s.event)) {
        const [a, b, c] = this._exec_spec_detail(p, opp, s, unit, lane, card_id)
        el = el || a; rs = rs || b; ef = ef || c
        if (this._resolve_deck_out_winner() != null) break
      }
    }
    if (el || rs || ef) this._record_telemetry(p, card_id, el, rs, ef)
    return rs
  }
  _fire_death_triggers(owner, killer, u, lane) {
    const ab = u.eng.ability
    if (ab === 'deathDraw') {
      const drawn = this._draw_cards(owner, 1, 'ability')
      this._record_telemetry(owner, u.card.id, true, true, drawn > 0 || owner.deck_out_lost)
    } else if (ab === 'generic') {
      const sp = u.eng.spec
      if (sp && sp.event === 'death') this._exec_spec(owner, killer, sp, u, lane, u.card.id)
    }
    for (const a of u.attachments) {
      if (this._resolve_deck_out_winner() != null) return
      this._exec_card_event_specs(owner, killer, a.id, [a.engine.spec, a.engine.auraSpec], ['death'], u, lane)
    }
  }
  _kill_unit(owner, killer, u, banish = false) {
    this._action_scope(killer.pid, () => {
      const lane = this._remove_dead_unit(owner, killer, u, banish, true)
      if (lane != null) {
        this._fire_death_triggers(owner, killer, u, lane)
        if (killer.pid !== owner.pid && this._resolve_deck_out_winner() == null) this._progress_quests(killer, 'killQuest', 1)
      }
    })
  }
  _mill_opponent(p, opp, amount) {
    if (this.round_num < MILL_START_ROUND || amount <= 0) return 0
    const rem = MILL_CAP_PER_ROUND - p.mill_dealt_this_round
    if (rem <= 0) return 0
    const cnt = Math.min(amount, rem, opp.deck.length)
    for (let i = 0; i < cnt; i++) opp.grave.push(opp.deck.pop())
    p.mill_dealt_this_round += cnt
    opp.milled_taken_total += cnt
    if (cnt) this.emit({ type: 'mill', side: opp.pid, n: cnt })
    return cnt
  }
  _active_quest_count(p) { return p.quests.filter((q) => !q.completed).length }
  /** RuleTrial derives this with _quest_targets (ApprovedA: every quest) — same as the base loop */
  _progress_quests(p, trigger_name, steps = 1) {
    if (steps <= 0 || this._resolve_deck_out_winner() != null) return 0
    const opp = this.players[1 - p.pid]
    let cnt = 0
    for (const q of [...p.quests]) {
      if (q.completed || q.rewarded || !questIn(p.quests, q)) continue
      const eng = q.card.engine, ab = eng.ability
      const q_trig = ab === 'deployQuest' || ab === 'killQuest' ? ab : (eng.spec || {}).trigger
      if (!(trigger_name === 'any' || q_trig === trigger_name)) continue
      q.progress += steps
      cnt += 1
      this.emit({ type: 'quest', side: p.pid, card: q.card.id, progress: q.progress, target: q.target })
      if (q.progress >= q.target && !q.rewarded) {
        q.completed = true; q.rewarded = true
        questRemove(p.quests, q)
        const rew_eff = this._grant_quest_reward(p, opp, q.card)
        this._record_telemetry(p, q.card.id, true, true, rew_eff)
        if (this._resolve_deck_out_winner() != null) break
      }
    }
    return cnt
  }
  /** CenterDelay: marks direct temporary grants of natural centre completions so they are queued (R02) */
  _grant_quest_reward(p, opp, qcard) {
    const old = this.direct
    this.direct = this.natural && CENTER_TEMP.has(qcard.id)
    try { return this._grant_quest_reward_base(p, opp, qcard) } finally { this.direct = old }
  }
  _grant_quest_reward_base(p, opp, qcard) {
    const eng = qcard.engine, ab = eng.ability
    let eff = false
    if (ab === 'deployQuest') {
      const drawn = this._draw_cards(p, Math.trunc(Number(eng.questDraw ?? 1)), 'ability')
      eff = drawn > 0 || p.deck_out_lost
    } else if (ab === 'killQuest') {
      const drawn = this._draw_cards(p, 2, 'ability')
      eff = drawn > 0 || p.deck_out_lost
      if (this._resolve_deck_out_winner() == null) {
        const ally = this._pick_best_ally(p, 'shield')
        if (ally) eff = this._grant_shield(ally, Math.trunc(Number(eng.questShield ?? 1))) || eff
      }
    } else if (ab === 'generic') {
      const rew = (eng.spec || {}).reward || {}
      let affected = null
      if (Object.keys(rew).length) {
        const [, main_eff, aff] = this._run_op_detail(p, opp, rew.op ?? null, Math.trunc(Number(rew.n ?? 1)), rew.target ?? null, null, null)
        affected = aff
        eff = eff || main_eff
      }
      if (this._resolve_deck_out_winner() == null) {
        const bop = eng.questBonusOp, bn = Math.trunc(Number(eng.questBonusN || 1)) || 1
        if (bop) {
          const ctx_u = affected instanceof Unit && affected.owner === p.pid ? affected : null
          const ctx_l = ctx_u != null ? ctx_u.lane : null
          const [, b_eff] = this._exec_bonus_op_detail(p, opp, bop, bn, ctx_u, ctx_l)
          eff = eff || b_eff
        }
      }
    }
    p.grave.push(qcard)
    return eff
  }
  _pick_best_ally(p, mode, conds = null, tribe_filter = null, prefer_poison = false, n = 1, bonus_op = null, bonus_n = 1) {
    const opp = this.players[1 - p.pid]
    const [, tc] = this._split_conditions(conds, 'ally', null, null)
    const allies = this._filter_ally_candidates(p, opp, p.units.filter((u) => u != null), tc, tribe_filter)
    if (!allies.length) return null
    const bot = () => {
      if (B2PLUS.has(this.policies[p.pid])) return maxBy(allies, (u) => AI.b2.ally_combo_value(this, p, opp, u, mode, n, prefer_poison, bonus_op, bonus_n))
      let key
      if (mode === 'heal') key = prefer_poison ? (u) => [-(u.max_hp - u.hp), -(u.poison ? 1 : 0), u.hp, u.lane] : (u) => [-(u.max_hp - u.hp), u.hp, u.lane]
      else if (mode === 'buff') key = prefer_poison ? (u) => [-(u.ready && opp.units[u.lane] ? 1 : 0), -(u.poison ? 1 : 0), -u.base_atk, u.lane] : (u) => [-(u.ready && opp.units[u.lane] ? 1 : 0), -u.base_atk, u.lane]
      else key = (u) => [-(opp.units[u.lane] ? 1 : 0), u.hp, u.lane]
      return sortedBy(allies, key)[0]
    }
    return this.pickUnit('ally', p.pid, allies, bot, { op: mode, n })
  }
  _pick_best_enemy(opp, dmg = 1, injured_pref = false, conds = null, op = 'hit', extra = 0) {
    const p = this.players[1 - opp.pid]
    const [, tc] = this._split_conditions(conds, 'enemy', null, null)
    const enemies = this._filter_enemy_candidates(p, opp, opp.units.filter((u) => u != null), tc)
    if (!enemies.length) return null
    const bot = () => {
      if (B2PLUS.has(this.policies[p.pid])) return maxBy(enemies, (u) => AI.b2.enemy_value(this, p, opp, u, op, dmg, injured_pref, extra))
      const key = injured_pref ? (u) => [-(u.hp < u.max_hp ? 1 : 0), -(u.hp <= dmg ? 1 : 0), u.hp, u.lane] : (u) => [-(u.hp <= dmg ? 1 : 0), -u.base_atk, u.hp, u.lane]
      return sortedBy(enemies, key)[0]
    }
    return this.pickUnit('enemy', p.pid, enemies, bot, { op, n: dmg })
  }
  /** the highest-cost legal grave unit; the human picks any legal one */
  _find_grave_unit_index(p, max_cost, tribe = null, probe = false) {
    let best_i = null, best_c = -1
    const legal = []
    p.grave.forEach((c, i) => {
      const eng = c.engine
      if (eng.type !== 'unit') return
      const cost = Math.trunc(Number(eng.cost))
      if (cost > max_cost) return
      if (tribe && (eng.family || c.tribe || '') !== tribe) return
      legal.push(i)
      if (cost > best_c) { best_c = cost; best_i = i }
    })
    if (probe || best_i == null || legal.length === 1) return best_i
    const v = this.ask('pick:grave', p.pid, { options: legal.map((i) => p.grave[i].id), legal }, best_i)
    return legal.includes(v) ? v : best_i
  }
  _can_recall_from_grave(p, max_cost, tribe = null, will_spend = false) {
    if (p.hand.length - (will_spend ? 1 : 0) >= HAND_CAP) return false
    return this._find_grave_unit_index(p, max_cost, tribe, true) != null
  }
  _can_revive_from_grave(p, max_cost, target_lane = null, tribe = null) {
    if (target_lane != null) { if (!(target_lane >= 0 && target_lane <= 2) || p.units[target_lane] != null) return false }
    else if (!p.units.some((u) => u == null)) return false
    return this._find_grave_unit_index(p, max_cost, tribe, true) != null
  }
  _has_valid_spec_target(p, opp, sp, unit = null, lane = null, will_spend = false) {
    if (lane == null && unit != null) lane = unit.lane
    const op = sp.op ?? null, target = sp.target ?? null
    if (op === 'draw' || op === 'discount' || op == null) return true
    if (op === 'questStep') return sp.event === 'active' ? this._active_quest_count(p) > 0 : true
    if (op === 'recall') return this._can_recall_from_grave(p, Math.trunc(Number(sp.n || 1)) || 1, null, will_spend)
    if (op === 'revive') return this._can_revive_from_grave(p, Math.trunc(Number(sp.n || 1)) || 1, target === 'ownLane' ? lane : null)
    const [, tc] = this._split_conditions(sp.conditions || [], target, lane, unit)
    if (target === 'allEnemies') return opp.units.some((u) => u != null)
    if (target === 'enemy') return this._filter_enemy_candidates(p, opp, opp.units.filter((u) => u != null), tc).length > 0
    if (target === 'enemyLane') return lane != null && opp.units[lane] != null
    if (target === 'nearEnemy') return lane != null && this._pick_near_enemy(opp, lane, tc, 'hit', 1, false, 0, true) != null
    if (target === 'ally') {
      const cands = this._filter_ally_candidates(p, opp, p.units.filter((u) => u != null), tc)
      if (op === 'ready') return cands.some((u) => !u.ready)
      if (op === 'move') return cands.some((u) => !this._is_frozen(u) && this._adjacent_lanes(u.lane).some((dl) => p.units[dl] == null))
      return cands.length > 0
    }
    if (target === 'nearAlly') return lane != null && this._pick_near_ally(p, lane, op || 'buff', tc, unit, 1, null, 1, true) != null
    if (target === 'ownLane') return lane != null && p.units[lane] != null
    if (target === 'self') return unit != null
    return true
  }

  /** executes one spec operation → [resolved_ok, effective_ok, affected_unit] */
  _run_op_detail(p, opp, op, n, target, unit, lane, injured_bonus = false, this_round = true, conds = null, shield_override = null, prefer_poison = false, bonus_op = null, bonus_n = 1) {
    if (!op) return [false, false, null]
    if (lane == null && unit != null) lane = unit.lane
    const [, tc] = this._split_conditions(conds, target, lane, unit)
    if (op === 'draw') { const drawn = this._draw_cards(p, n); return [true, drawn > 0 || p.deck_out_lost, null] }
    if (op === 'discount') { const b = p.discount_next; p.discount_next = Math.min(2, p.discount_next + n); return [true, p.discount_next > b, null] }
    if (op === 'questStep') return this._progress_quests(p, 'any', n) > 0 ? [true, true, null] : [false, false, null]
    if (op === 'maxHp') {
      const t = target === 'self' || target === 'ownLane' || target == null ? unit : this._pick_best_ally(p, 'heal', tc)
      if (t) { t.max_hp += n; t.hp += n; return [true, n > 0, t] }
      return [false, false, null]
    }
    const allyTarget = (mode) => {
      if (target === 'self') return unit
      if (target === 'ownLane') return lane != null ? p.units[lane] : null
      if (target === 'nearAlly') return lane != null ? this._pick_near_ally(p, lane, mode, tc, unit, n, bonus_op, bonus_n) : null
      return mode === 'shield' ? this._pick_best_ally(p, 'shield', tc, null, false, n, bonus_op, bonus_n) : this._pick_best_ally(p, mode, tc, null, prefer_poison, n, bonus_op, bonus_n)
    }
    if (op === 'heal') { const t = allyTarget('heal'); if (t) { const h = this._heal_unit(p, t, n); return [true, h > 0, t] } return [false, false, null] }
    if (op === 'shield') { const t = allyTarget('shield'); if (t) return [true, this._grant_shield(t, n), t]; return [false, false, null] }
    if (op === 'buff') { const t = allyTarget('buff'); if (t) { t.temp_atk += n; return [true, n !== 0, t] } return [false, false, null] }
    if (op === 'buffShield') {
      const t = target === 'self' || target === 'ownLane' ? unit : this._pick_best_ally(p, 'buff', tc)
      if (t) {
        t.temp_atk += n
        const sh = shield_override != null ? Math.trunc(shield_override) : this._parse_conditions(conds).some(([cn]) => cn === 'center') ? 2 : 1
        const e = this._grant_shield(t, sh)
        return [true, n !== 0 || e, t]
      }
      return [false, false, null]
    }
    if (op === 'ready') {
      let t = unit
      if (t == null) {
        const cands = this._filter_ally_candidates(p, opp, p.units.filter((u) => u != null && !u.ready), tc)
        if (cands.length) {
          const bot = () => sortedBy(cands, (u) => [-(!u.attacked_this_round && opp.units[u.lane] ? 1 : 0), -(!u.attacked_this_round ? 1 : 0), -u.base_atk, u.lane])[0]
          t = this.pickUnit('ally', p.pid, cands, bot, { op: 'ready' })
        }
      }
      if (t) { const was = t.ready; t.ready = true; return [true, !was, t] }
      return [false, false, null]
    }
    if (op === 'hit') {
      if (target === 'allEnemies') {
        let hit_any = false
        for (let l = 0; l < 3; l++) if (opp.units[l]) { hit_any = true; this._damage_unit(p, opp, opp.units[l], n, false) }
        return [hit_any, hit_any, null]
      }
      let t
      if (target === 'enemyLane') t = lane != null ? opp.units[lane] : null
      else if (target === 'nearEnemy') t = lane != null ? this._pick_near_enemy(opp, lane, tc, 'hit', n + (injured_bonus ? 1 : 0), injured_bonus) : null
      else t = this._pick_best_enemy(opp, n + (injured_bonus ? 1 : 0), injured_bonus, tc)
      if (t) { const dmg = n + (injured_bonus && t.hp < t.max_hp ? 1 : 0); this._damage_unit(p, opp, t, dmg, false); return [true, true, t] }
      return [false, false, null]
    }
    if (op === 'freeze') {
      const extra = this_round ? 0 : Math.max(1, n)
      let t
      if (target === 'enemyLane') t = lane != null ? opp.units[lane] : null
      else if (target === 'nearEnemy') t = lane != null ? this._pick_near_enemy(opp, lane, tc, 'freeze', 1, false, extra) : null
      else t = this._pick_best_enemy(opp, 99, false, tc, 'freeze', extra)
      if (t) { const b = t.frozen_until_round; const a = this._apply_freeze(t, extra); return [true, a > b, t] }
      return [false, false, null]
    }
    if (op === 'move') {
      const keep_ready = Boolean(this_round)
      if (target === 'self' && unit != null) {
        if (!this._is_frozen(unit)) {
          const dests = this._adjacent_lanes(unit.lane).filter((dl) => p.units[dl] == null)
          const order = dests.length > 1 ? this.pickLaneOrder(p.pid, dests, 'moveSelf') : dests
          for (const dl of order) if (this._move_unit(p, opp, unit, dl, keep_ready, false)) return [true, true, unit]
        }
        return [false, false, null]
      }
      const moved = this._move_best_ally_free(p, opp, { keep_ready, allow_attack: false, return_unit: true })
      return moved ? [true, true, moved] : [false, false, null]
    }
    if (op === 'recall') { const ok = this._recall_from_grave(p, n); return [ok, ok, null] }
    if (op === 'revive') { const ok = this._revive_from_grave(p, n, target === 'ownLane' ? lane : null); return [ok, ok, null] }
    return [false, false, null]
  }
  /** lets the human put a preferred lane first; the bot keeps the reference order */
  pickLaneOrder(pid, lanes, kind) {
    const v = this.ask('pick:lane', pid, { kind, options: lanes }, lanes[0])
    return lanes.includes(v) ? [v, ...lanes.filter((l) => l !== v)] : lanes
  }
  _run_op(p, opp, op, n, target, unit, lane, injured_bonus = false, this_round = true, conds = null, shield_override = null, prefer_poison = false) {
    const [ok, , aff] = this._run_op_detail(p, opp, op, n, target, unit, lane, injured_bonus, this_round, conds, shield_override, prefer_poison)
    return [ok, aff]
  }
  _exec_op(p, opp, op, n, target, unit, lane, injured_bonus = false, this_round = true, conds = null, shield_override = null) {
    return this._run_op_detail(p, opp, op, n, target, unit, lane, injured_bonus, this_round, conds, shield_override)[2]
  }
  /** CenterDelay: a natural centre completion queues its direct buff/shield to the next round (R02) */
  _exec_bonus_op_detail(p, opp, bop, bn, context_unit = null, context_lane = null, tribe_filter = null) {
    if (this.direct && (bop === 'buff' || bop === 'shield')) {
      this.pending.push([this.round_num + 1, p.pid, bop, bn, [context_unit, context_lane, tribe_filter]])
      return [true, false]
    }
    return this._exec_bonus_op_detail_base(p, opp, bop, bn, context_unit, context_lane, tribe_filter)
  }
  _apply_due() {
    const pending = this.pending; this.pending = []
    for (const item of pending) {
      const [rn, pid, bop, bn, a] = item
      if (rn > this.round_num) this.pending.push(item)
      else if (rn === this.round_num) this._exec_bonus_op_detail_base(this.players[pid], this.players[1 - pid], bop, bn, ...a)
    }
  }
  _exec_bonus_op_detail_base(p, opp, bop, bn, context_unit = null, context_lane = null, tribe_filter = null) {
    const ctxOwn = context_unit && context_unit.owner === p.pid && p.units[context_unit.lane] === context_unit
    if (bop === 'heal') { const t = ctxOwn ? context_unit : this._pick_best_ally(p, 'heal', null, tribe_filter, false, bn); if (t) return [true, this._heal_unit(p, t, bn) > 0]; return [false, false] }
    if (bop === 'healAlly') { const t = this._pick_best_ally(p, 'heal', null, tribe_filter, false, bn); if (t) return [true, this._heal_unit(p, t, bn) > 0]; return [false, false] }
    if (bop === 'shield') {
      let t
      if (ctxOwn) t = context_unit
      else if (context_unit != null && context_unit.owner !== p.pid && context_lane != null) t = p.units[context_lane]
      else if (context_lane != null && p.units[context_lane] != null) t = p.units[context_lane]
      else t = this._pick_best_ally(p, 'shield', null, tribe_filter, false, bn)
      if (t) return [true, this._grant_shield(t, bn)]
      return [false, false]
    }
    if (bop === 'shieldAlly') { const t = this._pick_best_ally(p, 'shield', null, tribe_filter, false, bn); if (t) return [true, this._grant_shield(t, bn)]; return [false, false] }
    if (bop === 'buff') { const t = ctxOwn ? context_unit : this._pick_best_ally(p, 'buff', null, tribe_filter, false, bn); if (t) { t.temp_atk += bn; return [true, bn !== 0] } return [false, false] }
    if (bop === 'buffAlly') { const t = this._pick_best_ally(p, 'buff', null, tribe_filter, false, bn); if (t) { t.temp_atk += bn; return [true, bn !== 0] } return [false, false] }
    if (bop === 'cleanse') {
      if (context_unit != null && context_unit.owner === p.pid) {
        if (p.units[context_unit.lane] === context_unit && context_unit.poison) { context_unit.poison = false; return [true, true] }
        return [false, false]
      }
      for (const u of p.units) if (u && u.poison) { u.poison = false; return [true, true] }
      return [false, false]
    }
    if (bop === 'discount') { const b = p.discount_next; p.discount_next = Math.min(2, p.discount_next + bn); return [true, p.discount_next > b] }
    if (bop === 'questStep') { const ok = this._progress_quests(p, 'any', bn) > 0; return [ok, ok] }
    if (bop === 'draw') { const d = this._draw_cards(p, bn); return [true, d > 0 || p.deck_out_lost] }
    if (bop === 'hit') { const t = this._pick_best_enemy(opp, bn); if (t) { this._damage_unit(p, opp, t, bn, false); return [true, true] } return [false, false] }
    if (bop === 'recall') { const ok = this._recall_from_grave(p, bn); return [ok, ok] }
    return [false, false]
  }

  _exec_bonus_op(p, opp, bop, bn, context_unit = null, context_lane = null, tribe_filter = null) {
    return this._exec_bonus_op_detail(p, opp, bop, bn, context_unit, context_lane, tribe_filter)[0]
  }
  /** executes a spec → [eligible, resolved, effective] */
  _exec_spec_detail(p, opp, sp, unit, lane, card_id) {
    return this._action_scope(p.pid, () => {
      if (lane == null && unit != null) lane = unit.lane
      const conds = sp.conditions || [], target = sp.target ?? null, event = sp.event ?? null, op = sp.op ?? null, bop = sp.bonusOp ?? null
      const [general] = this._split_conditions(conds, target, lane, unit)
      if (!this._check_general_conditions(p, opp, general, unit, lane, target)) return [false, false, false]
      const independent = (event === 'attach' && bop != null && unit != null) || (event === 'entry' && op === 'questStep' && bop != null)
      if (!this._has_valid_spec_target(p, opp, sp, unit, lane) && !independent) return [false, false, false]
      let this_round_flag, op_n
      if (op === 'freeze') {
        this_round_flag = 'thisRound' in sp ? Boolean(sp.thisRound) : Math.trunc(Number(sp.n || 0)) === 0
        op_n = Math.trunc(Number(sp.n || 0))
      } else if (op === 'move') {
        const rules_txt = (this.cards_by_id[card_id] || {}).rules || ''
        this_round_flag = rules_txt ? rules_txt.includes('คงความพร้อม') : true
        op_n = Math.trunc(Number(sp.n || 1)) || 1
      } else {
        this_round_flag = 'thisRound' in sp ? Boolean(sp.thisRound) : true
        op_n = Math.trunc(Number(sp.n || 1)) || 1
      }
      const bonus_n = Math.trunc(Number(sp.bonusN || 1)) || 1
      const [main_ok, main_eff, affected] = this._run_op_detail(p, opp, op, op_n, target, unit, lane, Boolean(sp.injured), this_round_flag, conds, sp.shield ?? null, bop === 'cleanse', bop, bonus_n)
      if (!main_ok && !independent) return [false, false, false]
      if (this._resolve_deck_out_winner() != null) return [main_ok, main_ok, main_eff || main_ok]
      let bonus_ok = false, bonus_eff = false
      if (bop) {
        const ctx_u = affected instanceof Unit ? affected : unit
        const ctx_l = affected instanceof Unit ? affected.lane : lane
        let tribe_filter = null
        for (const [cn, cv] of this._parse_conditions(conds)) if (cn === 'tribe' && cv) { tribe_filter = cv; break }
        ;[bonus_ok, bonus_eff] = this._exec_bonus_op_detail(p, opp, bop, bonus_n, ctx_u, ctx_l, tribe_filter)
      }
      if (main_ok || bonus_ok) return [true, true, main_eff || bonus_eff]
      return [false, false, false]
    })
  }
  _exec_spec(p, opp, sp, unit, lane, card_id, record = true) {
    const [e, r, f] = this._exec_spec_detail(p, opp, sp, unit, lane, card_id)
    if (record && (e || r || f)) this._record_telemetry(p, card_id, e, r, f)
    return r
  }
  _recall_from_grave(p, max_cost, tribe = null) {
    if (p.hand.length >= HAND_CAP) return false
    const i = this._find_grave_unit_index(p, max_cost, tribe)
    if (i == null) return false
    p.hand.push(p.grave.splice(i, 1)[0])
    return true
  }
  _revive_from_grave(p, max_cost, target_lane = null, tribe = null) {
    let lane = target_lane
    if (lane == null) {
      const empty = [1, 0, 2].filter((l) => p.units[l] == null)
      if (!empty.length) return false
      lane = empty.length > 1 ? this.pickLaneOrder(p.pid, empty, 'revive')[0] : empty[0]
    } else if (!(lane >= 0 && lane <= 2) || p.units[lane] != null) return false
    const i = this._find_grave_unit_index(p, max_cost, tribe)
    if (i == null) return false
    const card = p.grave.splice(i, 1)[0]
    const hp = Math.trunc(Number(card.engine.hp))
    p.units[lane] = new Unit({ card, owner: p.pid, lane, max_hp: hp, hp, base_atk: Math.trunc(Number(card.engine.atk)) })
    this.emit({ type: 'revive', side: p.pid, lane, card: card.id })
    this._progress_quests(p, 'deployQuest', 1)
    return true
  }

  /* ---------- movement & combat ---------- */
  _fire_move_triggers(p, opp, u, dest_lane) {
    this._progress_quests(p, 'moveQuest', 1)
    if (this._resolve_deck_out_winner() != null) return
    const ab = u.eng.ability
    if (ab === 'moveHeal') { const h = this._heal_unit(p, u, 1); this._record_telemetry(p, u.card.id, true, true, h > 0) }
    else if (ab === 'generic') { const sp = u.eng.spec; if (sp && sp.event === 'move') this._exec_spec(p, opp, sp, u, dest_lane, u.card.id) }
    for (const a of u.attachments) {
      const ae = a.engine, aab = ae.ability
      if (aab === 'moveReady' && u.move_ready_used_round !== this.round_num) {
        const was = u.ready; u.ready = true; u.move_ready_used_round = this.round_num
        this._record_telemetry(p, a.id, true, true, !was)
      } else if (aab === 'bunnyTrail' && u.move_bonus_used_round !== this.round_num) {
        u.temp_atk += 1; u.move_bonus_used_round = this.round_num
        this._record_telemetry(p, a.id, true, true, true)
      }
      this._exec_card_event_specs(p, opp, a.id, [ae.spec, ae.auraSpec], ['move'], u, dest_lane)
    }
    const fld = p.fields[dest_lane]
    if (fld) this._exec_card_event_specs(p, opp, fld.id, [fld.engine.spec, fld.engine.auraSpec], ['move'], u, dest_lane)
  }
  _can_normal_move(p, opp, u, dest_lane) {
    if (u == null || !(dest_lane >= 0 && dest_lane <= 2)) return false
    if (p.units[u.lane] !== u) return false
    if (Math.abs(dest_lane - u.lane) !== 1 || p.units[dest_lane] != null) return false
    if (!u.ready || u.moved_this_round || this._is_frozen(u)) return false
    if (!this._unit_has_free_move(p, opp, u) && p.mana < 1) return false
    return true
  }
  _normal_move_unit(p, opp, u, dest_lane) {
    return this._action_scope(p.pid, () => {
      if (!this._can_normal_move(p, opp, u, dest_lane)) return false
      const free = this._collect_static_free_move_contributors(p, opp, u)
      if (!free.length) p.mana -= 1
      const moved = this._move_unit(p, opp, u, dest_lane, false, true)
      if (moved && free.length) for (const cid of free) this._record_telemetry(p, cid, true, true, true)
      return moved
    })
  }
  _move_unit(p, opp, u, dest_lane, keep_ready = false, is_normal = true) {
    return this._action_scope(p.pid, () => {
      if (u == null || !(dest_lane >= 0 && dest_lane <= 2)) return false
      const old = u.lane
      if (p.units[old] !== u) return false
      if (p.units[dest_lane] != null || Math.abs(dest_lane - old) !== 1) return false
      if (this._is_frozen(u)) return false
      if (is_normal && (u.moved_this_round || !u.ready)) return false
      p.units[old] = null; p.units[dest_lane] = u; u.lane = dest_lane; u.poison = false
      if (is_normal) u.moved_this_round = true
      if (!keep_ready) u.ready = false
      this.emit({ type: 'move', side: p.pid, from: old, to: dest_lane, card: u.card.id })
      this._fire_move_triggers(p, opp, u, dest_lane)
      return true
    })
  }

  _swap_lanes(p, opp, l1, l2) {
    return this._action_scope(p.pid, () => {
      if (!(l1 >= 0 && l1 <= 2 && l2 >= 0 && l2 <= 2) || Math.abs(l1 - l2) !== 1) return false
      const u1 = p.units[l1], u2 = p.units[l2]
      if (u1 == null || u2 == null) return false
      if (this._is_frozen(u1) || this._is_frozen(u2)) return false
      p.units[l1] = u2; p.units[l2] = u1
      u1.lane = l2; u2.lane = l1
      u1.poison = false; u2.poison = false
      this.emit({ type: 'swap', side: p.pid, lanes: [l1, l2] })
      const d1 = u1.lane, d2 = u2.lane
      if (p.units[d1] === u1) this._fire_move_triggers(p, opp, u1, d1)
      if (p.units[d2] === u2) this._fire_move_triggers(p, opp, u2, d2)
      return true
    })
  }
  /** effect move of one ally to an empty neighbour; the human picks unit and destination among the legal moves */
  _move_best_ally_free(p, opp, { keep_ready = true, allow_attack = false, max_cost = null, ranger_buff = false, nomad_buff = false, require_ready = false, return_unit = false, follow_depth = 0 } = {}) {
    let best = null, best_gain = -999
    const legal = []
    for (let l = 0; l < 3; l++) {
      const u = p.units[l]
      if (!u || this._is_frozen(u)) continue
      if (require_ready && !u.ready) continue
      if (max_cost != null && Math.trunc(Number(u.eng.cost)) > max_cost) continue
      for (const dl of this._adjacent_lanes(l)) {
        if (p.units[dl] != null) continue
        legal.push([l, dl])
        let gain = 0
        if (!opp.units[l]) gain -= 2
        if (!opp.units[dl]) gain += 2
        if (nomad_buff && p.fields[dl]) gain += 4
        if (allow_attack && u.ready && opp.units[dl]) {
          const my_atk = this._get_unit_atk(p, opp, u) + (ranger_buff && u.family === 'สัตว์ป่า' ? 1 : 0)
          if (my_atk >= opp.units[dl].hp) gain += 5
        }
        if (dl === 1) gain += 1
        if (gain > best_gain) { best_gain = gain; best = [u, dl] }
      }
    }
    if (!best) return return_unit ? null : false
    if (legal.length > 1) {
      const v = this.ask('pick:move', p.pid, { options: legal }, [best[0].lane, best[1]])
      const hit = v && legal.find(([a, b]) => a === v[0] && b === v[1])
      if (hit) best = [p.units[hit[0]], hit[1]]
    }
    const [u, dl] = best
    const was_ready = u.ready
    if (this._move_unit(p, opp, u, dl, keep_ready, false)) {
      if (ranger_buff && u.family === 'สัตว์ป่า') u.temp_atk += 1
      if (nomad_buff && p.fields[dl]) { u.shield = Math.max(u.shield, 2); u.temp_atk += 1 }
      if (allow_attack && was_ready && u.ready && !u.attacked_this_round && opp.units[dl]) this._attack(p, opp, u, follow_depth)
      return return_unit ? u : true
    }
    return return_unit ? null : false
  }
  /** sh_ninja once per round per side: follow spell (printed 1), swap in another shadow, or withdraw. The human chooses. */
  _execute_ninja_choice(p, opp, u, follow_depth = 0, forced_choice = null) {
    if (p.ninja_used_this_round || u == null || p.units[u.lane] !== u) return null
    if (forced_choice === 'decline') return null
    const lane = u.lane
    const spellIdx = () => p.hand.map((hc, i) => [hc, i]).filter(([hc]) => hc.engine.type === 'spell' && Math.trunc(Number(hc.engine.cost)) === 1 && this._can_play_tactic(p, opp, hc)).map(([, i]) => i)
    const shadowIdx = () => sortedBy(p.hand.map((hc, i) => [hc, i]).filter(([hc]) => hc.engine.type === 'unit' && (hc.subtype === 'ทหารเงา' || hc.engine.source === 'ทหารเงา') && hc.id !== u.card.id && Math.trunc(Number(hc.engine.cost)) <= 3), ([hc]) => [-Math.trunc(Number(hc.engine.cost)), -Math.trunc(Number(hc.engine.atk))]).map(([, i]) => i)
    const try_one = (i) => {
      const hc = p.hand[i]
      if (!(hc && hc.engine.type === 'spell' && Math.trunc(Number(hc.engine.cost)) === 1 && this._can_play_tactic(p, opp, hc))) return false
      const saved = p.discount_next
      p.discount_next = 0
      try { return this._play_card_from_hand(p, opp, i, true, follow_depth + 1) } finally {
        if (p.discount_next === 0 && saved > 0) p.discount_next = saved
        else if (saved > 0) p.discount_next = Math.min(2, saved + p.discount_next)
      }
    }
    const try_spell = (only = null) => {
      if (follow_depth >= FOLLOW_CHAIN_CAP || p.mana < 1) return false
      if (only != null) return try_one(only)
      for (let i = 0; i < p.hand.length; i++) if (try_one(i)) return true
      return false
    }
    const try_swap = (only = null) => {
      if (p.mana < 2 || p.units[lane] !== u) return false
      const c = shadowIdx()
      if (!c.length) return false
      const pickI = only != null && c.includes(only) ? only : c[0]
      const scard = p.hand.splice(pickI, 1)[0]
      p.mana -= 2
      p.units[lane] = null
      for (const a of u.attachments) p.grave.push(a)
      if (p.hand.length < HAND_CAP) p.hand.push(u.card); else p.grave.push(u.card)
      const hp = Math.trunc(Number(scard.engine.hp))
      const nu = new Unit({ card: scard, owner: p.pid, lane, max_hp: hp, hp, base_atk: Math.trunc(Number(scard.engine.atk)) })
      p.units[lane] = nu
      this._record_played(p, scard.id)
      this.emit({ type: 'deploy', side: p.pid, lane, card: scard.id, via: 'ninja' })
      this._progress_quests(p, 'deployQuest', 1)
      if (this._resolve_deck_out_winner() == null) this._trigger_unit_entry(p, opp, nu)
      return true
    }
    const try_withdraw = () => {
      if (p.units[lane] !== u || p.hand.length >= HAND_CAP) return false
      p.units[lane] = null
      for (const a of u.attachments) p.grave.push(a)
      p.hand.push(u.card)
      this.emit({ type: 'withdraw', side: p.pid, lane, card: u.card.id })
      return true
    }
    // the human may pick a mode (and which card); the bot keeps the reference order (forced_choice null)
    const choice = forced_choice ?? this.ask('ninja', p.pid, { lane, spells: spellIdx().map((i) => p.hand[i].id), spellIdx: spellIdx(), shadows: shadowIdx().map((i) => p.hand[i].id), shadowIdx: shadowIdx(), mana: p.mana, canWithdraw: p.hand.length < HAND_CAP, followOk: follow_depth < FOLLOW_CHAIN_CAP }, null)
    p.ninja_used_this_round = true
    let mode = null
    try {
      const c = choice && typeof choice === 'object' ? choice : { mode: choice }
      if (c.mode === 'spell') { if (try_spell(c.i ?? null)) mode = 'spell' }
      else if (c.mode === 'swap_shadow') { if (try_swap(c.i ?? null)) mode = 'swap_shadow' }
      else if (c.mode === 'withdraw') { if (try_withdraw()) mode = 'withdraw' }
      else if (c.mode === 'decline') { mode = null }
      else if (c.mode == null) {
        if (try_spell()) mode = 'spell'
        else if (u.hp <= 2) { if (try_swap()) mode = 'swap_shadow'; else if (try_withdraw()) mode = 'withdraw' }
      }
    } finally { if (mode == null) p.ninja_used_this_round = false }
    this._record_telemetry(p, u.card.id, true, mode != null, mode != null)
    return mode
  }
  /** CombatTrial-derived attack: inserts the R07b counter-kill item step before defender survival triggers */
  _attack(p, opp, u, follow_depth = 0) {
    return this._action_scope(p.pid, () => {
      if (u == null) return false
      const lane = u.lane
      if (p.units[lane] !== u) return false
      const target = opp.units[lane]
      if (!target || !u.ready || u.attacked_this_round) return false
      u.attacked_this_round = true; u.ready = false
      this.emit({ type: 'attack', side: p.pid, lane, card: u.card.id, target: target.card.id })
      const atk_contribs = this._collect_static_atk_contributors(p, opp, u)
      const my_atk = this._get_unit_atk(p, opp, u)
      let dmg_to_def = my_atk, deferred_heal = 0, deferred_ping = 0
      if (dmg_to_def > 0) {
        [dmg_to_def, deferred_heal, deferred_ping] = this._maybe_trigger_reaction(opp, p, target, dmg_to_def, true)
        if (this._resolve_deck_out_winner() != null) { for (const [cid] of atk_contribs) this._record_telemetry(p, cid, true, true, true); return true }
      }
      const react_prev = Math.max(0, my_atk - dmg_to_def)
      const def_atk_contribs = this._collect_static_atk_contributors(opp, p, target)
      const raw_en_atk = this._get_unit_atk(opp, p, target)
      let en_atk = raw_en_atk
      const has_web = u.eng.ability === 'web'
      if (has_web) { en_atk = Math.max(0, raw_en_atk - 1); this._record_telemetry(p, u.card.id, true, true, en_atk < raw_en_atk) }
      const def_pre_arm = this._unit_has_armor(opp, p, target), def_pre_sh = target.shield
      const atk_pre_arm = this._unit_has_armor(p, opp, u), atk_pre_sh = u.shield
      const opp_arm = new Map(), p_arm = new Map()
      const final_to_def = this._apply_mitigation(p, opp, target, dmg_to_def, true, opp_arm)
      const final_to_atk = this._apply_mitigation(opp, p, u, en_atk, true, p_arm)
      const p_static = new Map(p_arm)
      for (const [cid, bonus] of atk_contribs) {
        const raw_wo = Math.max(0, my_atk - bonus)
        const cf_after_react = Math.max(0, raw_wo - react_prev)
        const act_arm_used = def_pre_arm > 0 && dmg_to_def > 0
        const cf_arm_used = def_pre_arm > 0 && cf_after_react > 0
        const act_after_arm = act_arm_used ? Math.max(1, dmg_to_def - def_pre_arm) : dmg_to_def
        const cf_after_arm = cf_arm_used ? Math.max(1, cf_after_react - def_pre_arm) : cf_after_react
        const act_sh = def_pre_sh > 0 && act_after_arm > 0, cf_sh = def_pre_sh > 0 && cf_after_arm > 0
        const cf_hp = cf_sh ? Math.max(0, cf_after_arm - def_pre_sh) : cf_after_arm
        const absorbed = Math.min(my_atk, react_prev) > Math.min(raw_wo, react_prev)
        const is_eff = final_to_def > cf_hp || (act_sh && !cf_sh) || (act_arm_used && !cf_arm_used) || absorbed
        p_static.set(cid, (p_static.get(cid) || false) || is_eff)
      }
      for (const [cid, f] of p_static) this._record_telemetry(p, cid, true, true, f)
      const o_static = new Map(opp_arm), web_pen = has_web ? 1 : 0
      for (const [cid, bonus] of def_atk_contribs) {
        const cf_en = Math.max(0, Math.max(0, raw_en_atk - bonus) - web_pen)
        const act_arm_used = atk_pre_arm > 0 && en_atk > 0, cf_arm_used = atk_pre_arm > 0 && cf_en > 0
        const act_after_arm = act_arm_used ? Math.max(1, en_atk - atk_pre_arm) : en_atk
        const cf_after_arm = cf_arm_used ? Math.max(1, cf_en - atk_pre_arm) : cf_en
        const act_sh = atk_pre_sh > 0 && act_after_arm > 0, cf_sh = atk_pre_sh > 0 && cf_after_arm > 0
        const cf_hp = cf_sh ? Math.max(0, cf_after_arm - atk_pre_sh) : cf_after_arm
        const is_eff = final_to_atk > cf_hp || (act_sh && !cf_sh) || (act_arm_used && !cf_arm_used)
        o_static.set(cid, (o_static.get(cid) || false) || is_eff)
      }
      for (const [cid, f] of o_static) this._record_telemetry(opp, cid, true, true, f)
      const hp_lost_enemy = final_to_def
      if (final_to_def > 0) target.hp -= final_to_def
      if (final_to_atk > 0) u.hp -= final_to_atk
      this.emit({ type: 'combat', side: p.pid, lane, toDef: final_to_def, toAtk: final_to_atk })
      const enemy_died = target.hp <= 0
      let self_died = u.hp <= 0
      if (deferred_heal > 0 && !enemy_died) this._heal_unit(opp, target, deferred_heal)
      const dead_queue = []
      let combat_enemy_killed = false, combat_self_killed = false
      if (enemy_died) { const dl = this._remove_dead_unit(opp, p, target, false, true); if (dl != null) { dead_queue.push([opp, p, target, dl]); combat_enemy_killed = true } }
      if (self_died) { const dl = this._remove_dead_unit(p, opp, u, false, true); if (dl != null) { dead_queue.push([p, opp, u, dl]); combat_self_killed = true } }
      if (deferred_ping > 0 && !self_died && p.units[lane] === u) {
        const [, killed] = this._damage_unit(opp, p, u, deferred_ping, false, false)
        if (killed) self_died = true
        if (this._resolve_deck_out_winner() != null) return true
      }
      for (const [o, k, d, l] of dead_queue) this._fire_death_triggers(o, k, d, l)
      if (this._resolve_deck_out_winner() != null) return true
      if (combat_enemy_killed) { this._progress_quests(p, 'killQuest', 1); if (this._resolve_deck_out_winner() != null) return true }
      if (combat_self_killed) { this._progress_quests(opp, 'killQuest', 1); if (this._resolve_deck_out_winner() != null) return true }
      if (!self_died && p.units[lane] === u) {
        const ab = u.eng.ability
        if (ab === 'splash' || (ab === 'outerSplash' && (lane === 0 || lane === 2))) {
          const ne = this._pick_near_enemy(opp, lane)
          if (ne) { this._record_telemetry(p, u.card.id, true, true, true); this._damage_unit(p, opp, ne, 1, false) }
        } else if (ab === 'freezeThisRound' && !enemy_died && opp.units[lane] === target && u.freeze_proc_round !== this.round_num) {
          const b = target.frozen_until_round; u.freeze_proc_round = this.round_num
          const a = this._apply_freeze(target, 0)
          this._record_telemetry(p, u.card.id, true, true, a > b)
        } else if (ab === 'poisonCombat' && !enemy_died && opp.units[lane] === target && hp_lost_enemy > 0 && u.poison_proc_round !== this.round_num) {
          const was = target.poison; u.poison_proc_round = this.round_num; target.poison = true
          this._record_telemetry(p, u.card.id, true, true, !was)
        } else if (ab === 'killShield' && enemy_died) {
          this._record_telemetry(p, u.card.id, true, true, this._grant_shield(u, 1))
        } else if (ab === 'ninjaChoice' && hp_lost_enemy > 0 && !p.ninja_used_this_round) {
          this._execute_ninja_choice(p, opp, u, follow_depth)
        }
        if (p.units[lane] === u && this._resolve_deck_out_winner() == null) {
          const sp = u.eng.spec
          if (sp) {
            if (sp.event === 'attack') this._exec_spec(p, opp, sp, u, lane, u.card.id)
            else if (sp.event === 'kill' && enemy_died) this._exec_spec(p, opp, sp, u, lane, u.card.id)
          }
          const allowed = enemy_died ? ['attack', 'kill'] : ['attack']
          for (const a of [...u.attachments]) {
            if (p.units[lane] !== u || this._resolve_deck_out_winner() != null) break
            const ae = a.engine
            if (ae.ability === 'splash') {
              const ne = this._pick_near_enemy(opp, lane)
              if (ne) { this._record_telemetry(p, a.id, true, true, true); this._damage_unit(p, opp, ne, 1, false) }
            }
            if (p.units[lane] === u && this._resolve_deck_out_winner() == null) this._exec_card_event_specs(p, opp, a.id, [ae.spec, ae.auraSpec], allowed, u, lane)
          }
          const fld = p.fields[lane]
          if (fld && enemy_died && p.units[lane] === u && this._resolve_deck_out_winner() == null) {
            const au = fld.engine.auraSpec
            if (au && au.event === 'kill') this._exec_spec(p, opp, au, u, lane, fld.id)
          }
        }
      }
      if (combat_self_killed && !enemy_died && opp.units[lane] === target && this._resolve_deck_out_winner() == null) this._counter_kill_items(opp, p, target, lane)
      if (!enemy_died && opp.units[lane] === target && this._resolve_deck_out_winner() == null) {
        for (const a of [...target.attachments]) {
          if (opp.units[lane] !== target || this._resolve_deck_out_winner() != null) break
          const ae = a.engine
          if (ae.ability === 'guardItem' && target.counter_heal_used_round !== this.round_num) {
            target.counter_heal_used_round = this.round_num
            const h = this._heal_unit(opp, target, Math.trunc(Number(ae.healAfter ?? 1)))
            this._record_telemetry(opp, a.id, true, true, h > 0)
          }
          if (opp.units[lane] === target && this._resolve_deck_out_winner() == null) this._exec_card_event_specs(opp, p, a.id, [ae.spec, ae.auraSpec], ['counter'], target, lane)
        }
        if (opp.units[lane] === target && this._resolve_deck_out_winner() == null) {
          const sp = target.eng.spec
          if (sp && sp.event === 'counter') this._exec_spec(opp, p, sp, target, lane, target.card.id)
        }
        const fe = opp.fields[lane]
        if (fe && opp.units[lane] === target && this._resolve_deck_out_winner() == null && (fe.engine.auraSpec || {}).event === 'counter') this._exec_spec(opp, p, fe.engine.auraSpec, target, lane, fe.id)
      }
      return true
    })
  }
  /** R07b (CombatTrial + CounterNextOwn): a surviving defender that killed the attacker fires its whitelisted generic kill items; discounts are queued to its next own turn */
  _counter_kill_items(opp, p, target, lane) {
    const saved = opp.discount_next, pending = this.pending_discount[opp.pid] || 0
    opp.discount_next = pending
    try {
      for (const a of [...target.attachments]) {
        if (opp.units[lane] !== target || this._resolve_deck_out_winner() != null) break
        const ae = a.engine, specs = [ae.spec, ae.auraSpec]
        if (COUNTER_KILL_ITEMS.has(a.id) && specs.some((sp) => sp && sp.event === 'kill')) this._exec_card_event_specs(opp, p, a.id, specs, ['kill'], target, lane)
      }
      this.pending_discount[opp.pid] = opp.discount_next
    } finally { opp.discount_next = saved }
  }
  _activate_pending_discount(p) {
    const n = this.pending_discount[p.pid] || 0
    delete this.pending_discount[p.pid]
    p.discount_next = Math.min(2, n)
  }
  _resolve_end_of_round_triggers(turn_order = [0, 1]) {
    const prev = this._in_pre_score_phase
    this._in_pre_score_phase = true
    try { this._resolve_end_of_round_triggers_inner(turn_order) } finally { this._in_pre_score_phase = prev }
  }
  _resolve_end_of_round_triggers_inner(turn_order = [0, 1]) {
    for (const pid of turn_order) {
      if (this._resolve_deck_out_winner() != null) return
      const p = this.players[pid], opp = this.players[1 - pid]
      for (let l = 0; l < 3; l++) {
        const u = p.units[l]
        if (u && u.poison) { this._damage_unit(opp, p, u, 1, false, false); if (this._resolve_deck_out_winner() != null) return }
      }
      for (let l = 0; l < 3; l++) {
        const u = p.units[l]
        if (u) {
          const ab = u.eng.ability
          if (ab === 'endHeal') {
            const na = this._pick_near_ally(p, l, 'heal')
            if (na) { const h = this._heal_unit(p, na, Math.trunc(Number(u.eng.endHealAmount ?? 1))); this._record_telemetry(p, u.card.id, true, true, h > 0) }
          } else if (ab === 'generic') {
            const sp = u.eng.spec
            if (sp && sp.event === 'end') this._exec_spec(p, opp, sp, u, l, u.card.id)
          }
          if (this._resolve_deck_out_winner() != null) return
          for (const a of u.attachments) {
            this._exec_card_event_specs(p, opp, a.id, [a.engine.spec, a.engine.auraSpec], ['end'], u, l)
            if (this._resolve_deck_out_winner() != null) return
          }
        }
        const fld = p.fields[l]
        if (fld) {
          const fe = fld.engine, fab = fe.ability
          if (fab === 'endFieldHeal' && p.units[l] && opp.units[l]) { const h = this._heal_unit(p, p.units[l], 1); this._record_telemetry(p, fld.id, true, true, h > 0) }
          else if (fab === 'millTower' && p.units[l] && !opp.units[l] && this.round_num >= MILL_START_ROUND) { const m = this._mill_opponent(p, opp, Math.trunc(Number(fe.millAmount ?? 2))); this._record_telemetry(p, fld.id, true, true, m > 0) }
          this._exec_card_event_specs(p, opp, fld.id, [fe.spec, fe.auraSpec], ['end'], p.units[l], l)
          if (this._resolve_deck_out_winner() != null) return
        }
      }
    }
  }

  /* ---------- card playing (RuleTrial-derived: quest slots via _quest_allowed) ---------- */
  _quest_allowed(p) { return this._active_quest_count(p) < 2 }
  _play_card_from_hand(p, opp, hand_idx, is_follow = false, follow_depth = 0) {
    return this._action_scope(p.pid, () => {
      const card = p.hand[hand_idx], eng = card.engine, ctype = eng.type
      if (ctype === 'unit') {
        const empty = [1, 0, 2].filter((l) => p.units[l] == null)
        if (!empty.length) return false
        const lane = this._choose_deploy_lane(p, opp, card, empty)
        if (!this._pay_mana(p, card, is_follow)) return false
        p.hand.splice(hand_idx, 1)
        this._record_played(p, card.id)
        const hp = Math.trunc(Number(eng.hp))
        const u = new Unit({ card, owner: p.pid, lane, max_hp: hp, hp, base_atk: Math.trunc(Number(eng.atk)) })
        p.units[lane] = u
        this.emit({ type: 'deploy', side: p.pid, lane, card: card.id })
        this._progress_quests(p, 'deployQuest', 1)
        if (this._resolve_deck_out_winner() == null) this._trigger_unit_entry(p, opp, u)
        return true
      }
      if (ctype === 'item') {
        const target = this._choose_attach_target(p, opp, card)
        if (!target) return false
        if (!this._pay_mana(p, card, is_follow)) return false
        p.hand.splice(hand_idx, 1)
        this._record_played(p, card.id)
        target.attachments.push(card)
        this.emit({ type: 'attach', side: p.pid, lane: target.lane, card: card.id })
        this._progress_quests(p, 'itemQuest', 1)
        if (this._resolve_deck_out_winner() == null) this._trigger_item_attach(p, opp, target, card)
        return true
      }
      if (ctype === 'field') {
        const lane = this._choose_field_lane(p, opp, card)
        if (lane == null) return false
        if (!this._pay_mana(p, card, is_follow)) return false
        p.hand.splice(hand_idx, 1)
        this._record_played(p, card.id)
        if (p.fields[lane] != null) p.grave.push(p.fields[lane])
        p.fields[lane] = card
        this.emit({ type: 'field', side: p.pid, lane, card: card.id })
        this._progress_quests(p, 'fieldQuest', 1)
        if (this._resolve_deck_out_winner() == null) this._trigger_field_entry(p, opp, card, lane)
        return true
      }
      if (ctype === 'quest') {
        if (!this._quest_allowed(p, card)) return false
        if (!this._pay_mana(p, card, is_follow)) return false
        p.hand.splice(hand_idx, 1)
        this._record_played(p, card.id)
        p.quests.push(new ActiveQuest(card, Math.trunc(Number((eng.spec || {}).n || 2)) || 2))
        this.emit({ type: 'questStart', side: p.pid, card: card.id })
        return true
      }
      if (ctype === 'spell' || ctype === 'resource') {
        if (!this._can_play_tactic(p, opp, card)) return false
        if (!this._pay_mana(p, card, is_follow)) return false
        p.hand.splice(hand_idx, 1)
        this._record_played(p, card.id)
        this.emit({ type: 'tactic', side: p.pid, card: card.id })
        if (ctype === 'spell') { if (Math.trunc(Number(eng.cost)) >= 2) p.spells_played_ge2 += 1 }
        else {
          for (const u of p.units) if (u && u.eng.ability === 'caravanTrader' && p.merchant_proc_round !== this.round_num) {
            p.merchant_proc_round = this.round_num
            u.temp_atk += 1
            this._grant_shield(u, 1)
            this._record_telemetry(p, u.card.id, true, true, true)
          }
        }
        this._resolve_tactic(p, opp, card, follow_depth)
        p.grave.push(card)
        if (this._resolve_deck_out_winner() == null) this._progress_quests(p, ctype === 'spell' ? 'spellQuest' : 'resourceQuest', 1)
        return true
      }
      return false
    })
  }
  _choose_deploy_lane(p, opp, card, empty) {
    const bot = () => {
      const eng = card.engine, ab = eng.ability, sp = eng.spec || {}
      const conds = (sp.conditions || []).filter((c) => Array.isArray(c)).map((c) => c[0])
      if (conds.includes('center') || ['armorCenter', 'middlePower', 'centerShieldEntry'].includes(ab)) if (empty.includes(1)) return 1
      if (conds.includes('outer') || ab === 'outerSplash') for (const l of [0, 2]) if (empty.includes(l)) return l
      if (ab === 'pingEntry' || sp.target === 'enemyLane') for (const l of empty) if (opp.units[l]) return l
      let best = empty[0], best_sc = -99
      for (const l of empty) { const sc = (opp.units[l] ? 3 : 2) + (p.fields[l] ? 2 : 0) + (l === 1 ? 1 : 0); if (sc > best_sc) { best_sc = sc; best = l } }
      return best
    }
    if (empty.length === 1) return empty[0]
    const v = this.ask('deployLane', p.pid, { card: card.id, options: empty }, bot)
    return empty.includes(v) ? v : bot()
  }
  /** legal attach targets (shared by the engine and the UI) */
  attach_targets(p, card) {
    const is_pet = card.subtype === 'คู่หู' || card.engine.source === 'สัตว์เลี้ยง'
    const cg = card.copyGroup ?? card.id
    return p.units.filter((u) => u && u.attachments.length < MAX_ATTACHMENTS && !(is_pet && u.has_pet()) && !u.attachments.some((a) => (a.copyGroup ?? a.id) === cg))
  }
  _choose_attach_target_bot(p, opp, card) { return this.quiet(() => this._choose_attach_target(p, opp, card)) }
  _choose_attach_target(p, opp, card) {
    const is_pet = card.subtype === 'คู่หู' || card.engine.source === 'สัตว์เลี้ยง'
    const valid = this.attach_targets(p, card)
    if (!valid.length) return null
    const bot = () => {
      if (B2PLUS.has(this.policies[p.pid])) return maxBy(valid, (u) => AI.b2.attachment_value(this, p, opp, card, u))
      return sortedBy(valid, (u) => [-(is_pet && u.eng.ability === 'petGuard' ? 1 : 0), -u.hp, -u.base_atk])[0]
    }
    return this.pickUnit('attach', p.pid, valid, bot, { card: card.id })
  }
  /** FreeField: every legal slot, including replacing an own field where that slot alone would be legal (R05) */
  legal_lanes(p, c) {
    const lanes = []
    for (const lane of [1, 0, 2]) {
      const shadow = Object.assign(Object.create(Object.getPrototypeOf(p)), p)
      shadow.fields = [...p.fields]; shadow.fields[lane] = null
      if (AI.b2.legal_field_lanes(shadow, c).includes(lane)) lanes.push(lane)
    }
    return lanes
  }
  _choose_field_lane(p, opp, c) {
    const lanes = this.legal_lanes(p, c)
    if (this.field_controller != null) { const lane = this.field_controller(p, opp, c, lanes); return Number.isInteger(lane) && lanes.includes(lane) ? lane : null }
    if (!lanes.length) return null
    const bot = () => maxBy(lanes, (l) => AI.b2.field_value(this, p, opp, c, l) - (p.fields[l] ? AI.b2.field_value(this, p, opp, p.fields[l], l) : 0))
    if (lanes.length === 1) return lanes[0]
    const v = this.ask('fieldLane', p.pid, { card: c.id, options: lanes }, bot)
    return lanes.includes(v) ? v : bot()
  }
  _trigger_unit_entry(p, opp, u, from_hand = true) {
    const eng = u.eng, ab = eng.ability, l = u.lane
    const req = (eng.rules || '').includes('เมื่อลงจากมือ')
    const skip = req && !from_hand
    if (ab === 'buffEntry') { if (!skip) { const na = this._pick_near_ally(p, l, 'buff'); if (na) { na.temp_atk += 1; this._record_telemetry(p, u.card.id, true, true, true) } } }
    else if (ab === 'healNeighbor') { if (!skip) { const na = this._pick_near_ally(p, l, 'heal'); if (na) { const h = this._heal_unit(p, na, 1); this._record_telemetry(p, u.card.id, true, true, h > 0) } } }
    else if (ab === 'healEntry') { if (!skip) { const a = this._pick_best_ally(p, 'heal'); if (a) { const h = this._heal_unit(p, a, 2); this._record_telemetry(p, u.card.id, true, true, h > 0) } } }
    else if (ab === 'drawEntry') { if (!skip) { const d = this._draw_cards(p, 1); this._record_telemetry(p, u.card.id, true, true, d > 0 || p.deck_out_lost) } }
    else if (ab === 'selfShieldEntry') this._record_telemetry(p, u.card.id, true, true, this._grant_shield(u, 1))
    else if (ab === 'centerShieldEntry' && l === 1) { const na = this._pick_near_ally(p, l, 'shield'); if (na) this._record_telemetry(p, u.card.id, true, true, this._grant_shield(na, 2)) }
    else if (ab === 'graveShieldEntry') { if (p.grave.filter((c) => c.engine.type === 'unit').length >= 2) this._record_telemetry(p, u.card.id, true, true, this._grant_shield(u, 1)) }
    else if (ab === 'pingEntry' && opp.units[l]) { this._record_telemetry(p, u.card.id, true, true, true); this._damage_unit(p, opp, opp.units[l], 1, false) }
    else if (ab === 'questEntry') { if (this._progress_quests(p, 'any', 1) > 0) this._record_telemetry(p, u.card.id, true, true, true) }
    else if (ab === 'stripEntry' && this.round_num >= 3 && opp.hand.length >= 4 && p.strip_dealt_this_round < 1) {
      p.strip_dealt_this_round += 1
      opp.grave.push(opp.hand.splice(this._pick_discard_index(opp), 1)[0])
      this._record_telemetry(p, u.card.id, true, true, true)
    } else if (ab === 'generic') { const sp = eng.spec; if (sp && sp.event === 'entry') this._exec_spec(p, opp, sp, u, l, u.card.id) }
    if (this._resolve_deck_out_winner() != null) return
    const fld = p.fields[l]
    if (fld) { const au = fld.engine.auraSpec; if (au && au.event === 'entry') this._exec_spec(p, opp, au, u, l, fld.id) }
  }
  _trigger_item_attach(p, opp, u, card) {
    const eng = card.engine, ab = eng.ability
    if (ab === 'hp2') { u.max_hp += 2; u.hp += 2; this._record_telemetry(p, card.id, true, true, true) }
    else if (ab === 'drawEntry') { const d = this._draw_cards(p, 1); this._record_telemetry(p, card.id, true, true, d > 0 || p.deck_out_lost) }
    else if (ab === 'moveReady') { const add = Math.trunc(Number(eng.petHp ?? 1)); u.max_hp += add; u.hp += add; this._record_telemetry(p, card.id, true, true, add > 0) }
    else if (ab === 'guardItem') this._record_telemetry(p, card.id, true, true, this._grant_shield(u, Math.trunc(Number(eng.equipShield ?? 2))))
    else if (ab === 'bunnyTrail') {
      const dests = this._adjacent_lanes(u.lane).filter((dl) => p.units[dl] == null)
      const order = dests.length > 1 ? this.pickLaneOrder(p.pid, dests, 'bunnyTrail') : dests
      for (const dl of order) {
        if (p.units[dl] != null) continue
        const was = u.ready
        if (this._move_unit(p, opp, u, dl, true, false)) {
          this._record_telemetry(p, card.id, true, true, true)
          if (was && u.ready && !u.attacked_this_round && opp.units[dl]) this._attack(p, opp, u)
          break
        }
      }
    } else if (ab === 'generic') this._exec_card_event_specs(p, opp, card.id, [eng.spec, eng.auraSpec], ['attach', 'entry'], u, u.lane)
  }
  _trigger_field_entry(p, opp, card, lane) {
    const eng = card.engine, ab = eng.ability
    if (ab === 'move') { if (this._move_best_ally_free(p, opp, { keep_ready: true })) this._record_telemetry(p, card.id, true, true, true) }
    else if (ab === 'pingEntry' && opp.units[lane]) { this._record_telemetry(p, card.id, true, true, true); this._damage_unit(p, opp, opp.units[lane], 1, false) }
    else if (ab === 'drawCenter' && lane === 1) { const d = this._draw_cards(p, 2); this._record_telemetry(p, card.id, true, true, d > 0 || p.deck_out_lost) }
    else if (ab === 'reviveCenter' && lane === 1) { if (this._revive_from_grave(p, 1, 1)) this._record_telemetry(p, card.id, true, true, true) }
    else if (ab === 'generic') { const sp = eng.spec; if (sp && sp.event === 'entry') this._exec_spec(p, opp, sp, p.units[lane], lane, card.id) }
  }
  _can_play_tactic(p, opp, card) {
    const eng = card.engine, ab = eng.ability
    const has_enemy = opp.units.some((u) => u != null), has_ally = p.units.some((u) => u != null)
    if (['hit3', 'hitAll', 'hawk', 'slashCenter3', 'meteorBanish', 'hawkDragon', 'hitTribe'].includes(ab)) {
      if (!has_enemy) return false
      if (ab === 'hawkDragon' && !p.units.some((u) => u && u.family === 'มังกร')) return false
      if (ab === 'hitTribe' && !p.units.some((u) => u && u.family === 'สัตว์ป่า')) return false
    } else if (ab === 'heal3' || ab === 'withdrawTarot') { if (!has_ally) return false }
    else if (ab === 'temper') { if (!p.units.some((u) => u && u.temper_used_round !== this.round_num)) return false }
    else if (ab === 'rallyAttack') { if (!p.units.some((u) => u && u.ready && !u.attacked_this_round && opp.units[u.lane])) return false }
    else if (ab === 'swapLanes') { if (![[0, 1], [1, 2]].some(([a, b]) => p.units[a] && p.units[b] && !this._is_frozen(p.units[a]) && !this._is_frozen(p.units[b]))) return false }
    else if (ab === 'trail') { if (!p.units.some((u) => u && u.ready && !this._is_frozen(u) && this._adjacent_lanes(u.lane).some((dl) => p.units[dl] == null))) return false }
    else if (ab === 'move') { if (!p.units.some((u) => u && !this._is_frozen(u) && this._adjacent_lanes(u.lane).some((dl) => p.units[dl] == null))) return false }
    else if (ab === 'breakGear' || ab === 'bounceGear') { if (!opp.units.some((u) => u && u.has_equip())) return false }
    else if (ab === 'bounceTarot') { const cap = Math.trunc(Number(eng.bounceCap ?? 2)); if (!opp.units.some((u) => u && Math.trunc(Number(u.eng.cost)) <= cap)) return false }
    else if (ab === 'rise') { if (!this._can_revive_from_grave(p, Math.trunc(Number(eng.reviveCap ?? 2)))) return false }
    else if (ab === 'recall2') { if (!this._can_recall_from_grave(p, 2, null, true)) return false }
    else if (ab === 'searchKin') { if (!has_ally) return false }
    else if (ab === 'deployAlly') { const cap = Math.trunc(Number(eng.deployCap ?? 1)); if (!p.units.some((u) => u == null) || !p.hand.some((c) => c !== card && c.engine.type === 'unit' && Math.trunc(Number(c.engine.cost)) <= cap)) return false }
    else if (ab === 'millTarot') { if (this.round_num < MILL_START_ROUND || ![0, 1, 2].some((l) => p.units[l] && p.units[l].is_glow && !opp.units[l])) return false }
    else if (ab === 'millWounded') { if (this.round_num < MILL_START_ROUND || ![0, 1, 2].some((l) => p.units[l] && p.units[l].is_glow && opp.units[l] && opp.units[l].hp < opp.units[l].max_hp)) return false }
    else if (ab === 'poisonGrave') { if (p.grave.filter((c) => c.engine.type === 'unit').length < 2 || !opp.units.some((u) => u && u.hp < u.max_hp)) return false }
    else if (ab === 'slimeFreeze') { if (!p.units.some((u) => u && u.family === 'สไลม์') || ![0, 1, 2].some((l) => p.units[l] && opp.units[l])) return false }
    else if (ab === 'banditResource') {
      const can_strip = p.units.some((u) => u && u.eng.ability === 'caravanTrader') && this.round_num >= 3 && opp.hand.length >= 4 && p.strip_dealt_this_round < 1
      if (p.hand.length < 2 && !can_strip) return false
    } else if (ab === 'recycleQuest') {
      const can_arch = p.deck.length <= 3 && !p.chronicler_archive_used && p.grave.length > 0
      if (!can_arch && this._active_quest_count(p) === 0) return false
    } else if (ab === 'generic') {
      const sp = eng.spec
      if (sp) {
        if (!this._check_conditions(p, opp, sp.conditions || [], null, null, sp.target ?? null)) return false
        if (!this._has_valid_spec_target(p, opp, sp, null, null, true)) return false
      }
    }
    return true
  }

  _resolve_tactic(p, opp, card, follow_depth = 0) {
    this._action_scope(p.pid, () => {
      const eng = card.engine, ab = eng.ability, cid = card.id
      const T = (eff) => this._record_telemetry(p, cid, true, true, eff)
      if (ab === 'hit3') {
        const t = this._pick_best_enemy(opp, 3)
        if (t) { this._damage_unit(p, opp, t, 3 + (t.family === 'อันเดด' ? Math.trunc(Number(eng.purgeUndead ?? 1)) : 0), false); T(true) }
      } else if (ab === 'hitAll') {
        let any_ = false
        for (let l = 0; l < 3; l++) if (opp.units[l]) { any_ = true; this._damage_unit(p, opp, opp.units[l], 1, false) }
        if (any_) T(true)
      } else if (ab === 'hawk') {
        const t = this._pick_best_enemy(opp, 2, true)
        if (t) { this._damage_unit(p, opp, t, t.hp < t.max_hp ? 2 : 1, false); T(true) }
      } else if (ab === 'hawkDragon') {
        const t = this._pick_best_enemy(opp, 3, true)
        if (t) { this._damage_unit(p, opp, t, t.hp < t.max_hp ? 3 : 2, false); T(true) }
      } else if (ab === 'hitTribe') {
        const t = this._pick_best_enemy(opp, 1)
        if (t) { this._damage_unit(p, opp, t, 1, false); T(true) }
      } else if (ab === 'slashCenter3') {
        const t = opp.units[1] ? opp.units[1] : this._pick_best_enemy(opp, 2)
        if (t) { this._damage_unit(p, opp, t, t.lane === 1 ? 3 : 2, false); T(true) }
      } else if (ab === 'meteorBanish') {
        const t = this._pick_best_enemy(opp, 4)
        if (t) { this._damage_unit(p, opp, t, 4, false, true, true); T(true) }
      } else if (ab === 'heal3') {
        const t = this._pick_best_ally(p, 'heal', null, null, false, 3)
        if (t) T(this._heal_unit(p, t, 3) > 0)
      } else if (ab === 'draw1' || ab === 'draw2') {
        const d = this._draw_cards(p, ab === 'draw2' ? 2 : 1); T(d > 0 || p.deck_out_lost)
      } else if (ab === 'divine') {
        const top = []
        for (let i = 0, n = Math.min(5, p.deck.length); i < n; i++) top.push(p.deck.pop())
        if (top.length) {
          const bot = minBy(top.map((_, i) => i), (i) => [top[i].engine.type === 'unit' ? 0 : 1, top[i].mana])
          const v = this.ask('pick:divine', p.pid, { options: top.map((c) => c.id) }, bot)
          const pi = Number.isInteger(v) && v >= 0 && v < top.length ? v : bot
          const pick = top.splice(pi, 1)[0]
          if (p.hand.length < HAND_CAP) p.hand.push(pick); else p.grave.push(pick)
          p.deck = [...top].reverse().concat(p.deck)
          T(true)
        } else T(false)
      } else if (ab === 'searchKin') {
        const fams = new Set(p.units.filter((u) => u && u.family).map((u) => u.family))
        const cap = Math.trunc(Number(eng.findCap ?? 3))
        const matches = []
        p.deck.forEach((dc, i) => { if (dc.engine.type === 'unit' && fams.has(dc.engine.family) && Math.trunc(Number(dc.engine.cost)) <= cap) matches.push(i) })
        let found_any = false
        if (matches.length) {
          const ids = [...new Set(matches.map((i) => p.deck[i].id))]
          const v = ids.length > 1 ? this.ask('pick:search', p.pid, { options: ids }, p.deck[matches[0]].id) : ids[0]
          const i = matches.find((k) => p.deck[k].id === v) ?? matches[0]
          const found = p.deck.splice(i, 1)[0]
          if (p.hand.length < HAND_CAP) p.hand.push(found); else p.grave.push(found)
          this.rng.shuffle(p.deck)
          found_any = true
        }
        T(found_any)
      } else if (ab === 'temper') {
        const elig = p.units.filter((u) => u != null && u.temper_used_round !== this.round_num)
        if (elig.length) {
          const bot = () => B2PLUS.has(this.policies[p.pid]) ? sortedBy(elig, (u) => -AI.b2.ally_value(this, p, opp, u, 'temper', eng.temperPower ?? 2))[0] : sortedBy(elig, (u) => [-(u.ready && opp.units[u.lane] ? 1 : 0), -u.base_atk, u.lane])[0]
          const t = this.pickUnit('ally', p.pid, elig, bot, { op: 'temper' })
          const before = t.persistent_atk
          t.temper_used_round = this.round_num
          t.persistent_atk = Math.min(PERSISTENT_ATK_CAP, t.persistent_atk + Math.trunc(Number(eng.temperPower ?? 2)))
          T(t.persistent_atk > before)
        }
      } else if (ab === 'rallyAttack') {
        const cands = p.units.filter((u) => u && u.ready && !u.attacked_this_round && opp.units[u.lane])
        if (cands.length) {
          const u = this.pickUnit('ally', p.pid, cands, () => cands[0], { op: 'rally' })
          u.temp_atk += Math.trunc(Number(eng.rallyPower ?? 2))
          T(true)
          this._attack(p, opp, u, follow_depth)
        }
      } else if (ab === 'trail') {
        if (this._move_best_ally_free(p, opp, { keep_ready: true, allow_attack: true, require_ready: true, follow_depth })) T(true)
      } else if (ab === 'move') {
        if (this._move_best_ally_free(p, opp, { keep_ready: true, allow_attack: false })) T(true)
      } else if (ab === 'swapLanes') {
        const pairs = [[0, 1], [1, 2]].filter(([a, b]) => p.units[a] && p.units[b] && !this._is_frozen(p.units[a]) && !this._is_frozen(p.units[b]))
        let order = [[0, 1], [1, 2]]
        if (pairs.length > 1) { const v = this.ask('pick:swap', p.pid, { options: pairs }, 0); if (v === 1) order = [[1, 2], [0, 1]] }
        for (const [a, b] of order) if (this._swap_lanes(p, opp, a, b)) { T(true); break }
      } else if (ab === 'recall2') {
        if (this._recall_from_grave(p, 2)) T(true)
      } else if (ab === 'rise') {
        if (this._revive_from_grave(p, Math.trunc(Number(eng.reviveCap ?? 2)))) T(true)
      } else if (ab === 'deployAlly') {
        const cap = Math.trunc(Number(eng.deployCap ?? 1))
        const empty = [1, 0, 2].filter((l) => p.units[l] == null)
        if (empty.length) {
          const legal = []
          p.hand.forEach((hc, i) => { if (hc.engine.type === 'unit' && Math.trunc(Number(hc.engine.cost)) <= cap) legal.push(i) })
          if (legal.length) {
            const v = legal.length > 1 ? this.ask('pick:hand', p.pid, { kind: 'deployAlly', options: legal.map((i) => p.hand[i].id), legal }, legal[0]) : legal[0]
            const i = legal.includes(v) ? v : legal[0]
            const uc = p.hand.splice(i, 1)[0]
            const lane = this._choose_deploy_lane(p, opp, uc, empty)
            const hp = Math.trunc(Number(uc.engine.hp))
            const u = new Unit({ card: uc, owner: p.pid, lane, max_hp: hp, hp, base_atk: Math.trunc(Number(uc.engine.atk)) })
            p.units[lane] = u
            this._record_played(p, uc.id)
            this.emit({ type: 'deploy', side: p.pid, lane, card: uc.id, via: cid })
            T(true)
            this._progress_quests(p, 'deployQuest', 1)
            if (this._resolve_deck_out_winner() == null) this._trigger_unit_entry(p, opp, u)
          }
        }
      } else if (ab === 'withdrawTarot') {
        const t = this._pick_best_ally(p, 'heal')
        if (t) {
          if (p.hand.length < HAND_CAP) {
            p.units[t.lane] = null
            for (const a of t.attachments) p.grave.push(a)
            p.hand.push(t.card)
            this.emit({ type: 'withdraw', side: p.pid, lane: t.lane, card: t.card.id })
            T(true)
          } else T(false)
        }
      } else if (ab === 'bounceTarot') {
        const cap = Math.trunc(Number(eng.bounceCap ?? 2))
        let cands = opp.units.filter((u) => u && Math.trunc(Number(u.eng.cost)) <= cap)
        if (B2PLUS.has(this.policies[p.pid])) cands = sortedBy(cands, (u) => -AI.b2.enemy_value(this, p, opp, u, 'bounce'))
        if (cands.length) {
          const u = this.pickUnit('enemy', p.pid, cands, () => cands[0], { op: 'bounce' })
          opp.units[u.lane] = null
          for (const a of u.attachments) opp.grave.push(a)
          if (opp.hand.length < HAND_CAP) opp.hand.push(u.card); else opp.grave.push(u.card)
          this.emit({ type: 'bounce', side: opp.pid, lane: u.lane, card: u.card.id })
          T(true)
        }
      } else if (ab === 'breakGear' || ab === 'bounceGear') {
        let targets = opp.units.filter((u) => u && u.has_equip())
        if (B2PLUS.has(this.policies[p.pid])) targets = sortedBy(targets, (u) => { const v = u.attachments.filter((a) => AI.b2.is_gear(a)).map((a) => AI.b2.gear_value(this, p, opp, u, a)); return -(v.length ? Math.max(...v) : 0) })
        if (targets.length) {
          const u = this.pickUnit('enemy', p.pid, targets, () => targets[0], { op: ab })
          let gear = u.attachments.map((a, i) => [i, a])
          if (B2PLUS.has(this.policies[p.pid])) gear = sortedBy(gear, ([, a]) => (AI.b2.is_gear(a) ? -AI.b2.gear_value(this, p, opp, u, a) : 0))
          const isEq = (a) => a.subtype === 'อุปกรณ์' || a.engine.category === 'อุปกรณ์'
          const eqs = gear.filter(([, a]) => isEq(a))
          if (eqs.length) {
            let pickI = eqs[0][0]
            if (eqs.length > 1) { const v = this.ask('pick:gear', p.pid, { options: eqs.map(([, a]) => a.id), idx: eqs.map(([i]) => i), lane: u.lane }, pickI); if (eqs.some(([i]) => i === v)) pickI = v }
            const eq = u.attachments.splice(pickI, 1)[0]
            if (ab === 'bounceGear' && opp.hand.length < HAND_CAP) opp.hand.push(eq); else opp.grave.push(eq)
            T(true)
          }
        }
      } else if (ab === 'millTarot') {
        if (this.round_num >= MILL_START_ROUND && [0, 1, 2].some((l) => p.units[l] && p.units[l].is_glow && !opp.units[l])) T(this._mill_opponent(p, opp, Math.trunc(Number(eng.millAmount ?? 2))) > 0)
      } else if (ab === 'millWounded') {
        const lanes = [0, 1, 2].filter((l) => p.units[l] && p.units[l].is_glow && opp.units[l] && opp.units[l].hp < opp.units[l].max_hp)
        if (lanes.length) {
          const l = lanes.length > 1 ? this.pickUnit('enemy', p.pid, lanes.map((x) => opp.units[x]), () => opp.units[lanes[0]], { op: 'millWounded' }).lane : lanes[0]
          this._mill_opponent(p, opp, Math.trunc(Number(eng.millAmount ?? 2)))
          this._damage_unit(p, opp, opp.units[l], Math.trunc(Number(eng.woundHit ?? 1)), false)
          T(true)
        }
      } else if (ab === 'banditResource') {
        const has_merch = p.units.some((u) => u && u.eng.ability === 'caravanTrader')
        const can_strip = has_merch && this.round_num >= 3 && opp.hand.length >= 4 && p.strip_dealt_this_round < 1
        let mode = can_strip ? 'strip' : p.hand.length ? 'self' : null
        if (can_strip && p.hand.length) { const v = this.ask('bandit', p.pid, { options: ['strip', 'self'] }, 'strip'); if (v === 'self' || v === 'strip') mode = v }
        if (mode === 'strip') { p.strip_dealt_this_round += 1; opp.grave.push(opp.hand.splice(this._pick_discard_index(opp), 1)[0]); T(true) }
        else if (mode === 'self') { p.grave.push(p.hand.splice(this._pick_discard_index(p), 1)[0]); this._draw_cards(p, 2); T(true) }
        else T(false)
      } else if (ab === 'poisonGrave') {
        let cands = opp.units.filter((u) => u && u.hp < u.max_hp)
        if (B2PLUS.has(this.policies[p.pid])) cands = sortedBy(cands, (u) => u.poison)
        if (cands.length) {
          const u = this.pickUnit('enemy', p.pid, cands, () => cands[0], { op: 'poison' })
          const was = u.poison; u.poison = true; T(!was)
        }
      } else if (ab === 'slimeFreeze') {
        let lanes = [0, 1, 2].filter((l) => p.units[l] && opp.units[l])
        if (B2PLUS.has(this.policies[p.pid])) lanes = sortedBy(lanes, (l) => -AI.b2.enemy_value(this, p, opp, opp.units[l], 'freeze'))
        if (lanes.length) {
          const u = this.pickUnit('enemy', p.pid, lanes.map((l) => opp.units[l]), () => opp.units[lanes[0]], { op: 'freeze' })
          const b = u.frozen_until_round; const a = this._apply_freeze(u, 0); T(a > b)
        }
      } else if (ab === 'recycleQuest') {
        const can_arch = p.deck.length <= 3 && !p.chronicler_archive_used && p.grave.length
        let mode = can_arch ? 'archive' : 'quest'
        if (can_arch && this._active_quest_count(p) > 0) { const v = this.ask('recycle', p.pid, { options: ['archive', 'quest'] }, 'archive'); if (v === 'quest') mode = 'quest' }
        if (mode === 'archive') { p.chronicler_archive_used = true; p.deck.unshift(p.grave.pop()); T(true) }
        else if (this._progress_quests(p, 'any', 2) > 0) T(true)
      } else if (ab === 'generic') {
        const sp = eng.spec
        if (sp) this._exec_spec(p, opp, sp, null, null, cid)
      }
    })
  }

  /* ---------- Leader & Emergency Archive ---------- */
  _can_use_emergency_archive(p) {
    return !p.emergency_archive_used && p.milled_taken_total >= 2 && p.deck.length <= 3 && p.mana >= 2 && p.grave.length > 0
  }
  _use_emergency_archive(p) {
    return this._action_scope(p.pid, () => {
      if (!this._can_use_emergency_archive(p)) return false
      p.emergency_archive_used = true
      p.mana -= 2
      const take = Math.min(3, p.grave.length)
      const returned = []
      for (let i = 0; i < take; i++) returned.push(p.grave.pop())
      returned.reverse()
      p.deck = returned.concat(p.deck)
      this.feature_hits.emergency_archive = (this.feature_hits.emergency_archive || 0) + 1
      this.emit({ type: 'archive', side: p.pid, n: take })
      return true
    })
  }
  _maybe_use_emergency_archive(p) { return this._use_emergency_archive(p) }
  _can_use_grad_doctor_archive(p) {
    const eng = p.leader_card.engine
    if (p.leader_used || eng.ability !== 'quest2') return false
    return p.mana >= Math.trunc(Number(eng.cost)) && p.milled_taken_total >= Math.trunc(Number(eng.archiveMillMin ?? 2)) && p.deck.length <= Math.trunc(Number(eng.archiveDeckMax ?? 5)) && p.grave.length > 0
  }
  _use_grad_doctor(p, mode = 'auto') {
    if (!this._leader_round_legal(p)) return false
    return this._action_scope(p.pid, () => {
      const lc = p.leader_card, eng = lc.engine
      if (p.leader_used || eng.ability !== 'quest2') return false
      const cost = Math.trunc(Number(eng.cost))
      if (p.mana < cost) return false
      const arch = Math.trunc(Number(eng.archiveCount ?? 4))
      let used = false
      if ((mode === 'auto' || mode === 'archive') && this._can_use_grad_doctor_archive(p)) {
        const take = Math.min(arch, p.grave.length), ret = []
        for (let i = 0; i < take; i++) ret.push(p.grave.pop())
        ret.reverse()
        p.deck = ret.concat(p.deck)
        this.feature_hits.grad_doctor_archive = (this.feature_hits.grad_doctor_archive || 0) + 1
        used = true
      } else if ((mode === 'auto' || mode === 'quest') && mode !== 'archive' && this._active_quest_count(p) > 0) {
        this._progress_quests(p, 'any', 2)
        used = true
      }
      if (used) {
        p.mana -= cost
        p.leader_used = true
        this._record_played(p, lc.id)
        this._record_telemetry(p, lc.id, true, true, true)
        this.emit({ type: 'leader', side: p.pid, card: lc.id, mode })
      }
      return used
    })
  }
  _leader_round_legal() { return true }
  /** legal targets for a targeted leader (buff3 / covers); empty array = untargeted leader */
  leader_targets(p, opp) {
    const ab = p.leader_card.engine.ability
    if (ab === 'buff3') return p.units.filter((u) => u && u.ready && !u.attacked_this_round && opp.units[u.lane])
    if (ab === 'forgeCover') return p.units.filter((u) => u && u.has_equip())
    if (ab === 'hunterCover') return p.units.filter((u) => u && u.has_pet())
    if (ab === 'glowCover') return p.units.filter((u) => u && u.is_glow)
    return []
  }
  /** ai_target from the B3.2+ planners, or a unit the human chose (human=true skips the policy check) */
  _maybe_use_leader(p, opp, ai_target = null, human = false) {
    return this._action_scope(p.pid, () => {
      if (p.leader_used || !this._leader_round_legal(p)) return false
      if (ai_target != null && !human && (!B33PLUS.has(this.policies[p.pid]) || !p.units.some((u) => u === ai_target))) return false
      if (ai_target != null && human && !p.units.some((u) => u === ai_target)) return false
      const lc = p.leader_card, eng = lc.engine, cost = Math.trunc(Number(eng.cost))
      if (p.mana < cost) return false
      const ab = eng.ability
      let used = false, eff = false, via_spec = false
      const pool = ai_target != null ? [ai_target] : p.units
      if (ab === 'quest2') return this._use_grad_doctor(p, 'auto')
      else if (ab === 'scholarStudy') { if (p.spells_played_ge2 >= Math.trunc(Number(eng.scholarMinPlays ?? 1))) { const d = this._draw_cards(p, 2); used = true; eff = d > 0 || p.deck_out_lost } }
      else if (ab === 'draw2') { if (p.hand.length <= 5) { const d = this._draw_cards(p, 2); used = true; eff = d > 0 || p.deck_out_lost } }
      else if (ab === 'discount') { if (p.hand.some((c) => c.mana >= 4)) { const b = p.discount_next; p.discount_next = Math.min(2, p.discount_next + Math.trunc(Number(eng.discountPower ?? 2))); used = true; eff = p.discount_next > b } }
      else if (ab === 'hit2') { const t = this._pick_best_enemy(opp, 2); if (t && (t.hp <= 2 || this.round_num >= 4)) { this._damage_unit(p, opp, t, 2, false); used = true; eff = true } }
      else if (ab === 'heal3') { const t = this._pick_best_ally(p, 'heal', null, null, false, 3); if (t && t.max_hp - t.hp >= 2) { const h = this._heal_unit(p, t, 3); used = true; eff = h > 0 } }
      else if (ab === 'buff3') { for (const u of pool) if (u && u.ready && !u.attacked_this_round && opp.units[u.lane]) { u.temp_atk += 3; used = eff = true; break } }
      else if (ab === 'forgeCover') { for (const u of pool) if (u && u.has_equip()) { this._grant_shield(u, 2); u.temp_atk += Math.trunc(Number(eng.coverPower ?? 2)); used = eff = true; break } }
      else if (ab === 'hunterCover') { for (const u of pool) if (u && u.has_pet()) { this._grant_shield(u, 2); u.temp_atk += 1; used = eff = true; break } }
      else if (ab === 'glowCover') { for (const u of pool) if (u && u.is_glow) { this._grant_shield(u, 2); u.temp_atk += 1; used = eff = true; break } }
      else if (ab === 'rise') { if (this._revive_from_grave(p, Math.trunc(Number(eng.reviveCap ?? 2)))) used = eff = true }
      else if (ab === 'rangerMove') { if (this._move_best_ally_free(p, opp, { keep_ready: true, allow_attack: true, max_cost: 2, ranger_buff: true })) used = eff = true }
      else if (ab === 'nomadMove') { if (this._move_best_ally_free(p, opp, { keep_ready: true, allow_attack: false, nomad_buff: true })) used = eff = true }
      else if (ab === 'generic') { const sp = eng.spec; if (sp && this._leader_round_legal(p)) { if (this._exec_spec(p, opp, sp, null, null, lc.id)) { used = true; via_spec = true } } }
      if (used) {
        p.mana -= cost
        p.leader_used = true
        this._record_played(p, lc.id)
        if (!via_spec) this._record_telemetry(p, lc.id, true, true, eff)
        this.emit({ type: 'leader', side: p.pid, card: lc.id })
      }
      return used
    })
  }

  /* ---------- AI turn (ApprovedA derive of the reference loop) ---------- */
  _field_candidate(p, opp, c) { return this.legal_lanes(p, c).length > 0 }
  _field_net_value(p, opp, c) {
    const lanes = this.legal_lanes(p, c)
    if (!lanes.length) return 0
    const net = (l) => AI.b2.field_value(this, p, opp, c, l) - (p.fields[l] ? AI.b2.field_value(this, p, opp, p.fields[l], l) : 0)
    return net(maxBy(lanes, net))
  }
  _run_ai_turn(p, opp) {
    if (this._resolve_deck_out_winner() != null) return
    this._maybe_use_emergency_archive(p)
    const pol = this.policies[p.pid]
    const advanced = ADV.has(pol), value_aware = B2PLUS.has(pol), planning = B3PLUS.has(pol), combat_policy = B33PLUS.has(pol)
    const planner = pol === 'advanced_b3_3' ? AI.b33 : pol === 'advanced_b3_2r' ? AI.b32r : combat_policy ? AI.b32 : AI.b3
    const auto_leader = () => {
      if (planning) { const [ok] = planner.leader_allowed(this, p, opp); if (!ok) return }
      if (combat_policy) { const [target] = planner.leader_target(this, p, opp); this._maybe_use_leader(p, opp, target) }
      else this._maybe_use_leader(p, opp)
    }
    let reserve = 0
    const reserve_now = () => advanced ? AI.reserve_target(this, p, opp) : reserve
    const prot = (cost, unit_exception = false) => {
      if (!advanced || unit_exception) return false
      const keep = reserve_now()
      return p.mana >= cost && p.mana - cost < keep
    }
    const lc = p.leader_card
    if (!p.leader_used && lc.engine.ability === 'discount' && !prot(Math.trunc(Number(lc.engine.cost)))) {
      auto_leader()
      if (this._resolve_deck_out_winner() != null) return
    }
    const has_react = p.hand.some((c) => c.engine.type === 'reaction')
    reserve = has_react && this.round_num >= 2 && p.units.some((u) => u) ? 1 : 0
    if (advanced) reserve = reserve_now()
    if (this.round_num === 1 && p.mana === 4) {
      const low = []
      p.hand.forEach((c, i) => { if (c.engine.type === 'unit' && c.mana <= 2) low.push(i) })
      if (low.length >= 2) {
        const first = sortedBy(low, (i) => -p.hand[i].mana)[0]
        this._play_card_from_hand(p, opp, first)
        if (this._resolve_deck_out_winner() != null) return
        for (let i = 0; i < p.hand.length; i++) {
          const c = p.hand[i]
          if (c.engine.type === 'unit' && this._effective_cost(p, c) <= p.mana) { this._play_card_from_hand(p, opp, i); break }
        }
        if (this._resolve_deck_out_winner() != null) return
      }
    }
    const valueOf = (c) => planner === AI.b33 ? AI.b33.value(this, p, opp, c) : planning ? AI.b3.card_value(this, p, opp, c) : AI.b2.card_value(this, p, opp, c)
    for (let it = 0; it < 12; it++) {
      if (this._resolve_deck_out_winner() != null) return
      if (advanced) reserve = reserve_now()
      if (combat_policy && planner.early_leader(this, p, opp)) {
        auto_leader()
        if (this._resolve_deck_out_winner() != null) return
        reserve = reserve_now()
      }
      if (planner === AI.b33 && AI.b33.paired_action(this, p, opp)) continue
      if (planning && planner.execute_move(this, p, opp, true)) continue
      let best_i = null, best_prio = -999
      for (let i = 0; i < p.hand.length; i++) {
        const c = p.hand[i], t = c.engine.type
        if (t === 'reaction') continue
        const cost = this._effective_cost(p, c)
        const unit_exception = t === 'unit' && (!advanced || p.units.filter((u) => u != null).length < 2)
        if (p.mana - cost < (unit_exception ? 0 : reserve)) continue
        if (p.mana < cost) continue
        let prio
        if (t === 'quest' && this._active_quest_count(p) < 2) prio = 85 - cost
        else if (t === 'unit' && p.units.some((u) => u == null)) prio = 75 + cost * 4
        else if (t === 'field' && this._field_candidate(p, opp, c)) prio = 65 + cost * 2
        else if (t === 'item' && this._choose_attach_target_bot(p, opp, c) != null) prio = 60 + cost * 3
        else if ((t === 'spell' || t === 'resource') && this._can_play_tactic(p, opp, c)) prio = 55 + cost * 3 - p.tactics_played_this_turn * 12
        else continue
        if (planning && t === 'quest') {
          const [adj] = AI.b3.quest_priority(this, p, opp, c)
          if (adj == null) continue
          prio += adj
        }
        if (value_aware) {
          let val = valueOf(c)
          if (t === 'field') val = this._field_net_value(p, opp, c)
          if (val != null) {
            if (val <= 0.25) continue
            prio += Math.min(18, val * 2.5) - cost * 2
          }
        }
        if (prio > best_prio) { best_prio = prio; best_i = i }
      }
      if (best_i == null) break
      if (!this._play_card_from_hand(p, opp, best_i)) break
      if (this._resolve_deck_out_winner() != null) return
    }
    if (!advanced || (!p.leader_used && !prot(Math.trunc(Number(lc.engine.cost))))) auto_leader()
    if (this._resolve_deck_out_winner() != null) return
    if (combat_policy) planner.combat(this, p, opp)
    else {
      for (const l of [1, 0, 2]) {
        if (this._resolve_deck_out_winner() != null) return
        const u = p.units[l]
        if (u && u.ready && !u.attacked_this_round && opp.units[l]) {
          const my_atk = this._get_unit_atk(p, opp, u), en_atk = this._get_unit_atk(opp, p, opp.units[l])
          const kills = my_atk >= opp.units[l].hp
          const survives_well = u.hp - en_atk >= 2 || u.shield >= en_atk
          const good_trade = kills && (en_atk < u.hp || Math.trunc(Number(opp.units[l].eng.cost)) >= Math.trunc(Number(u.eng.cost)))
          const has_proc = ['ninjaChoice', 'splash', 'outerSplash', 'freezeThisRound', 'poisonCombat'].includes(u.eng.ability)
          if (my_atk > 0 && (good_trade || kills || (survives_well && (has_proc || my_atk >= en_atk)) || this.round_num >= 6)) {
            this._attack(p, opp, u)
            if (this._resolve_deck_out_winner() != null) return
          }
        }
      }
    }
    if (planning) {
      for (let k = 0; k < 3; k++) if (this._resolve_deck_out_winner() != null || !planner.execute_move(this, p, opp)) break
    } else {
      for (let l = 0; l < 3; l++) {
        if (this._resolve_deck_out_winner() != null) return
        const u = p.units[l]
        if (!u || !u.ready || u.moved_this_round || this._is_frozen(u)) continue
        const free = this._unit_has_free_move(p, opp, u)
        if (!free && (p.mana < 1 || prot(1))) continue
        for (const dl of this._adjacent_lanes(l)) {
          if (p.units[dl] != null) continue
          const worth = (opp.units[l] != null && opp.units[dl] == null) || (free && dl === 1 && opp.units[l] == null && opp.units[dl] == null)
          if (!worth) continue
          if (this._normal_move_unit(p, opp, u, dl)) {
            if (this._resolve_deck_out_winner() != null) return
            if (u.ready && !u.attacked_this_round && opp.units[dl]) {
              const my_atk = this._get_unit_atk(p, opp, u), en_atk = this._get_unit_atk(opp, p, opp.units[dl])
              if (my_atk > 0 && (my_atk >= opp.units[dl].hp || u.hp - en_atk >= 2)) {
                this._attack(p, opp, u)
                if (this._resolve_deck_out_winner() != null) return
              }
            }
            break
          }
        }
      }
    }
    for (let k = 0; k < 4; k++) {
      if (this._resolve_deck_out_winner() != null) return
      let played = false
      for (let i = 0; i < p.hand.length; i++) {
        const c = p.hand[i]
        if (c.engine.type === 'reaction') continue
        if (advanced && prot(this._effective_cost(p, c), c.engine.type === 'unit' && p.units.filter((u) => u != null).length < 2)) continue
        if (p.mana >= this._effective_cost(p, c)) {
          if (planning && c.engine.type === 'quest' && AI.b3.quest_priority(this, p, opp, c)[0] == null) continue
          if (value_aware) { const val = valueOf(c); if (val != null && val <= 0.25) continue }
          if (this._play_card_from_hand(p, opp, i)) { played = true; break }
        }
      }
      if (this._resolve_deck_out_winner() != null) return
      if (!played) break
    }
  }
}
