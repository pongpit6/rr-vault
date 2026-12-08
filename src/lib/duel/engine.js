/**
 * Crystal Duel rules engine (Work's R3 Final rules, 8 Dec 2026). Pure JS; no UI, no randomness except the seeded rng in the state.
 *
 * Flow: newMatch → (mulligan) → legalActions(state) → act(state, action) … until state.over.
 * Each main action is resolved fully (hits → removal → follow-up effects). If the action grants a follow-up
 * (attack after a move, the ninja's 1-mana spell …) the same player continues the chain (max 3 actions) or ends it.
 * Reactions (ตอบโต้) are asked through state.reactPolicy[side] at the hit window; the bot policy uses one only to save a unit.
 */
import CARDS from './cards.json'
import DATA from './decks.json'
import { effectsOf, TRIBE } from './effects'

export const CARD = Object.fromEntries(CARDS.map((c) => [c.id, c]))
export const RULES = DATA.ruleset
export const DECKS = DATA.decks
export const T = { UNIT: 'ยูนิต', EQUIP: 'อุปกรณ์', PET: 'สัตว์เลี้ยง', FIELD: 'สนาม', SPELL: 'เวท', REACT: 'ตอบโต้', RES: 'ทรัพยากร', QUEST: 'ภารกิจ', CMDR: 'ผู้บัญชาการ' }
const GLOW = 'เรืองแสง'

/* ---------------- rng ---------------- */
export function rngFrom(seed) {
  let s = seed >>> 0 || 1
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const rnd = (st) => { st.rs = (st.rs + 0x6d2b79f5) >>> 0; let t = st.rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const shuffle = (st, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(st) * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

/* ---------------- deck checks ---------------- */
export function deckList(deck) { const out = []; for (const [id, n] of Object.entries(deck.cards)) for (let i = 0; i < n; i++) out.push(id); return out }
/** why a deck is illegal, or null */
export function deckProblem(list, commanderId) {
  if (list.length !== RULES.deckSize) return `ต้องมี ${RULES.deckSize} ใบ (มี ${list.length})`
  if (list.some((id) => !CARD[id])) return 'มีการ์ดที่ไม่รู้จัก'
  if (list.some((id) => CARD[id].type === T.CMDR)) return 'ผู้บัญชาการต้องแยกจากเด็ค'
  if (list.filter((id) => CARD[id].type === T.UNIT).length < RULES.minimumUnits) return `ต้องมียูนิตอย่างน้อย ${RULES.minimumUnits} ใบ`
  const g = {}; for (const id of list) { const k = CARD[id].copyGroup || id; g[k] = (g[k] || 0) + 1; if (g[k] > RULES.maximumCopiesPerCopyGroup) return `${CARD[id].name} เกิน ${RULES.maximumCopiesPerCopyGroup} ใบ (รวมร่างอื่น)` }
  if (!commanderId || CARD[commanderId]?.type !== T.CMDR) return 'ต้องเลือกผู้บัญชาการ 1 ใบ'
  return null
}

/* ---------------- state ---------------- */
let UID = 0
const newUnit = (id, side, lane, st) => { const c = CARD[id]; return { uid: `u${++st.uidN}`, id, side, lane, hp: c.hp, maxHp: c.hp, ready: false, att: null, shield: 0, buff: 0, frozen: 0, firstHit: false, flags: {} } }
export function newMatch({ decks, commanders, seed = 1, starter = 0, names = ['A', 'B'], reactPolicy = ['bot', 'bot'] }) {
  const st = { rs: seed >>> 0 || 1, uidN: 0, round: 0, starter, turn: starter, passes: 0, score: [0, 0], over: false, winner: null, chain: null, log: [], reactPolicy, names, mulligan: [true, true], stats: { triples: [0, 0], actions: [0, 0] } }
  st.p = [0, 1].map((s) => ({ deck: shuffle(st, [...decks[s]]), hand: [], grave: [], banish: [], board: [null, null, null], field: null, quest: null, cmdr: { id: commanders[s], used: false }, mana: 0, discount: 0, spells: [], resUsed: false }))
  for (const s of [0, 1]) for (let i = 0; i < 5; i++) drawRaw(st, s)
  return st
}
/** bot mulligan rule (Work §3): in draw order, up to 3 cards with cost ≥4, or non-units when no 1–2 cost unit is in hand */
export function botMulligan(st, s) {
  const P = st.p[s], hasCheap = P.hand.some((id) => CARD[id].type === T.UNIT && CARD[id].mana <= 2)
  const pick = []; P.hand.forEach((id, i) => { if (pick.length < 3 && (CARD[id].mana >= 4 || (!hasCheap && CARD[id].type !== T.UNIT))) pick.push(i) })
  return pick
}
/** return the hand cards at these indexes: draw replacements first, then shuffle the returned ones back */
export function mulligan(st, s, idxs = []) {
  const P = st.p[s]; if (!st.mulligan[s]) return
  const back = P.hand.filter((_, i) => idxs.includes(i)); P.hand = P.hand.filter((_, i) => !idxs.includes(i))
  for (let i = 0; i < back.length; i++) drawRaw(st, s)
  P.deck = shuffle(st, [...P.deck, ...back]); st.mulligan[s] = false
}
export function startMatch(st) { st.mulligan = [false, false]; startRound(st) }

const drawRaw = (st, s) => { const P = st.p[s]; if (!P.deck.length) return null; const id = P.deck.shift(); if (P.hand.length >= 8) { P.grave.push(id); return id } P.hand.push(id); return id }
/** draw from an ability (counts for draw quests when at least one card came off the deck) */
function draw(st, s, n) { let got = 0; for (let i = 0; i < n; i++) if (drawRaw(st, s)) got++; if (got) questEvent(st, s, 'drawQuest', 1); return got }

function startRound(st) {
  st.round++
  if (st.round > 1) st.starter = 1 - st.starter
  st.turn = st.starter; st.passes = 0; st.chain = null
  for (const s of [0, 1]) {
    const P = st.p[s]; P.mana = RULES.manaByRound[st.round - 1]; P.discount = 0; P.resUsed = false
    for (const u of P.board) if (u) { u.ready = true; u.buff = 0; u.shield = 0; u.firstHit = false; u.flags = {} }
    if (st.round > 1) drawRaw(st, s)
  }
  log(st, `— รอบ ${st.round} · ${st.names[st.starter]} เริ่ม —`)
}
const log = (st, t) => { st.log.push(t); if (st.log.length > 400) st.log.shift() }

/* ---------------- queries ---------------- */
const opp = (s) => 1 - s
const units = (st, s) => st.p[s].board.filter(Boolean)
const allUnits = (st) => [...units(st, 0), ...units(st, 1)]
const findUnit = (st, uid) => allUnits(st).find((u) => u.uid === uid)
const enemyOpp = (st, u) => st.p[opp(u.side)].board[u.lane]
const isFrozen = (st, u) => u.frozen >= st.round
const attCard = (u) => (u.att ? CARD[u.att] : null)
const hasPet = (u) => attCard(u)?.type === T.PET
const isGlow = (u) => CARD[u.id].form === GLOW
const tribeOf = (u) => CARD[u.id].tribe
const injured = (st, u) => u.hp < maxHp(st, u)
export const maxHp = (st, u) => u.maxHp

/** does a condition list hold, for an effect whose source sits at `lane` on side `s` (self = unit or holder, tgt = a chosen target) */
function condOk(st, conds, { s, lane, self, tgt }) {
  for (const [k, v] of conds || []) {
    const P = st.p[s], E = st.p[opp(s)]
    if (k === 'tribe' && !units(st, s).some((u) => tribeOf(u) === v)) return false
    if (k === 'otherTribe' && !units(st, s).some((u) => u !== self && tribeOf(u) === v)) return false
    if (k === 'otherTribeSelf' && !(self && units(st, s).some((u) => u !== self && tribeOf(u) && tribeOf(u) === tribeOf(self)))) return false
    if (k === 'grave' && P.grave.filter((id) => CARD[id].type === T.UNIT).length < (v || 0)) return false
    if (k === 'behind' && !(st.score[s] < st.score[opp(s)])) return false
    if (k === 'attached') { const u = self || (lane != null ? P.board[lane] : null); if (!u?.att) return false }
    if (k === 'hasPet' && !(self && hasPet(self))) return false
    if (k === 'injuredEnemy') { const e = tgt || (lane != null ? E.board[lane] : null); if (!e || !injured(st, e)) return false }
    if (k === 'enemyHp') { const e = tgt || (lane != null ? E.board[lane] : null); if (!e || e.hp < (v || 0)) return false }
    if (k === 'ownField' && !P.field) return false
    if (k === 'ownPresent' && !(lane != null && P.board[lane])) return false
    if (k === 'center' && lane !== 1) return false
    if (k === 'outer' && !(lane === 0 || lane === 2)) return false
    if (k === 'contested' && !(lane != null && P.board[lane] && E.board[lane])) return false
  }
  return true
}
/** every effect that sits on a unit: its own card + its attachment (self = the unit) */
const unitFx = (u) => [...effectsOf(CARD[u.id]).map((e) => ({ e, src: u.id })), ...(u.att ? effectsOf(CARD[u.att]).map((e) => ({ e: e.ev === 'entry' ? { ...e, ev: 'attach' } : e, src: u.att })) : [])]

/** attack power (= counter power before web) */
export function power(st, u) {
  let p = CARD[u.id].atk + u.buff
  const P = st.p[u.side]
  for (const { e } of unitFx(u)) if (e.ev === 'static' && e.op === 'buff' && (e.target === 'self' || e.target === 'ownLane') && condOk(st, e.cond, { s: u.side, lane: u.lane, self: u })) p += e.n
  if (P.field && P.field.lane === u.lane) for (const e of effectsOf(CARD[P.field.id])) if (e.ev === 'static' && e.op === 'buff' && e.target === 'ownLane' && condOk(st, e.cond, { s: u.side, lane: u.lane, self: u })) p += e.n
  return Math.max(0, p)
}
function hasArmor(st, u) {
  for (const { e } of unitFx(u)) if (e.ev === 'static' && e.op === 'armor' && condOk(st, e.cond, { s: u.side, lane: u.lane, self: u })) return true
  const P = st.p[u.side]
  if (P.field && P.field.lane === u.lane) for (const e of effectsOf(CARD[P.field.id])) if (e.ev === 'static' && e.op === 'armor' && condOk(st, e.cond, { s: u.side, lane: u.lane, self: u })) return true
  return false
}
const freeMove = (u) => unitFx(u).some(({ e }) => e.ev === 'static' && e.op === 'freeMove')
const hasSpecial = (u, name) => unitFx(u).some(({ e }) => e.special === name)

/* ---------------- damage ---------------- */
/** one hit; returns HP actually lost. clash = attack/counter hit. The opponent of `actor` may react once per chain. */
function hit(st, u, amount, { clash = false, actor } = {}) {
  if (!u || amount <= 0) return 0
  let d = amount
  if (clash) { if (!u.firstHit) { u.firstHit = true; if (hasArmor(st, u)) d = Math.max(1, d - 1) } }
  if (u.shield > 0) { d = Math.max(0, d - u.shield); u.shield = 0 }
  if (d > 0 && st.chain && u.side !== st.chain.owner && !st.chain.reacted) {
    const r = reactionFor(st, u, d)
    if (r) { const P = st.p[u.side]; P.hand.splice(P.hand.indexOf(r.id), 1); P.grave.push(r.id); P.mana -= r.cost; P.discount = 0; st.chain.reacted = true; d = Math.max(0, d - r.n); log(st, `${st.names[u.side]} ตอบโต้ด้วย${CARD[r.id].name} (−${r.n})`) }
  }
  const lost = Math.min(u.hp, d); u.hp -= d
  return lost
}
/** reaction choice: the bot (and the default player policy) only uses one when it saves a unit; cheapest first */
function reactionFor(st, u, d) {
  const pol = st.reactPolicy[u.side]
  if (pol === 'never') return null
  const P = st.p[u.side]
  const opts = P.hand.map((id) => ({ id, c: CARD[id] })).filter(({ c }) => c.type === T.REACT && c.mana <= P.mana)
    .map(({ id, c }) => ({ id, cost: c.mana, n: effectsOf(c).find((e) => e.op === 'reaction')?.n || 0 }))
  if (!opts.length) return null
  if (typeof pol === 'function') return pol(st, u, d, opts)
  if (d < u.hp) return null // not lethal
  const save = opts.filter((o) => d - o.n < u.hp).sort((a, b) => a.cost - b.cost || b.n - a.n)
  return save[0] || null
}
function heal(st, u, n) { if (!u || n <= 0) return 0; const g = Math.min(n, maxHp(st, u) - u.hp); if (g > 0) { u.hp += g; questEvent(st, u.side, 'healQuest', 1) } return Math.max(0, g) }

/** remove every unit at 0 HP (both sides together), then their death effects (acting side first, left to right) */
function sweep(st, actor = st.turn, banishIds = new Set()) {
  for (let loop = 0; loop < 10; loop++) {
    const dead = []
    for (const s of [actor, opp(actor)]) for (let l = 0; l < 3; l++) { const u = st.p[s].board[l]; if (u && u.hp <= 0) dead.push(u) }
    if (!dead.length) return
    for (const u of dead) {
      const P = st.p[u.side]; P.board[u.lane] = null
      if (banishIds.has(u.uid)) P.banish.push(u.id); else P.grave.push(u.id)
      if (u.att) P.grave.push(u.att)
      log(st, `${CARD[u.id].name} (${st.names[u.side]}) ถูกกำจัด`)
      questEvent(st, opp(u.side), 'killQuest', 1)
    }
    for (const u of dead) for (const { e } of unitFx(u)) if (e.ev === 'death' && condOk(st, e.cond, { s: u.side, lane: u.lane, self: u })) runOp(st, e, { s: u.side, lane: u.lane, self: u, dead: true })
  }
}

/* ---------------- targets and ops ---------------- */
/** automatic pick in a near lane (Work §9) */
function nearPick(st, s, lane, ally) {
  const P = st.p[ally ? s : opp(s)], E = st.p[ally ? opp(s) : s]
  const c = [lane - 1, lane + 1].filter((l) => l >= 0 && l < 3).map((l) => P.board[l]).filter(Boolean)
  if (!c.length) return null
  if (ally) return c.sort((a, b) => (!!E.board[b.lane] - !!E.board[a.lane]) || a.hp - b.hp || a.lane - b.lane)[0]
  return c.sort((a, b) => a.hp - b.hp || a.lane - b.lane)[0]
}
const healPick = (cands) => cands.filter((u) => u.hp < u.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.lane - b.lane)[0] || null

/** run one op. ctx: { s, lane, self, tgt (chosen unit), dest, choice } */
function runOp(st, e, ctx) {
  const { s } = ctx, P = st.p[s], E = st.p[opp(s)]
  const targets = () => {
    switch (e.target) {
      case 'self': return ctx.self && !ctx.dead ? [ctx.self] : []
      case 'ownLane': return ctx.lane != null && P.board[ctx.lane] ? [P.board[ctx.lane]] : []
      case 'enemyLane': return ctx.lane != null && E.board[ctx.lane] ? [E.board[ctx.lane]] : []
      case 'nearAlly': { if (e.op === 'heal') { const c = [ctx.lane - 1, ctx.lane + 1].filter((l) => l >= 0 && l < 3).map((l) => P.board[l]).filter(Boolean); const h = healPick(c); return h ? [h] : [] } const u = nearPick(st, s, ctx.lane, true); return u ? [u] : [] }
      case 'nearEnemy': { const u = nearPick(st, s, ctx.lane, false); return u ? [u] : [] }
      case 'ally': { if (ctx.tgt && ctx.tgt.side === s) return [ctx.tgt]; if (e.op === 'heal') { const h = healPick(units(st, s)); return h ? [h] : [] } const u = autoAlly(st, s); return u ? [u] : [] }
      case 'enemy': return ctx.tgt && ctx.tgt.side !== s ? [ctx.tgt] : []
      case 'allEnemies': return units(st, opp(s))
      default: return []
    }
  }
  switch (e.op) {
    case 'hit': {
      const ts = targets(); const banish = new Set()
      for (const u of ts) { let n = e.injured != null && injured(st, u) ? e.injured : e.n; if (e.undead && tribeOf(u) === TRIBE.UNDEAD) n += e.undead; hit(st, u, n, { actor: s }); if (e.banish && u.hp <= 0) banish.add(u.uid) }
      sweep(st, s, banish); return
    }
    case 'shield': for (const u of targets()) u.shield = Math.max(u.shield, e.n); return
    case 'buff': if (!e.stat) for (const u of targets()) u.buff += e.n; return
    case 'heal': for (const u of targets()) heal(st, u, e.n); return
    case 'maxHp': for (const u of targets()) { u.maxHp += e.n; u.hp += e.n } return
    case 'draw': draw(st, s, e.n); return
    case 'discount': P.discount += e.n; return
    case 'freeze': for (const u of targets()) u.frozen = Math.max(u.frozen, st.round + e.n); return
    case 'ready': for (const u of targets()) u.ready = true; return
    case 'move': { const u = ctx.tgt?.side === s ? ctx.tgt : e.target === 'self' ? ctx.self : null; if (u && ctx.dest != null) moveUnit(st, u, ctx.dest, { keepReady: true }); return }
    case 'recall': { const id = ctx.choice ?? recallPick(st, s, e.n, e.tribe); if (id != null) { const i = P.grave.indexOf(id); if (i >= 0) { P.grave.splice(i, 1); P.hand.length < 8 ? P.hand.push(id) : P.grave.push(id) } } return }
    case 'questStep': questStep(st, s, e.n); return
    default: return
  }
}
function autoAlly(st, s) { const E = st.p[opp(s)]; return units(st, s).sort((a, b) => (!!E.board[b.lane] - !!E.board[a.lane]) || a.hp - b.hp || a.lane - b.lane)[0] || null }
export function recallOptions(st, s, n, tribe) { return [...new Set(st.p[s].grave.filter((id) => CARD[id].type === T.UNIT && CARD[id].mana <= n && (!tribe || CARD[id].tribe === tribe)))] }
function recallPick(st, s, n, tribe) { const o = recallOptions(st, s, n, tribe); return o.sort((a, b) => CARD[b].mana - CARD[a].mana || (CARD[b].atk + CARD[b].hp) - (CARD[a].atk + CARD[a].hp))[0] ?? null }

/* ---------------- quests ---------------- */
function questEvent(st, s, trigger, n) {
  const P = st.p[s]; if (!P.quest) return
  const q = effectsOf(CARD[P.quest.id]).find((e) => e.ev === 'quest'); if (!q || q.trigger !== trigger) return
  questStep(st, s, n)
}
function questStep(st, s, n) {
  const P = st.p[s]; if (!P.quest || n <= 0) return
  const q = effectsOf(CARD[P.quest.id]).find((e) => e.ev === 'quest'); if (!q) return
  P.quest.prog += n
  if (P.quest.prog >= q.n) {
    const id = P.quest.id; P.quest = null; P.grave.push(id) // quest to the discard pile before the reward
    log(st, `${st.names[s]} ทำภารกิจ${CARD[id].name}สำเร็จ`)
    const r = q.reward || {}
    runOp(st, { ...r, cond: [], target: r.target || null, stat: false }, { s, lane: null })
  }
}

/* ---------------- movement ---------------- */
function moveUnit(st, u, dest, { keepReady }) {
  const P = st.p[u.side]
  if (dest < 0 || dest > 2 || P.board[dest] || Math.abs(dest - u.lane) !== 1 || isFrozen(st, u)) return false
  P.board[u.lane] = null; u.lane = dest; P.board[dest] = u
  if (!keepReady) u.ready = false
  const firstMove = !u.flags.moved; u.flags.moved = true
  questEvent(st, u.side, 'moveQuest', 1)
  for (const { e, src } of unitFx(u)) {
    if (e.ev !== 'move') continue
    if (e.first && !firstMove) continue
    if (!condOk(st, e.cond, { s: u.side, lane: u.lane, self: u })) continue
    if (e.special === 'moveReady') { u.ready = true; continue }
    runOp(st, e, { s: u.side, lane: u.lane, self: u })
  }
  return true
}
const movesFor = (st, u) => [u.lane - 1, u.lane + 1].filter((l) => l >= 0 && l < 3 && !st.p[u.side].board[l])

/* ---------------- combat ---------------- */
function attack(st, a) {
  const d = enemyOpp(st, a); if (!d || !a.ready) return null
  const web = unitFx(a).some(({ e }) => e.special === 'web')
  const pa = power(st, a), pd = Math.max(0, power(st, d) - (web ? 1 : 0))
  a.ready = false
  const dHp = d.hp
  log(st, `${CARD[a.id].name} โจมตี ${CARD[d.id].name} (${pa} vs สวน ${pd})`)
  hit(st, d, pa, { clash: true, actor: a.side })
  hit(st, a, pd, { clash: true, actor: a.side })
  const dLost = dHp - Math.max(d.hp, 0) > 0
  const aliveA = a.hp > 0, aliveD = d.hp > 0
  sweep(st, a.side)
  const grants = []
  if (aliveD) for (const { e } of unitFx(d)) if (e.ev === 'counter' && (!e.first || !d.flags[`c${e.op}`]) && condOk(st, e.cond, { s: d.side, lane: d.lane, self: d })) { if (e.first) d.flags[`c${e.op}`] = 1; runOp(st, e, { s: d.side, lane: d.lane, self: d }) }
  if (aliveA && a.hp > 0) {
    for (const { e } of unitFx(a)) {
      if (e.ev === 'attack') {
        if (e.special === 'ninja') { if (dLost) grants.push({ type: 'spell1' }); continue }
        if (e.first && a.flags[`a${e.op}`]) continue
        const tgt = st.p[opp(a.side)].board[a.lane]
        if (!condOk(st, e.cond, { s: a.side, lane: a.lane, self: a, tgt })) continue
        if (e.first) a.flags[`a${e.op}`] = 1
        runOp(st, e, { s: a.side, lane: a.lane, self: a })
      }
      if (e.ev === 'kill' && !aliveD && condOk(st, e.cond, { s: a.side, lane: a.lane, self: a })) runOp(st, e, { s: a.side, lane: a.lane, self: a })
    }
  }
  return grants
}

/* ---------------- playing cards ---------------- */
const costOf = (st, s, id) => { const c = CARD[id]; const P = st.p[s]; return P.discount > 0 ? Math.max(1, c.mana - P.discount) : c.mana }
function pay(st, s, id, { cmdr = false } = {}) { const P = st.p[s]; if (cmdr) { P.mana -= CARD[id].mana; return } P.mana -= costOf(st, s, id); P.discount = 0 }
const fromHand = (st, s, i) => st.p[s].hand.splice(i, 1)[0]

/** effects for one played card (entry for units, attach, field entry, active spells / resources / commanders) */
function resolveCard(st, s, id, a) {
  const c = CARD[id], P = st.p[s], grants = []
  if (c.type === T.UNIT) {
    const u = newUnit(id, s, a.lane, st); P.board[a.lane] = u
    log(st, `${st.names[s]} ลง ${c.name} (เลน ${a.lane + 1})`)
    if (!a.revive) questEvent(st, s, 'deployQuest', 1)
    if (!a.revive) for (const e of effectsOf(c)) if (e.ev === 'entry' && condOk(st, e.cond, { s, lane: a.lane, self: u, tgt: a.tgt ? findUnit(st, a.tgt) : null })) runOp(st, e, { s, lane: a.lane, self: u, tgt: a.tgt ? findUnit(st, a.tgt) : null })
    sweep(st, s)
    return grants
  }
  if (c.type === T.EQUIP || c.type === T.PET) {
    const u = findUnit(st, a.tgt); if (!u) { P.grave.push(id); return grants }
    u.att = id; log(st, `${st.names[s]} ติด ${c.name} ให้ ${CARD[u.id].name}`)
    questEvent(st, s, 'itemQuest', 1)
    for (const e0 of effectsOf(c)) {
      const e = e0.ev === 'entry' ? { ...e0, ev: 'attach' } : e0
      if (e.ev !== 'attach') continue
      if (e.special === 'bunny') { if (a.dest != null && moveUnit(st, u, a.dest, { keepReady: true })) { } if (u.ready && enemyOpp(st, u)) grants.push({ type: 'attack', uid: u.uid }); continue }
      if (condOk(st, e.cond, { s, lane: u.lane, self: u })) runOp(st, e, { s, lane: u.lane, self: u })
    }
    sweep(st, s); return grants
  }
  if (c.type === T.FIELD) {
    if (P.field) P.grave.push(P.field.id)
    P.field = { id, lane: a.lane }; log(st, `${st.names[s]} ลงสนาม ${c.name} (เลน ${a.lane + 1})`)
    questEvent(st, s, 'fieldQuest', 1)
    for (const e of effectsOf(c)) {
      if (e.ev !== 'entry' || !condOk(st, e.cond, { s, lane: a.lane })) continue
      if (e.special === 'tavern') { if (!P.board[1]) { const pick = a.choice ?? P.grave.filter((x) => CARD[x].type === T.UNIT && CARD[x].mana <= 1)[0]; if (pick != null && P.grave.includes(pick)) { P.grave.splice(P.grave.indexOf(pick), 1); resolveCard(st, s, pick, { lane: 1, revive: true }) } } continue }
      if (e.special === 'forestMove') { const u = a.tgt ? findUnit(st, a.tgt) : null; if (u && u.side === s && !P.board[a.lane]) moveUnit(st, u, a.lane, { keepReady: true }); continue }
      runOp(st, e, { s, lane: a.lane, tgt: a.tgt ? findUnit(st, a.tgt) : null })
    }
    sweep(st, s); return grants
  }
  if (c.type === T.QUEST) { if (P.quest) P.grave.push(P.quest.id); P.quest = { id, prog: 0 }; log(st, `${st.names[s]} ตั้งภารกิจ ${c.name}`); return grants }
  // spells, resources, commanders: 'active'
  if (c.type === T.SPELL) { P.spells.push(c.mana); questEvent(st, s, 'spellQuest', 1) }
  if (c.type === T.RES) {
    questEvent(st, s, 'resourceQuest', 1)
    if (!P.resUsed) { P.resUsed = true; for (const u of units(st, s)) if (hasSpecial(u, 'merchant')) { u.buff += 1; u.shield = Math.max(u.shield, 1) } }
  }
  log(st, `${st.names[s]} ใช้ ${c.name}`)
  const tgt = a.tgt ? findUnit(st, a.tgt) : null
  for (const e of effectsOf(c)) {
    if (e.ev !== 'active') continue
    if (!condOk(st, e.cond, { s, lane: tgt?.lane ?? null, tgt })) continue
    if (e.special) { grants.push(...special(st, s, e, a, tgt)); continue }
    runOp(st, e, { s, lane: tgt?.lane ?? null, tgt, dest: a.dest, choice: a.choice })
  }
  sweep(st, s)
  return grants
}
function special(st, s, e, a, tgt) {
  const P = st.p[s]
  switch (e.special) {
    case 'rally': if (tgt && tgt.side === s && tgt.ready && enemyOpp(st, tgt)) { tgt.buff += e.n; return [{ type: 'attack', uid: tgt.uid }] } return []
    case 'trail': if (tgt && tgt.side === s && tgt.ready && a.dest != null && moveUnit(st, tgt, a.dest, { keepReady: true }) && tgt.ready && enemyOpp(st, tgt)) return [{ type: 'attack', uid: tgt.uid }]; return []
    case 'ranger': if (tgt && tgt.side === s && CARD[tgt.id].mana <= 2 && a.dest != null && moveUnit(st, tgt, a.dest, { keepReady: true })) { if (tribeOf(tgt) === TRIBE.BEAST) tgt.buff += e.n; if (tgt.ready && enemyOpp(st, tgt)) return [{ type: 'attack', uid: tgt.uid }] } return []
    case 'nomad': if (tgt && tgt.side === s && a.dest != null && moveUnit(st, tgt, a.dest, { keepReady: true }) && P.field && P.field.lane === tgt.lane) { tgt.shield = Math.max(tgt.shield, e.p.shield); tgt.buff += e.p.power } return []
    case 'cover': if (tgt && tgt.side === s) { tgt.shield = Math.max(tgt.shield, 2); tgt.buff += e.n } return []
    case 'scholar': { const n = P.spells.filter((m) => m >= e.p.minMana).length; draw(st, s, n >= e.p.bonus ? 2 : 1); return [] }
    default: return []
  }
}
const coverOk = (st, e, u) => (e.who === 'equip' ? attCard(u)?.type === T.EQUIP : e.who === 'pet' ? hasPet(u) : isGlow(u))

/* ---------------- legal actions ---------------- */
/** what a player may do now. Each action: { type, i (hand index), id, lane, tgt (uid), dest, choice, cmdr } */
export function legalActions(st, s = st.turn) {
  if (st.over || s !== st.turn) return []
  const P = st.p[s], E = st.p[opp(s)], out = []
  // inside a chain only the granted follow-ups (or ending the chain)
  if (st.chain && st.chain.owner === s && st.chain.grants.length) {
    for (const g of st.chain.grants) {
      if (g.type === 'attack') { const u = findUnit(st, g.uid); if (u && u.ready && enemyOpp(st, u)) out.push({ type: 'attack', uid: u.uid, follow: true }) }
      if (g.type === 'spell1') P.hand.forEach((id, i) => { const c = CARD[id]; if (c.type === T.SPELL && c.mana === 1 && costOf(st, s, id) <= P.mana) for (const a of cardTargets(st, s, id, i)) out.push({ ...a, follow: true }) })
    }
    out.push({ type: 'endChain' })
    return out
  }
  const seen = new Set()
  P.hand.forEach((id, i) => {
    const c = CARD[id]; if (c.type === T.REACT || seen.has(id)) return
    seen.add(id)
    if (costOf(st, s, id) > P.mana) return
    out.push(...cardTargets(st, s, id, i))
  })
  // commander
  if (!P.cmdr.used && CARD[P.cmdr.id].mana <= P.mana) out.push(...cardTargets(st, s, P.cmdr.id, -1).map((a) => ({ ...a, cmdr: true })))
  for (const u of units(st, s)) {
    if (u.ready && enemyOpp(st, u)) out.push({ type: 'attack', uid: u.uid })
    if (u.ready && !isFrozen(st, u)) { const cost = freeMove(u) ? 0 : 1; if (cost <= P.mana) for (const d of movesFor(st, u)) out.push({ type: 'move', uid: u.uid, dest: d }) }
  }
  out.push({ type: 'pass' })
  return out
}
/** every way to play one card (lane / target / destination choices) */
function cardTargets(st, s, id, i) {
  const c = CARD[id], P = st.p[s], base = { type: 'play', i, id }, out = []
  const fx = effectsOf(c)
  if (c.type === T.UNIT) {
    const need = fx.find((e) => e.ev === 'entry' && (e.target === 'ally' || e.target === 'enemy') && e.op !== 'heal')
    for (let l = 0; l < 3; l++) if (!P.board[l]) {
      if (need?.target === 'enemy') { const es = units(st, opp(s)); if (es.length) es.forEach((u) => out.push({ ...base, lane: l, tgt: u.uid })); else out.push({ ...base, lane: l }) }
      else out.push({ ...base, lane: l })
    }
    return out
  }
  if (c.type === T.EQUIP || c.type === T.PET) {
    for (const u of units(st, s)) if (!u.att) {
      if (fx.some((e) => e.special === 'bunny')) { out.push({ ...base, tgt: u.uid }); for (const d of movesFor(st, u)) if (!isFrozen(st, u)) out.push({ ...base, tgt: u.uid, dest: d }) }
      else out.push({ ...base, tgt: u.uid })
    }
    return out
  }
  if (c.type === T.FIELD) {
    const fm = fx.some((e) => e.special === 'forestMove')
    const tav = fx.some((e) => e.special === 'tavern')
    for (let l = 0; l < 3; l++) {
      if (fm) { const nb = [l - 1, l + 1].filter((x) => x >= 0 && x < 3).map((x) => P.board[x]).filter((u) => u && !isFrozen(st, u)); if (!P.board[l] && nb.length) nb.forEach((u) => out.push({ ...base, lane: l, tgt: u.uid })); else out.push({ ...base, lane: l }) }
      else if (tav && l === 1) { const opts = [...new Set(P.grave.filter((x) => CARD[x].type === T.UNIT && CARD[x].mana <= 1))]; if (opts.length && !P.board[1]) opts.forEach((x) => out.push({ ...base, lane: l, choice: x })); else out.push({ ...base, lane: l }) }
      else out.push({ ...base, lane: l })
    }
    return out
  }
  if (c.type === T.QUEST) return [base]
  // active cards: spell / resource / commander
  const acts = fx.filter((e) => e.ev === 'active')
  if (!acts.every((e) => condOk(st, e.cond, { s, lane: null }) || e.cond.some(([k]) => ['injuredEnemy', 'enemyHp', 'center', 'outer', 'contested', 'ownPresent', 'attached'].includes(k)))) return []
  const e0 = acts[0]; if (!e0) return [base]
  const sp = e0.special
  if (sp === 'scholar') { const n = P.spells.filter((m) => m >= e0.p.minMana).length; return n >= e0.p.minPlays ? [base] : [] }
  if (sp === 'rally') return units(st, s).filter((u) => u.ready && enemyOpp(st, u)).map((u) => ({ ...base, tgt: u.uid }))
  if (sp === 'trail' || sp === 'ranger' || sp === 'nomad') return units(st, s).filter((u) => (sp !== 'trail' || u.ready) && !isFrozen(st, u) && (sp !== 'ranger' || CARD[u.id].mana <= 2)).flatMap((u) => movesFor(st, u).map((d) => ({ ...base, tgt: u.uid, dest: d })))
  if (sp === 'cover') return units(st, s).filter((u) => coverOk(st, e0, u)).map((u) => ({ ...base, tgt: u.uid }))
  if (e0.op === 'move') return units(st, s).filter((u) => !isFrozen(st, u)).flatMap((u) => movesFor(st, u).map((d) => ({ ...base, tgt: u.uid, dest: d })))
  if (e0.op === 'recall') { const o = recallOptions(st, s, e0.n, e0.tribe); return o.map((x) => ({ ...base, choice: x })) }
  if (e0.target === 'enemy') return units(st, opp(s)).filter((u) => condOk(st, e0.cond, { s, lane: u.lane, tgt: u })).map((u) => ({ ...base, tgt: u.uid }))
  if (e0.target === 'ally') { const us = units(st, s).filter((u) => (e0.op !== 'ready' || !u.ready)); return us.length ? us.map((u) => ({ ...base, tgt: u.uid })) : [] }
  if (e0.op === 'questStep' && !P.quest) return []
  return [base]
}

/* ---------------- acting ---------------- */
/** apply one action for the player whose turn it is; returns false if illegal */
export function act(st, a) {
  if (st.over) return false
  const s = st.turn, P = st.p[s]
  if (a.type === 'pass') { st.passes++; log(st, `${st.names[s]} ผ่าน`); if (st.passes >= 2) return endRound(st), true; st.turn = opp(s); return true }
  if (a.type === 'endChain') { st.chain = null; st.turn = opp(s); return true }
  st.passes = 0
  const inChain = st.chain && st.chain.owner === s && a.follow
  if (!inChain) st.chain = { owner: s, count: 0, grants: [], reacted: false }
  st.chain.count++
  st.stats.actions[s]++
  let grants = []
  if (a.type === 'attack') { const u = findUnit(st, a.uid); if (!u) return false; grants = attack(st, u) || [] }
  else if (a.type === 'move') { const u = findUnit(st, a.uid); if (!u) return false; const cost = freeMove(u) ? 0 : 1; if (P.mana < cost) return false; P.mana -= cost; moveUnit(st, u, a.dest, { keepReady: false }); log(st, `${st.names[s]} ย้าย ${CARD[u.id].name} ไปเลน ${a.dest + 1}`) }
  else if (a.type === 'play') {
    const id = a.cmdr ? P.cmdr.id : P.hand[a.i]; if (!id || (!a.cmdr && id !== a.id)) return false
    const cost = a.cmdr ? CARD[id].mana : costOf(st, s, id); if (cost > P.mana) return false
    if (a.cmdr) { P.cmdr.used = true; pay(st, s, id, { cmdr: true }) } else { fromHand(st, s, a.i); pay(st, s, id) }
    if (!a.cmdr && [T.SPELL, T.RES].includes(CARD[id].type)) P.grave.push(id) // spells go to the discard pile as they start to resolve
    grants = resolveCard(st, s, id, a)
  }
  if (st.chain.count >= 3) st.stats.triples[s]++
  // follow-ups
  st.chain.grants = st.chain.count < 3 ? grants : []
  if (!st.chain.grants.length || !legalActions(st, s).some((x) => x.follow)) { st.chain = null; st.turn = opp(s) }
  checkBoard(st)
  return true
}
function checkBoard(st) { for (const s of [0, 1]) for (const u of st.p[s].board) if (u && u.hp > u.maxHp) u.hp = u.maxHp }

/* ---------------- end of round ---------------- */
function endRound(st) {
  const order = [st.starter, opp(st.starter)]
  for (const s of order) {
    const P = st.p[s]
    for (let l = 0; l < 3; l++) { const u = P.board[l]; if (!u) continue; for (const { e } of unitFx(u)) if (e.ev === 'end' && condOk(st, e.cond, { s, lane: l, self: u })) runOp(st, e, { s, lane: l, self: u }) }
    if (P.field) for (const e of effectsOf(CARD[P.field.id])) if (e.ev === 'end' && condOk(st, e.cond, { s, lane: P.field.lane })) runOp(st, e, { s, lane: P.field.lane })
  }
  sweep(st, st.starter)
  for (const s of order) if (st.p[s].board[1] && !st.p[opp(s)].board[1]) questEvent(st, s, 'centerQuest', 1)
  if (st.round >= RULES.scoreStartsRound) {
    for (const s of [0, 1]) for (let l = 0; l < 3; l++) if (st.p[s].board[l] && !st.p[opp(s)].board[l]) st.score[s]++
    log(st, `แต้ม ${st.score[0]}–${st.score[1]}`)
  }
  const [a, b] = st.score
  if ((a >= RULES.winScore || b >= RULES.winScore) && a !== b) return finish(st, a > b ? 0 : 1)
  if (st.round >= RULES.maxRounds) return finish(st, a > b ? 0 : b > a ? 1 : null)
  startRound(st)
}
function finish(st, w) { st.over = true; st.winner = w; log(st, w == null ? 'เสมอ' : `${st.names[w]} ชนะ`) }

/** projected points if the round ended now */
export const lanesHeld = (st, s) => [0, 1, 2].filter((l) => st.p[s].board[l] && !st.p[opp(s)].board[l]).length
export const clone = (st) => { const c = structuredClone({ ...st, reactPolicy: null }); c.reactPolicy = st.reactPolicy; return c }
export { units, power as unitPower, isFrozen, findUnit }
