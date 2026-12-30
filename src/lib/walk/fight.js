/**
 * The fight of the walking hunt: turn by turn, on the spot. Pure rules, no drawing (tests and the simulation play the same).
 * Everything comes from what exists: party power and win points (power.js), the six stats of each member (combatStats.js),
 * MON_STATS (weak sides, shields, speed), the skill tree (ranks make a move stronger), the party stance with MON_COUNTER.
 *
 * A turn line by speed. Every monster shows its next move. Mana is shared (10, starts at 4, a plain attack gives 1).
 * Shields: every hit takes one, two on the weak side. No shield left = open: +40% damage, pushed back, and whoever broke it
 * hands the opening to ONE friend, who acts at once with a gift of his own ("ส่งไม้ต่อ"). No chain of relays.
 * act() / foeTurn() / pass() / item() change the state and give back a list of events for the show.
 */
import { monStats, memberStats, STAT_BASE, MON_COUNTER, STANCE_BY_ID } from '../combatStats'
import { winParts } from '../power'
import { MON_BY_ID } from '../farmData'
import { movesOf, BY_ARCH } from './mons'
import { MON_ARCH } from '../combatStats'

export const MANA = { max: 10, start: 4 }, SCALE = 10, OPEN = 1.4
export const TEAM = ['knight', 'healer', 'mage', 'ranger']
/** size of a monster in a pack of 1, 2 or 3: [life, blow] in shares of its power */
export const PACK = { 1: [1.25, 0.5], 2: [0.86, 0.3], 3: [0.68, 0.145] }, BIG = { elite: [2.4, 0.315], boss: [2.9, 0.235] }

/* ---------- moves of the four ----------
 * mp mana · m damage · t steel/magic · sh extra shields · all · on 'foe' | 'ally' | 'self' | 'team' · tree = the skill of the tree that makes it stronger · set = the state it leaves */
export const SKILLS = {
  slash: { who: 'knight', base: 1, th: 'ฟัน', mp: 0, m: 1, t: 'p', on: 'foe', txt: 'ได้มานา 1' },
  guard: { who: 'knight', th: 'ยืนขวาง', mp: 1, on: 'ally', txt: 'รับแทนเพื่อน 1 คน เจ็บครึ่งเดียว' },
  bash: { who: 'knight', th: 'ทุบโล่', mp: 2, m: 0.8, t: 'p', sh: 2, on: 'foe', txt: 'โล่หายเพิ่ม 2' },
  storm: { who: 'knight', th: 'ฟันพายุ', mp: 3, m: 0.9, t: 'p', all: 1, on: 'foe', tree: 'storm', up: 0.05, txt: 'โดนทุกตัว' },
  ripo: { who: 'knight', th: 'ตั้งท่าสวน', mp: 2, on: 'self', txt: 'ใครตีฮีโร่โดนสวนแรง 180%' },
  ray: { who: 'healer', base: 1, th: 'ลำแสง', mp: 0, m: 1, t: 'm', on: 'foe', txt: 'ได้มานา 1' },
  mend: { who: 'healer', th: 'รักษา', mp: 2, on: 'ally', heal: 0.35, txt: 'ฟื้น HP 35% ให้ 1 คน' },
  haste: { who: 'healer', th: 'เร่งจังหวะ', mp: 2, on: 'ally', txt: 'ให้เพื่อนได้เล่นถัดไปทันที' },
  bless: { who: 'healer', th: 'พรคุ้มครอง', mp: 3, on: 'team', tree: 'bless', up: 0.02, heal: 0.08, txt: 'ทุกคนเจ็บน้อยลง 35% ฟื้น 8%' },
  revive: { who: 'healer', th: 'แสงฟื้นฟู', mp: 4, on: 'team', tree: 'revive', up: 0.03, heal: 0.22, txt: 'ปลุกคนล้มขึ้นมา ถ้าไม่มี ฟื้นทุกคน 22%' },
  spark: { who: 'mage', base: 1, th: 'ลูกแก้วเวท', mp: 0, m: 1, t: 'm', on: 'foe', txt: 'ได้มานา 1' },
  ember: { who: 'mage', th: 'ลูกไฟ', mp: 1, m: 1.15, t: 'm', on: 'foe', set: 'burn', txt: 'ติดไฟ' },
  frost: { who: 'mage', th: 'ศรน้ำแข็ง', mp: 2, m: 1, t: 'm', on: 'foe', set: 'chill', late: 0.35, txt: 'หนาวสั่น มอนช้าลง' },
  bolt: { who: 'mage', th: 'สายฟ้า', mp: 2, m: 1.65, t: 'm', pure: 1, on: 'foe', txt: 'ทะลุการต้านเวท' },
  meteor: { who: 'mage', th: 'อุกกาบาต', mp: 5, m: 3, t: 'm', on: 'foe', fall: 0.5, tree: 'meteor', up: 0.12, txt: 'ตกลงมาทีหลัง แรงที่สุด' },
  shot: { who: 'ranger', base: 1, th: 'ยิงธนู', mp: 0, m: 1, t: 'p', on: 'foe', txt: 'ได้มานา 1' },
  mark: { who: 'ranger', th: 'หมายหัว', mp: 1, m: 0.9, t: 'p', on: 'foe', set: 'mark', tree: 'eye', up: 0.04, txt: 'ให้เพื่อนตีซ้ำแรงขึ้น' },
  snare: { who: 'ranger', th: 'ศรบ่วง', mp: 2, m: 0.9, t: 'p', on: 'foe', set: 'snare', late: 0.5, txt: 'มอนได้เล่นช้าลงครึ่งเทิร์น' },
  pierce: { who: 'ranger', th: 'ศรทะลวง', mp: 2, m: 1.65, t: 'p', pure: 1, on: 'foe', txt: 'ทะลุเกราะ' },
  rain: { who: 'ranger', th: 'ฝนศร', mp: 3, m: 0.75, t: 'p', all: 1, on: 'foe', tree: 'hawk', up: 0.05, txt: 'โดนทุกตัว' },
}
export const BASE = { knight: 'slash', healer: 'ray', mage: 'spark', ranger: 'shot' }
export const LEARN = Object.fromEntries(TEAM.map((w) => [w, Object.keys(SKILLS).filter((k) => SKILLS[k].who === w && !SKILLS[k].base)]))
export const CARRY = 3
/** the three moves a member takes along (what he chose, else the first three) */
export const carried = (loadout, w) => { const l = (loadout?.[w] || []).filter((k) => LEARN[w].includes(k)); return [...l, ...LEARN[w].filter((k) => !l.includes(k))].slice(0, CARRY) }

export const STATES = { mark: { th: 'หมายหัว' }, burn: { th: 'ติดไฟ' }, chill: { th: 'หนาวสั่น' }, snare: { th: 'ติดบ่วง' } }
/** team moves: a state left by one, finished by another. Used up by it */
export const COMBOS = {
  'mark+knight': { th: 'คำสั่งล่า', x: 1.25, sh: 2, txt: 'แรงขึ้น 25% โล่หายเพิ่ม 2' },
  'mark+mage': { th: 'พิพากษา', x: 1.5, txt: 'แรงขึ้น 50%' },
  'burn+ranger': { th: 'พายุเพลิง', x: 1.1, splash: 0.6, txt: 'ไฟลามใส่ตัวอื่น 60%' },
  'burn+knight': { th: 'ดาบหลอมไฟ', x: 1.3, ward: 0.2, txt: 'แรงขึ้น 30% ฮีโร่ได้เกราะ 20% ของ HP' },
  'chill+knight': { th: 'ทุบน้ำแข็ง', x: 1.6, txt: 'แรงขึ้น 60%' },
  'chill+healer': { th: 'เมตตากลางหนาว', x: 1, mend: 0.22, txt: 'ฟื้นคนที่เจ็บสุด 22%' },
  'snare+mage': { th: 'กรงสายฟ้า', x: 1.2, late: 0.35, txt: 'แรงขึ้น 20% มอนช้าลงอีก' },
  'snare+healer': { th: 'สายลมย้อน', x: 1, mana: 2, txt: 'ได้มานา 2' },
}
export const RELAY = { knight: 'หยุดท่าที่มอนกำลังจะใช้', healer: 'ฟื้นทุกคน 12% ได้มานา 1', mage: 'ตีแรงขึ้น 60%', ranger: 'ลดโล่ตัวอื่นตัวละ 2 เหลือ 1 เป็นอย่างน้อย' }

/* ---------- small tools ---------- */
const rnd = (S) => { S.seed = (Math.imul(S.seed, 1664525) + 1013904223) >>> 0; return S.seed / 4294967296 }
export const clone = (S) => structuredClone(S)
export const unit = (S, id) => S.units.find((u) => u.id === id)
export const alive = (S, side) => S.units.filter((u) => u.side === side && u.hp > 0 && !u.gone)
const lowest = (l) => l.reduce((a, b) => (b.hp / b.max < a.hp / a.max ? b : a))
const step = (u) => 1 / u.spd // length of a turn on the line
const cl = (a, b, x) => Math.max(a, Math.min(b, x))

/** one of the four, from the same numbers as the idle hunt. hp = the share he has left */
export function member(id, { power, lv, pts, hp = 1, rank = {} }) {
  const s = memberStats(id, lv, pts), mid = STAT_BASE + lv, r = (k) => s[k] / mid // 1 = what an average stat has at this level
  const main = id === 'mage' || id === 'healer' ? r('int') : Math.max(r('str'), r('dex')), max = Math.round(power * SCALE * (0.5 + 0.25 * r('vit')))
  return { id, side: 'us', max, hp: hp > 0 ? Math.max(1, Math.round(max * Math.min(1, hp))) : 0, atk: power * SCALE * 0.1 * (0.6 + 0.2 * main), heal: 0.7 + 0.15 * r('wis'), dp: 1 / (0.8 + 0.1 * r('vit')), dm: 1 / (0.8 + 0.1 * r('wis')), spd: cl(0.8, 1.45, 0.8 + 0.2 * r('dex')), crit: cl(0.03, 0.3, 0.03 + 0.03 * r('luk')), rank }
}
export function foe(mon, i, n, mp) {
  const m = MON_BY_ID[mon] || mon, st = monStats(m.id), [h, a] = m.kind === 'normal' ? PACK[Math.min(3, n)] : BIG[m.kind], max = Math.round(mp * SCALE * h), sh = Math.ceil(st.ten / 2) + (m.kind === 'elite' ? 2 : m.kind === 'boss' ? 4 : 0)
  return { id: `f${i}`, side: 'foe', mon: m.id, kind: m.kind, name: m.name, max, hp: max, atk: mp * SCALE * a, dp: 1.24 - 0.08 * st.def, dm: 1.24 - 0.08 * st.res, spd: [0.8, 0.88, 0.96, 1.06, 1.18][st.spd - 1], sh, shMax: sh, wp: st.def <= 2, wm: st.res <= 2, acts: 0, dl: 0, st: null, open: false, rg: st.atk, mg: st.mag }
}
/** power against this pack: win points count as power, as in winChance */
export function strength(power, mon, fx) { const w = winParts(power, mon, fx); return { us: w.power + (2 * Math.max(-20, w.pts) / 100) * w.mp, them: w.mp } }

/**
 * begin({ power, fx, party: [{ id, lv, pts, hp }], foes: [monster ids], stance, first: 'us' | 'foe' | null, ranks, loadout, seed, shadow, notes })
 * One strength for the whole fight: that of the first (strongest) monster.
 */
export function begin({ power, fx = {}, party, foes, stance = 'balanced', first = null, ranks = {}, loadout = {}, seed = 1, shadow = null, notes = false }) {
  const big = foes.map((id) => MON_BY_ID[id]).sort((a, b) => ['normal', 'elite', 'boss'].indexOf(b.kind) - ['normal', 'elite', 'boss'].indexOf(a.kind))[0]
  const eq = strength(power, big, { ...fx, stance: 'balanced' }), S = { seed: (seed >>> 0) || 1, t: 0, mana: MANA.start, stance, swaps: 1, units: [], falls: [], items: 0, turns: 0, shadow, notes, relay: null, extra: null, turn: null, end: null, same: null, sameN: 0, loadout, us: eq.us, them: eq.them, ups: 0 }
  if (stance === 'conserve') S.mana += 2; if (stance === 'burst') S.mana -= 1
  for (const p of party) S.units.push(member(p.id, { ...p, power: eq.us, rank: ranks }))
  foes.forEach((id, i) => S.units.push(foe(id, i, foes.length, strength(power, MON_BY_ID[id], { ...fx, stance: 'balanced' }).them)))
  for (const u of S.units) u.at = step(u) * (0.55 + 0.25 * rnd(S)) + (first === 'us' && u.side === 'foe' ? 0.9 : 0) + (first === 'foe' && u.side === 'us' ? 0.6 : 0)
  if (big.id === 'bandit' && first !== 'us' && stance !== 'guard') unit(S, 'f0').at = 0.05 // he strikes from the dark, unless they expect it
  for (const u of alive(S, 'foe')) plan(S, u)
  next(S, []); return S
}

/* ---------- the monsters think ---------- */
const reads = (S, u) => u.kind !== 'normal' && MON_COUNTER[u.mon] === S.stance
/** the moves he may choose from now; a forced one (w 99) leaves no choice */
const mayDo = (S, u, last = u.last) => { const list = (movesOf(u.mon) || BY_ARCH[MON_ARCH[u.mon] || 'B']).map((m, i) => ({ ...m, i })).filter((m) => (!m.when || m.when(S, u)) && !(m.once && u.did?.includes(m.i))), force = list.filter((m) => m.w >= 99); return (force.length ? force : list).filter((m, _, a) => a.length < 2 || m.i !== last || m.w >= 99) }
const draw = (S, pool) => { let r = rnd(S) * pool.reduce((a, m) => a + m.w, 0); for (const m of pool) { r -= m.w; if (r <= 0) return m } return pool[0] }
/** the next move of a monster, always shown; with the notebook (S.notes) the one after it is known too, unless something forces another */
export function plan(S, u) {
  const pool = mayDo(S, u), known = S.notes && pool.find((m) => m.i === u.after), mv = known || draw(S, pool); if (S.notes) { const q = mayDo(S, u, mv.i).filter((m) => !(m.once && m.i === mv.i)); u.after = (q.length ? draw(S, q) : mv).i; u.then = (movesOf(u.mon) || BY_ARCH[MON_ARCH[u.mon] || 'B'])[u.after].say }
  const us = alive(S, 'us'); if (!us.length) return
  let to = mv.weakest ? lowest(us).id : us[Math.floor(rnd(S) * us.length)].id
  if (mv.k === 'pack') { const o = S.units.find((x) => x.mon === u.mon && x.id !== u.id && x.hp > 0 && x.plan?.to); if (o && unit(S, o.plan.to)?.hp > 0) to = o.plan.to }
  const m = { ...mv }; delete m.when; u.plan = { ...m, to: mv.all || !['hit', 'pack', 'steal'].includes(mv.k) ? null : to }; if (mv.slow) u.at += step(u) * mv.slow
}

/* ---------- the line ---------- */
/** who acts when: the next n, thought forward with everybody's own speed */
export function order(S, n = 8) {
  const q = S.units.filter((u) => u.hp > 0 && !u.gone).map((u) => ({ id: u.id, at: u.at, s: step(u) })), out = []; if (S.turn) { out.push(S.turn); if (!S.extra) { const m = q.find((x) => x.id === S.turn); if (m) m.at += m.s } }
  const falls = S.falls.map((f) => ({ ...f })); while (out.length < n && q.length) { q.sort((a, b) => a.at - b.at); if (falls[0] && falls[0].at <= q[0].at) { out.push('fall'); falls.shift(); continue } out.push(q[0].id); q[0].at += q[0].s }
  return out
}
/** on to the next turn: falling stones, then whoever comes first */
function next(S, ev) {
  if (S.end) return ev
  if (over(S, ev)) return ev
  S.extra = null
  for (;;) {
    const l = S.units.filter((u) => u.hp > 0 && !u.gone).sort((a, b) => a.at - b.at || (a.side === 'us' ? -1 : 1)), f = S.falls.sort((a, b) => a.at - b.at)[0]
    if (f && f.at <= l[0].at) { S.falls.shift(); S.t = f.at; const from = unit(S, f.from), to = unit(S, f.to)?.hp > 0 && !unit(S, f.to).gone ? unit(S, f.to) : alive(S, 'foe')[0]; ev.push({ e: 'fall', to: to.id }); strike(S, from, to, { m: f.m, t: 'm', sh: 1 }, ev, { quiet: true }); for (const o of alive(S, 'foe')) if (o.id !== to.id) strike(S, from, o, { m: f.m * 0.35, t: 'm' }, ev, { quiet: true, noShield: true }); if (over(S, ev)) return ev; continue }
    const u = l[0]; S.t = u.at; S.turn = u.id; S.turns++
    if (u.side === 'us') { // a new turn of his: what he held up ends, poison bites
      u.cover = null; u.ripo = false; u.used = false; if (u.id === 'healer') for (const o of S.units) o.blessed = 0
      if (u.poison > 0) { u.poison--; const n = Math.min(u.hp - 1, Math.round(u.max * 0.045)); if (n > 0) { u.hp -= n; ev.push({ e: 'poison', to: u.id, n }) } }
    }
    ev.push({ e: 'turn', id: u.id }); return ev
  }
}
function over(S, ev) {
  if (!alive(S, 'us').length) { S.end = 'lose'; S.turn = null; ev.push({ e: 'end', win: false }); return true }
  if (!alive(S, 'foe').length) { S.end = 'win'; S.turn = null; ev.push({ e: 'end', win: true }); return true }
  return false
}

/* ---------- a blow ---------- */
const stanceOut = { burst: 1.15, guard: 0.95, conserve: 0.92, balanced: 1 }, stanceIn = { burst: 1.08, guard: 0.85, conserve: 1, balanced: 1 }
/** what a hit of ours does, before luck: for the hint on the button and for the blow */
export function reckon(S, u, o, k, x = {}) {
  let m = k.m * (stanceOut[S.stance] || 1) * (k.t === 'p' ? (k.pure ? 1 : o.dp) : k.pure ? 1 : o.dm)
  if (o.open) m *= OPEN; if (o.shut) m *= 0.5; if (o.rooted && k.t === 'p') m *= 0.55
  if (x.combo) m *= x.combo.x; if (x.gift) m *= x.gift
  if (o.kind === 'boss' && S.same === x.key && S.sameN >= 2) m *= 0.5
  return u.atk * m
}
export const comboOf = (S, u, o) => (o?.st && COMBOS[`${o.st}+${u.id}`]) || null
function strike(S, u, o, k, ev, x = {}) {
  const crit = !x.quiet && rnd(S) < u.crit, n = Math.max(1, Math.round(reckon(S, u, o, k, x) * (crit ? 1.5 : 1) * (0.95 + 0.1 * rnd(S)) * (x.good ? 1.15 : 1))), weak = k.t === 'p' ? o.wp : o.wm
  o.hp = Math.max(0, o.hp - n); ev.push({ e: 'hit', from: u.id, to: o.id, n, crit, weak, good: !!x.good, t: k.t })
  let broke = false
  if (o.hp > 0 && !o.open && !x.noShield) { const c = (weak ? 2 : 1) + (k.sh || 0) + (x.combo?.sh || 0), was = o.sh; o.sh = Math.max(0, o.sh - c); ev.push({ e: 'shield', to: o.id, n: was - o.sh, left: o.sh }); if (!o.sh) { broke = true; o.open = true; o.shut = false; if (o.rooted) { o.rooted = false; ev.push({ e: 'unroot', to: o.id }) } push(S, o, 0.4); ev.push({ e: 'break', to: o.id }) } }
  if (o.hp <= 0) { o.st = null; ev.push({ e: 'down', to: o.id }); if (o.bagged) ev.push({ e: 'back', to: o.id }) }
  return { n, broke }
}
/** pushed back on the line; again and again helps less */
function push(S, o, share) { o.at = Math.max(o.at, S.t) + (step(o) * share) / (1 + o.dl * (o.kind === 'normal' ? 0.6 : 1.2)); o.dl++ }
function heal(S, u, o, share, ev) { if (o.hp <= 0) return; const n = Math.min(o.max - o.hp, Math.round(o.max * share * (u?.heal ?? 1) * (1 + S.ups))); o.hp += n; ev.push({ e: 'heal', to: o.id, n }) }
const gain = (S, n, ev) => { const w = S.mana; S.mana = cl(0, MANA.max, S.mana + n); if (S.mana !== w) ev.push({ e: 'mana', n: S.mana - w }) }

/** may this member use the move now? null, or why not */
export function barred(S, key) {
  const k = SKILLS[key], u = unit(S, S.turn); if (!k || !u || k.who !== u.id) return 'who'
  if (!k.base && !carried(S.loadout, u.id).includes(key)) return 'away'
  if (k.mp > S.mana) return 'mana'
  return aims(S, key).length ? null : 'none'
}
/** targets a move may be aimed at */
export const aims = (S, key) => { const k = SKILLS[key]; return k.on === 'foe' ? alive(S, 'foe') : k.on === 'ally' ? alive(S, 'us').filter((u) => (key === 'guard' || key === 'haste' ? u.id !== k.who : true)) : [unit(S, k.who)] }

/** one of the four acts. good = the tap came in time */
export function act(S, key, to = null, good = false) {
  const ev = [], why = S.end || S.relay ? 'no' : barred(S, key); if (why) return null
  const k = SKILLS[key], u = unit(S, S.turn), gift = S.extra, list = aims(S, key), o = list.find((x) => x.id === to) || list[0]; if (!o) return null
  S.mana -= k.mp; if (k.mp) ev.push({ e: 'mana', n: -k.mp }); ev.push({ e: 'use', by: u.id, k: key, to: k.all ? null : o.id, gift: !!gift })
  const up = k.tree ? (u.rank[k.tree] || 0) * k.up : 0; let broke = null
  if (k.on === 'foe') {
    if (k.fall) { S.falls.push({ at: S.t + k.fall, from: u.id, to: o.id, m: (k.m + up) * (gift?.x || 1) * (o.st === 'mark' ? COMBOS['mark+mage'].x : 1) }); if (o.st === 'mark') { o.st = null; ev.push({ e: 'combo', c: 'mark+mage', to: o.id }) } }
    else for (const f of k.all ? alive(S, 'foe') : [o]) {
      const c = comboOf(S, u, f), ck = c && `${f.st}+${u.id}`; if (c) { f.st = null; ev.push({ e: 'combo', c: ck, to: f.id }) }
      const r = strike(S, u, f, { ...k, m: k.m + up }, ev, { combo: c, gift: gift?.x, good, key }); if (r.broke) broke ??= f.id
      if (c) { if (c.splash) for (const q of alive(S, 'foe')) if (q.id !== f.id) strike(S, u, q, { m: k.m * c.splash, t: 'm' }, ev, { quiet: true }); if (c.ward) { u.ward = Math.round(u.max * c.ward); ev.push({ e: 'ward', to: u.id }) } if (c.mend) heal(S, u, lowest(alive(S, 'us')), c.mend, ev); if (c.mana) gain(S, c.mana, ev); if (c.late && f.hp > 0) { push(S, f, c.late); ev.push({ e: 'late', to: f.id }) } }
      if (f.hp > 0 && k.set) { f.st = k.set; ev.push({ e: 'state', to: f.id, s: k.set }) }
      if (f.hp > 0 && k.late) { push(S, f, k.late); ev.push({ e: 'late', to: f.id }) }
    }
    if (o.kind === 'boss') { if (S.same === key) S.sameN++; else { S.same = key; S.sameN = 1 } if (S.sameN === 2) ev.push({ e: 'learn', to: o.id, k: key }) }
  } else if (key === 'guard') { u.cover = o.id; ev.push({ e: 'cover', by: u.id, to: o.id }) } else if (key === 'ripo') { u.ripo = true; ev.push({ e: 'stance', to: u.id }) }
  else if (key === 'mend') heal(S, u, o, k.heal, ev)
  else if (key === 'haste') { o.at = S.t; ev.push({ e: 'hasten', to: o.id }) }
  else if (key === 'bless') { for (const q of alive(S, 'us')) { q.blessed = 0.35 + up; heal(S, u, q, k.heal, ev) } ev.push({ e: 'bless' }) }
  else if (key === 'revive') { const d = S.units.filter((q) => q.side === 'us' && q.hp <= 0); if (d.length) { for (const q of d) { q.hp = Math.round(q.max * (0.35 + up)); q.at = S.t + step(q) * 0.6; q.poison = 0; ev.push({ e: 'rise', to: q.id }) } } else for (const q of alive(S, 'us')) heal(S, u, q, k.heal + up, ev) }
  if (k.base) gain(S, 1, ev)
  if (broke && S.shadow && !S.shadowed && alive(S, 'foe').length) { S.shadowed = true; const f = unit(S, broke); if (f.hp > 0) { ev.push({ e: 'shadow', id: S.shadow, to: f.id }); strike(S, { ...u, id: 'shadow', crit: 0 }, f, { m: 1.2, t: 'p' }, ev, { quiet: true, noShield: true }) } }
  if (!gift) u.at = S.t + step(u); else S.extra = null
  if (over(S, ev)) return ev
  // the opening goes to one friend; an extra move hands nothing on
  const pals = alive(S, 'us').filter((q) => q.id !== u.id); if (broke && !gift && pals.length && unit(S, broke).hp > 0) { S.relay = { from: u.id, foe: broke }; ev.push({ e: 'relay', to: broke }); return ev }
  return next(S, ev)
}
/** hand the opening to a friend (or keep going: id null) */
export function pass(S, id) {
  const r = S.relay, ev = []; if (!r) return null; S.relay = null; const u = id && alive(S, 'us').find((q) => q.id === id && q.id !== r.from); if (!u) return next(S, ev)
  const f = unit(S, r.foe); S.turn = u.id; S.extra = { x: u.id === 'mage' ? 1.6 : 1, foe: f.id }; ev.push({ e: 'pass', to: u.id, foe: f.id })
  if (u.id === 'knight') { f.halt = true; ev.push({ e: 'halt', to: f.id }) }
  if (u.id === 'healer') { for (const q of alive(S, 'us')) heal(S, null, q, 0.12, ev); gain(S, 1, ev) }
  if (u.id === 'ranger') for (const q of alive(S, 'foe')) if (q.id !== f.id && !q.open) { q.sh = Math.max(1, q.sh - 2); ev.push({ e: 'shield', to: q.id, n: 2, left: q.sh }) }
  return ev
}

/** whom the next move of a monster falls on, as things stand now (the one it wanted may lie on the ground) */
export const aimOf = (S, u) => { const p = u.plan, us = alive(S, 'us'); return u.halt || !p ? [] : p.all ? us.map((q) => q.id) : p.to ? [(us.find((q) => q.id === p.to) || lowest(us))?.id].filter(Boolean) : [] }
/** a monster acts. good = the four braced in time (−35%) */
export function foeTurn(S, good = false) {
  const u = unit(S, S.turn), ev = []; if (!u || u.side !== 'foe') return null
  const p = u.plan; u.acts++; u.dl = Math.max(0, u.dl - 1); u.shut = false; let gone = false
  if (u.st === 'burn') { const n = Math.max(1, Math.round(u.max * (u.kind === 'normal' ? 0.05 : 0.018))); u.hp = Math.max(0, u.hp - n); ev.push({ e: 'burn', to: u.id, n }); if (!u.hp) ev.push({ e: 'down', to: u.id }) }
  if (u.rooted && !u.open && u.hp > 0 && u.st !== 'burn') { const n = Math.round(u.max * 0.03); u.hp = Math.min(u.max, u.hp + n); ev.push({ e: 'heal', to: u.id, n }) }
  if (u.hp > 0 && u.halt) { u.halt = false; ev.push({ e: 'halted', to: u.id }) } else if (u.hp > 0) {
    ev.push({ e: 'foe', by: u.id, k: p.k, say: p.say, to: p.to, all: p.all, big: p.big }); u.last = p.i; if (p.once) u.did = [...(u.did || []), p.i]
    const soft = reads(S, u) ? 0.7 : 1 // the stance that answers him
    const blow = (to0) => {
      let to = to0, k = 1; const h = unit(S, 'knight'); if (!p.all && h?.hp > 0 && h.cover === to0.id) { to = h; k = 0.5; ev.push({ e: 'covered', by: h.id, for: to0.id }) }
      if (to.ripo) k *= 0.5
      let n = Math.max(1, Math.round(u.atk * p.m * k * soft * (p.t === 'm' ? to.dm : to.dp) * (stanceIn[S.stance] || 1) * (1 - (to.blessed || 0)) * (good ? 0.65 : 1) * (0.94 + 0.12 * rnd(S))))
      if (to.ward) { const a = Math.min(to.ward, n); to.ward -= a; n -= a; if (a) ev.push({ e: 'ward', to: to.id, n: a }) }
      to.hp = Math.max(0, to.hp - n); ev.push({ e: 'hurt', from: u.id, to: to.id, n, good, t: p.t })
      if (p.poison && to.hp > 0) { to.poison = 3; ev.push({ e: 'poisoned', to: to.id }) } if (p.late && to.hp > 0) { to.at += step(to) * p.late; ev.push({ e: 'late', to: to.id }) }
      if (p.drain && n) { const g = Math.min(u.max - u.hp, Math.round(n * 0.8)); u.hp += g; if (g) ev.push({ e: 'heal', to: u.id, n: g }) }
      if (to.hp <= 0) { to.cover = null; to.ripo = false; to.poison = 0; ev.push({ e: 'fallen', to: to.id }) } else if (to.ripo && u.hp > 0) strike(S, to, u, { m: 1.8, t: 'p' }, ev, { quiet: true, noShield: u.open })
    }
    const us = alive(S, 'us'); let aim = unit(S, aimOf(S, u)[0])
    if (p.k === 'hit' || p.k === 'pack') { if (p.all) us.forEach(blow); else for (let i = 0; i < (p.n || 1); i++) { if (aim.hp <= 0) aim = alive(S, 'us')[0]; if (aim && u.hp > 0) blow(aim) } }
    else if (p.k === 'guard') { u.shut = true; if (!u.open) u.sh = Math.min(u.shMax + 1, u.sh + 1); ev.push({ e: 'shut', to: u.id }) }
    else if (p.k === 'mana') gain(S, -p.take, ev)
    else if (p.k === 'steal') { u.bagged = true; ev.push({ e: 'steal', by: u.id }) }
    else if (p.k === 'flee') { u.gone = true; gone = true; ev.push({ e: 'flee', by: u.id }) }
    else if (p.k === 'mend') { const w = lowest(alive(S, 'foe')), n = Math.min(w.max - w.hp, Math.round(w.max * p.v)); w.hp += n; ev.push({ e: 'heal', to: w.id, n }) }
    else if (p.k === 'rush') { for (const o of alive(S, 'foe')) if (o.id !== u.id) o.at = Math.max(S.t, o.at - step(o) * 0.4); ev.push({ e: 'rush' }) }
    else if (p.k === 'root') { u.rooted = true; u.sh = u.shMax; ev.push({ e: 'root', to: u.id }) }
    else if (p.k === 'call') for (const id of p.call) { if (alive(S, 'foe').length >= 3) break; const o = { ...foe(id, S.units.length, 3, S.them * (u.kind === 'boss' ? 0.3 : 0.5)), helper: true }; o.at = S.t + step(o) * 0.8; S.units.push(o); plan(S, o); ev.push({ e: 'call', id: o.id }) }
  }
  if (u.open) { u.open = false; u.sh = u.shMax; ev.push({ e: 'up', to: u.id }) }
  if (!gone && u.hp > 0) { u.at = S.t + step(u); if (alive(S, 'us').length) plan(S, u) }
  S.extra = null; return next(S, ev)
}

/* ---------- things from the bag: two a fight, on a member's own turn, without losing it ---------- */
export const ITEM_MAX = 2
export function item(S, id, to = null) {
  const ev = [], u = unit(S, S.turn); if (S.end || S.relay || !u || u.side !== 'us' || S.items >= ITEM_MAX) return null
  const us = alive(S, 'us'), o = unit(S, to)
  if (id === 'trap') { const f = o?.side === 'foe' && o.hp > 0 ? o : null; if (!f) return null; push(S, f, 0.9); ev.push({ e: 'late', to: f.id }) }
  else if (id === 'plate') { const f = o?.side === 'us' && o.hp > 0 ? o : u; f.ward = Math.round(f.max * 0.25); ev.push({ e: 'ward', to: f.id }) }
  else if (id === 'mist') us.forEach((q) => heal(S, null, q, 0.2, ev))
  else if (id === 'bandage') { const f = o?.side === 'us' && o.hp > 0 ? o : lowest(us); if (f.hp >= f.max) return null; heal(S, null, f, 0.35, ev) }
  else if (id === 'antidote') { if (!us.some((q) => q.poison > 0)) return null; us.forEach((q) => { q.poison = 0 }); ev.push({ e: 'cure' }) }
  else if (id === 'tonic') { if (S.mana >= MANA.max) return null; gain(S, 3, ev) }
  else if (id === 'smoke') { for (const f of alive(S, 'foe')) if (f.plan?.m) f.plan = { ...f.plan, m: f.plan.m * 0.5, say: `${f.plan.say} (เบาลง)` }; ev.push({ e: 'smoke' }) }
  else if (id === 'potion') { const d = S.units.filter((q) => q.side === 'us' && q.hp <= 0)[0]; if (d) { d.hp = Math.round(d.max * 0.5); d.at = S.t + step(d) * 0.5; ev.push({ e: 'rise', to: d.id }) } else heal(S, null, lowest(us), 0.6, ev) }
  else return null
  S.items++; ev.unshift({ e: 'item', id, to }); return ev
}
/** another stance, once a fight, free */
export function setStance(S, id) { if (S.end || !S.swaps || S.stance === id || !STANCE_BY_ID[id]) return false; S.swaps--; S.stance = id; return true }
/** what is left of each member after the fight (a fallen one gets up with a tenth) */
export const left = (S) => Object.fromEntries(S.units.filter((u) => u.side === 'us').map((u) => [u.id, Math.max(0.1, +(u.hp / u.max).toFixed(3))]))
/** three times as strong and unseen: the whole pack falls to one stroke */
export const outclassed = (power, foes, fx) => foes.every((id) => { const m = MON_BY_ID[id], q = strength(power, m, fx); return m.kind === 'normal' && q.us >= q.them * 3 })
