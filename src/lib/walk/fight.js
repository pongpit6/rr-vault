/**
 * The fight of the walking hunt: turn by turn, on the spot. Pure rules, no drawing (tests and the simulation play the same).
 * Everything comes from what exists: party power and win points (power.js), the six stats of each member (combatStats.js),
 * MON_STATS (weak sides, shields, speed), the skill tree (ranks make a move stronger), the party stance with MON_COUNTER.
 *
 * A turn line by speed. Every monster shows its next move. Mana is shared (10, starts at 4, a plain attack gives 1).
 * Shields: every hit takes one, two on the weak side. No shield left = open: +40% damage, pushed back, and whoever broke it
 * hands the opening to ONE friend, who acts at once with a gift of his own ("ส่งไม้ต่อ"). No chain of relays.
 *
 * Second round (owner, 30 Dec 2026: "ทุกคนมีท่าของตัวเอง … Attack Defend Skill Item", "ปรับ … ให้มอนฉลาดขึ้น", "มอนแต่ละตัวก็ควรจะมีสกิลเฉพาะตัว"):
 * on his turn everybody has ATTACK (the free move), SKILL (his own, learned by level), DEFEND (half damage and something of his own), ITEM, or waits for the
 * next one. Each has a mechanic: the hero's courage, Luna's song, Pyre's change of elements, Finn's trap. Two monsters open at once (or a lone big one for the
 * second time) let all four strike together, once a fight. Monsters choose whom they hit by habit and chance (brains, in mons.js), and none is slowed or slows twice in a row.
 * act() / defend() / wait() / foeTurn() / pass() / item() change the state and give back a list of events for the show.
 */
import { monStats, memberStats, STAT_BASE, MON_COUNTER, STANCE_BY_ID } from '../combatStats'
import { winParts } from '../power'
import { MON_BY_ID } from '../farmData'
import { movesOf, BY_ARCH, brainOf, PASSIVE } from './mons'
import { MON_ARCH } from '../combatStats'

export const MANA = { max: 10, start: 4 }, SCALE = 10, OPEN = 1.4
export const TEAM = ['knight', 'healer', 'mage', 'ranger']
/** size of a monster in a pack of 1, 2 or 3: [life, blow] in shares of its power */
export const PACK = { 1: [1.3, 0.39], 2: [0.92, 0.23], 3: [0.72, 0.13] }, BIG = { elite: [2.6, 0.28], boss: [3.2, 0.225] }

/* ---------- moves of the four ----------
 * mp mana · m damage · t steel/magic · el element · sh extra shields · all · on 'foe' | 'ally' (pal = somebody else) | 'self' | 'team' · tree = the skill of the tree that makes it stronger · set = the state it leaves · lv = learned at that level · once = once a fight */
export const SKILLS = {
  slash: { who: 'knight', base: 1, th: 'ฟัน', mp: 0, m: 1, t: 'p', on: 'foe', txt: 'ได้มานา 1' },
  guard: { who: 'knight', th: 'ยืนขวาง', mp: 1, on: 'ally', pal: 1, txt: 'รับแทนเพื่อน 1 คน เจ็บครึ่งเดียว' },
  bash: { who: 'knight', th: 'ทุบโล่', mp: 2, m: 0.8, t: 'p', sh: 2, on: 'foe', txt: 'โล่หายเพิ่ม 2' },
  heart: { who: 'knight', lv: 3, th: 'ดาบแห่งใจ', mp: 1, m: 1, t: 'p', on: 'foe', txt: 'ใช้ความกล้าหมด แต้มละ +45%' },
  storm: { who: 'knight', th: 'ฟันพายุ', mp: 3, m: 0.9, t: 'p', all: 1, on: 'foe', tree: 'storm', up: 0.05, txt: 'โดนทุกตัว' },
  taunt: { who: 'knight', lv: 5, th: 'ท้าประลอง', mp: 1, on: 'foe', txt: 'มอนตัวนี้หันมาตีฮีโร่ 2 ครั้ง' },
  ripo: { who: 'knight', th: 'ตั้งท่าสวน', mp: 2, on: 'self', txt: 'ใครตีฮีโร่โดนสวน 180%' },
  twin: { who: 'knight', lv: 8, th: 'โล่คู่', mp: 2, on: 'ally', pal: 1, txt: 'ตัวเองกับเพื่อนได้เกราะ 20%' },
  stand: { who: 'knight', lv: 12, th: 'ยืนหยัด', mp: 3, on: 'self', once: 1, brave: 2, txt: 'ใช้กล้า 2 รอดล้มได้ 1 ครั้ง' },
  ray: { who: 'healer', base: 1, th: 'ลำแสง', mp: 0, m: 1, t: 'm', on: 'foe', txt: 'ได้มานา 1' },
  mend: { who: 'healer', th: 'รักษา', mp: 2, on: 'ally', heal: 0.35, txt: 'ฟื้น HP 35% ให้ 1 คน' },
  dawn: { who: 'healer', lv: 3, th: 'เพลงแสงเช้า', mp: 2, on: 'team', heal: 0.08, txt: 'ฟื้น 8% ต้นเทิร์น 3 เทิร์น หรือจนลูน่าเจ็บ' },
  haste: { who: 'healer', th: 'เร่งจังหวะ', mp: 2, on: 'ally', pal: 1, txt: 'ให้เพื่อนได้เล่นถัดไปทันที' },
  bless: { who: 'healer', th: 'พรคุ้มครอง', mp: 3, on: 'team', tree: 'bless', up: 0.02, heal: 0.08, txt: 'ทุกคนเจ็บน้อยลง 35% ฟื้น 8%' },
  revive: { who: 'healer', th: 'แสงฟื้นฟู', mp: 4, on: 'team', tree: 'revive', up: 0.03, heal: 0.22, txt: 'ปลุกคนล้ม ถ้าไม่มี ฟื้นทุกคน 22%' },
  clean: { who: 'healer', lv: 5, th: 'ชำระแสง', mp: 1, on: 'ally', heal: 0.12, txt: 'ล้างพิษกับไฟหลอก ฟื้น 12%' },
  share: { who: 'healer', lv: 8, th: 'แบ่งชีพ', mp: 1, on: 'ally', txt: 'เฉลี่ย HP กับเพื่อนที่แข็งแรงสุด' },
  still: { who: 'healer', lv: 12, th: 'เพลงหยุดเวลา', mp: 3, on: 'team', once: 1, txt: 'มอนทุกตัวช้าลงครึ่งเทิร์น' },
  spark: { who: 'mage', base: 1, th: 'ลูกแก้วเวท', mp: 0, m: 1, t: 'm', on: 'foe', txt: 'ได้มานา 1' },
  ember: { who: 'mage', th: 'ลูกไฟ', mp: 1, m: 1.15, t: 'm', el: 'fire', on: 'foe', set: 'burn', txt: 'ติดไฟ' },
  frost: { who: 'mage', th: 'ศรน้ำแข็ง', mp: 2, m: 1, t: 'm', el: 'ice', on: 'foe', set: 'chill', late: 0.35, txt: 'มอนช้าลง และดับไฟหลอก' },
  leap: { who: 'mage', lv: 3, th: 'สายฟ้ากระโดด', mp: 3, m: 1.3, t: 'm', el: 'bolt', on: 'foe', txt: 'ถ้าสลับธาตุ กระโดดใส่อีกตัว' },
  bolt: { who: 'mage', th: 'สายฟ้า', mp: 2, m: 1.65, t: 'm', el: 'bolt', pure: 1, on: 'foe', txt: 'ทะลุการต้านเวท' },
  meteor: { who: 'mage', th: 'อุกกาบาต', mp: 5, m: 3, t: 'm', el: 'fire', on: 'foe', fall: 0.5, tree: 'meteor', up: 0.12, txt: 'ตกลงมาทีหลัง แรงที่สุด' },
  ash: { who: 'mage', lv: 5, th: 'เถ้าระเบิด', mp: 2, m: 1.1, t: 'm', el: 'fire', on: 'foe', set: 'burn', txt: 'ตัวที่หนาวสั่น โล่หายเพิ่ม 2' },
  wall: { who: 'mage', lv: 8, th: 'กำแพงเยือกแข็ง', mp: 2, el: 'ice', on: 'ally', txt: 'เกราะ 25% ใครตีเข้ามาหนาวสั่น' },
  seal: { who: 'mage', lv: 12, th: 'ผนึกสะสม', mp: 1, on: 'self', txt: 'ท่าถัดไป +60% โดนตีเหลือ +20%' },
  shot: { who: 'ranger', base: 1, th: 'ยิงธนู', mp: 0, m: 1, t: 'p', on: 'foe', txt: 'ได้มานา 1' },
  mark: { who: 'ranger', th: 'หมายหัว', mp: 1, m: 0.9, t: 'p', on: 'foe', set: 'mark', tree: 'eye', up: 0.04, txt: 'ให้เพื่อนตีซ้ำแรงขึ้น' },
  thorn: { who: 'ranger', lv: 3, th: 'กับดักหนาม', mp: 2, on: 'foe', txt: 'มอนขยับเมื่อไรโดน 120%' },
  snare: { who: 'ranger', th: 'ศรบ่วง', mp: 2, m: 0.9, t: 'p', on: 'foe', set: 'snare', late: 0.5, txt: 'มอนช้าลงครึ่งเทิร์น' },
  pierce: { who: 'ranger', th: 'ศรทะลวง', mp: 2, m: 1.65, t: 'p', pure: 1, on: 'foe', txt: 'ทะลุเกราะ' },
  cut: { who: 'ranger', lv: 5, th: 'ศรตัดบท', mp: 2, m: 0.9, t: 'p', on: 'foe', txt: 'ยกเลิกท่ารักษา ขโมย หนี' },
  rain: { who: 'ranger', th: 'ฝนศร', mp: 3, m: 0.75, t: 'p', all: 1, on: 'foe', tree: 'hawk', up: 0.05, txt: 'โดนทุกตัว' },
  scout: { who: 'ranger', lv: 8, th: 'ศรสอดแนม', mp: 1, m: 0.8, t: 'p', sh: 1, on: 'foe', txt: 'โล่หายเพิ่ม 1 เห็นท่านี้และท่าที่น่าจะตามมา' },
  last: { who: 'ranger', lv: 12, th: 'ศรพิพากษา', mp: 3, m: 1.3, t: 'p', on: 'foe', txt: 'แรง 240% ถ้า HP ไม่ถึง 30%' },
}
export const BASE = { knight: 'slash', healer: 'ray', mage: 'spark', ranger: 'shot' }
/** what holding up the guard gives besides half the damage; not twice in a row */
export const DEFEND = { knight: 'ได้ความกล้า 1', healer: 'ฟื้นตัวเอง 10%', mage: 'ได้มานา 2', ranger: 'ได้เล่นเร็วขึ้น 25%' }
export const COURAGE = 3, EL = { fire: 'ไฟ', ice: 'น้ำแข็ง', bolt: 'สายฟ้า' }, CHAIN = 1.2
export const LEARN = Object.fromEntries(TEAM.map((w) => [w, Object.keys(SKILLS).filter((k) => SKILLS[k].who === w && !SKILLS[k].base)]))
export const learned = (w, lv = 99) => LEARN[w].filter((k) => (SKILLS[k].lv || 1) <= lv)
/** how many moves one can take along at a level */
export const carryOf = (lv = 99) => (lv >= 8 ? 5 : lv >= 4 ? 4 : 3)
/** the moves a member takes along (what he chose, else the first ones he knows) */
export const carried = (loadout, w, lv = 99) => { const own = learned(w, lv), l = (loadout?.[w] || []).filter((k) => own.includes(k)); return [...l, ...own.filter((k) => !l.includes(k))].slice(0, carryOf(lv)) }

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
/** all four at once: every one of them m on every monster, or everybody gets some HP back. The relay may also be kept as mana */
export const FINISH = { m: 0.5, heal: 0.15 }, KEEP = 2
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
  return { id, side: 'us', lv, courage: 0, dealt: 0, max, hp: hp > 0 ? Math.max(1, Math.round(max * Math.min(1, hp))) : 0, atk: power * SCALE * 0.1 * (0.6 + 0.2 * main), heal: 0.7 + 0.15 * r('wis'), dp: 1 / (0.8 + 0.1 * r('vit')), dm: 1 / (0.8 + 0.1 * r('wis')), spd: cl(0.8, 1.45, 0.8 + 0.2 * r('dex')), crit: cl(0.03, 0.3, 0.03 + 0.03 * r('luk')), rank }
}
export function foe(mon, i, n, mp) {
  const m = MON_BY_ID[mon] || mon, st = monStats(m.id), [h, a] = m.kind === 'normal' ? PACK[Math.min(3, n)] : BIG[m.kind], max = Math.round(mp * SCALE * h), sh = Math.ceil(st.ten / 2) + (m.kind === 'elite' ? 2 : m.kind === 'boss' ? 4 : 0)
  return { id: `f${i}`, side: 'foe', mon: m.id, kind: m.kind, name: m.name, max, hp: max, atk: mp * SCALE * a, dp: 1.24 - 0.08 * st.def, dm: 1.24 - 0.08 * st.res, spd: [0.8, 0.88, 0.96, 1.06, 1.18][st.spd - 1], sh, shMax: sh, wp: st.def <= 2, wm: st.res <= 2, acts: 0, dl: 0, st: null, open: false, rg: st.atk, mg: st.mag, brain: brainOf(m.id), breaks: 0 }
}
/** power against this pack: win points count as power, as in winChance */
export function strength(power, mon, fx) { const w = winParts(power, mon, fx); return { us: w.power + (2 * Math.max(-20, w.pts) / 100) * w.mp, them: w.mp } }

/**
 * begin({ power, fx, party: [{ id, lv, pts, hp }], foes: [monster ids], stance, first: 'us' | 'foe' | null, ranks, loadout, seed, shadow, notes, known })
 * known = { monster id: how often it was beaten }: from KNOWN on nothing about it is hidden.
 * One strength for the whole fight: that of the first (strongest) monster.
 */
export const KNOWN = 10
export function begin({ power, fx = {}, party, foes, stance = 'balanced', first = null, ranks = {}, loadout = {}, seed = 1, shadow = null, notes = false, known = {} }) {
  const big = foes.map((id) => MON_BY_ID[id]).sort((a, b) => ['normal', 'elite', 'boss'].indexOf(b.kind) - ['normal', 'elite', 'boss'].indexOf(a.kind))[0]
  const eq = strength(power, big, { ...fx, stance: 'balanced' }), S = { seed: (seed >>> 0) || 1, t: 0, mana: MANA.start, stance, swaps: 1, units: [], falls: [], items: 0, turns: 0, shadow, notes, relay: null, extra: null, turn: null, end: null, same: null, sameN: 0, loadout, us: eq.us, them: eq.them, ups: 0, fin: false, song: 0, victim: null }
  if (stance === 'conserve') S.mana += 2; if (stance === 'burst') S.mana -= 1
  for (const p of party) S.units.push(member(p.id, { ...p, power: eq.us, rank: ranks }))
  foes.forEach((id, i) => S.units.push(foe(id, i, foes.length, strength(power, MON_BY_ID[id], { ...fx, stance: 'balanced' }).them)))
  for (const u of S.units) u.at = step(u) * (0.55 + 0.25 * rnd(S)) + (first === 'us' && u.side === 'foe' ? 0.9 : 0) + (first === 'foe' && u.side === 'us' ? 0.6 : 0)
  S.known = known; for (const u of alive(S, 'foe')) u.seen = sight(S, u)
  if (big.id === 'bandit' && first !== 'us' && stance !== 'guard') unit(S, 'f0').at = 0.05 // he strikes from the dark, unless they expect it
  for (const u of alive(S, 'foe')) plan(S, u)
  next(S, []); return S
}

/* ---------- the monsters think ---------- */
const reads = (S, u) => u.kind !== 'normal' && MON_COUNTER[u.mon] === S.stance
/** the moves he may choose from now; a forced one (w 99) leaves no choice */
/** is its next move read from the start? the sly ones hide it until he knows them, the notebook reads everybody, helpers too */
const sight = (S, u) => u.brain !== 'sly' || u.kind !== 'normal' || !!S.notes || (S.known?.[u.mon] || 0) >= KNOWN
/** what it may do after the move p: it is told from how things stand once p is done, as far as p itself changes them */
const soon = (S, u, p) => { const v = { ...u, acts: u.acts + 1, last: p.i, did: p.once ? [...(u.did || []), p.i] : u.did }; if (p.k === 'steal') v.bagged = true; else if (p.k === 'horn') v.horn = true; else if (p.k === 'copy') v.ape = u.lastT || 'p'; else if (p.k === 'root') v.rooted = true; else if (p.k === 'mana' && p.keep) v.loot = (u.loot || 0) + Math.min(S.mana, p.take); const T = p.k === 'mana' ? { ...S, mana: Math.max(0, S.mana - p.take) } : S; return mayDo(T, v) }
const mayDo = (S, u, last = u.last) => { const list = (movesOf(u.mon) || BY_ARCH[MON_ARCH[u.mon] || 'B']).map((m, i) => ({ ...m, i })).filter((m) => (!m.when || m.when(S, u)) && !(m.once && u.did?.includes(m.i))), force = list.filter((m) => m.w >= 99); return (force.length ? force : list).filter((m, _, a) => a.length < 2 || m.i !== last || m.w >= 99) }
const draw = (S, pool) => { let r = rnd(S) * pool.reduce((a, m) => a + m.w, 0); for (const m of pool) { r -= m.w; if (r <= 0) return m } return pool[0] }
/**
 * whom it goes for: points by habit, then chance in proportion, so it is never quite sure. beast = who hurt it last · pack = whom a mate aims at ·
 * sly = who is weak, has just healed or gathers power · commander = who broke a shield last, who repeats himself, who comes next
 */
export function points(S, u, q, mv = {}) {
  let n = 10; const hurt = 1 - q.hp / q.max, recent = (t) => t != null && S.turns - t <= 6
  if (u.brain === 'beast') n += (u.hit === q.id ? 50 : 0) + (q.dealt > 0 && alive(S, 'us').every((o) => o.dealt <= q.dealt) ? 20 : 0)
  else if (u.brain === 'pack') n += (alive(S, 'foe').some((o) => o.id !== u.id && o.plan?.to === q.id) ? 45 : 0) + (q.poison > 0 || q.lated || q.bomb ? 20 : 0)
  else if (u.brain === 'sly') n += 40 * hurt + (recent(q.healed) ? 25 : 0) + (q.focus || (q.id === 'mage' && S.falls.length) ? 20 : 0)
  else n += (S.breaker === q.id ? 35 : 0) + (q.rep >= 2 ? 25 : 0) + (order(S, 5).find((id) => unit(S, id)?.side === 'us') === q.id ? 20 : 0)
  if (mv.weakest) n += 60 * hurt; if (mv.want === 'poison' && q.poison > 0) n += 70; if (mv.k === 'pack' && alive(S, 'foe').some((o) => o.id !== u.id && o.mon === u.mon && o.plan?.to === q.id)) n += 200; if (S.victim?.id === q.id && u.kind === 'normal') n += 60
  if (q.def || q.blessed) n -= 20; return Math.max(5, n)
}
function choose(S, u, mv, us) { const k = us.find((q) => q.id === 'knight'); if (u.taunt > 0 && k) return k; const l = us.map((q) => [q, points(S, u, q, mv)]); let r = rnd(S) * l.reduce((a, [, n]) => a + n, 0); for (const [q, n] of l) { r -= n; if (r <= 0) return q } return l[0][0] }
/** the next move of a monster, always shown; with the notebook (S.notes) the one after it is known too, unless something forces another */
export function plan(S, u) {
  const pool = mayDo(S, u), known = (S.notes || u.sure) && pool.find((m) => m.i === u.after), mv = known || draw(S, pool); if (S.notes) { const q = soon(S, u, mv); u.after = (q.length ? draw(S, q) : mv).i; u.then = (movesOf(u.mon) || BY_ARCH[MON_ARCH[u.mon] || 'B'])[u.after].say }
  else { u.sure = false; u.after = u.then = null }
  const us = alive(S, 'us'); if (!us.length) return
  const m = { ...mv }; delete m.when; u.plan = { ...m, to: mv.all || !['hit', 'pack', 'bomb', 'name'].includes(mv.k) ? null : choose(S, u, mv, us).id }; if (mv.slow) u.at += step(u) * mv.slow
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
    if (f && f.at <= l[0].at) { S.falls.shift(); S.t = Math.max(S.t, f.at); const from = unit(S, f.from), to = unit(S, f.to)?.hp > 0 && !unit(S, f.to).gone ? unit(S, f.to) : alive(S, 'foe')[0]; ev.push({ e: 'fall', to: to.id }); strike(S, from, to, { m: f.m, t: 'm', sh: 1, el: 'fire' }, ev, { quiet: true }); for (const o of alive(S, 'foe')) if (o.id !== to.id) strike(S, from, o, { m: f.m * 0.35, t: 'm' }, ev, { quiet: true, noShield: true }); if (over(S, ev)) return ev; continue }
    const u = l[0]; S.t = u.at; S.turn = u.id; S.turns++
    if (u.side === 'us' && !u.waited) { // a new turn of his: what he held up ends, poison bites, the song goes on
      u.cover = null; u.ripo = false; u.def = false; u.lated = false; if (u.id === 'healer') { for (const o of S.units) o.blessed = 0; if (S.song && !--S.song) ev.push({ e: 'hush' }) }
      if (S.song) heal(S, unit(S, 'healer'), u, SKILLS.dawn.heal, ev)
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
  const s = u.side === 'us'
  let m = k.m * (stanceOut[S.stance] || 1) * (k.t === 'p' ? (k.pure ? 1 : o.dp) : k.pure ? 1 : o.dm)
  if (o.open) m *= OPEN; if (o.shut) m *= 0.5; if (o.rooted && k.t === 'p') m *= 0.55
  if (x.combo) m *= x.combo.x; if (x.gift) m *= x.gift; if (x.chain) m *= CHAIN; if (s && x.key && u.focus) m *= u.focus
  if (o.horn) m *= 0.1; if (o.ape === k.t) m *= 0.3
  if (o.kind === 'boss' && S.same === x.key && S.sameN >= 2) m *= 0.5
  return u.atk * m
}
export const comboOf = (S, u, o) => (o?.st && COMBOS[`${o.st}+${u.id}`]) || null
function strike(S, u, o, k, ev, x = {}) {
  const crit = !x.quiet && rnd(S) < u.crit, n = Math.max(1, Math.round(reckon(S, u, o, k, x) * (crit ? 1.5 : 1) * (0.95 + 0.1 * rnd(S)) * (x.good ? 1.15 : 1))), weak = k.t === 'p' ? o.wp : o.wm, us = u.side === 'us' && u.id !== 'shadow'
  o.hp = Math.max(0, o.hp - n); ev.push({ e: 'hit', from: u.id, to: o.id, n, crit, weak, good: !!x.good, t: k.t })
  if (o.horn) { o.horn = false; ev.push({ e: 'horned', to: o.id }) } if (o.ape) { const same = o.ape === k.t; ev.push({ e: same ? 'aped' : 'fooled', to: o.id }); o.ape = null }
  o.lastT = k.t; if (us) { o.hit = u.id; u.dealt = (u.dealt || 0) + n }
  if (o.bark && k.t === 'p' && us && o.hp > 0) { const b = Math.min(u.hp - 1, Math.round(n * 0.3)); if (b > 0) { u.hp -= b; ev.push({ e: 'thorns', from: o.id, to: u.id, n: b }) } }
  let broke = false
  if (o.hp > 0 && !o.open && !x.noShield) {
    const c = (weak ? 2 : 1) + (k.sh || 0) + (x.combo?.sh || 0) + (x.sh || 0), was = o.sh; o.sh = Math.max(0, o.sh - c); ev.push({ e: 'shield', to: o.id, n: was - o.sh, left: o.sh })
    if (!o.sh) {
      broke = true; o.open = true; o.shut = false; o.bark = false; o.breaks++; S.breaker = us ? u.id : S.breaker; if (o.rooted) { o.rooted = false; ev.push({ e: 'unroot', to: o.id }) } push(S, o, 0.4); ev.push({ e: 'break', to: o.id })
      if (o.loot) { gain(S, o.loot, ev); ev.push({ e: 'refund', to: o.id, n: o.loot }); o.loot = 0 } if (o.plan?.frail && !o.halt) stop(o, ev)
    }
  }
  if (o.hp <= 0) fell(S, o, ev)
  return { n, broke }
}
/** a monster falls, whatever felled it: what it carried comes back, the mushroom bursts */
function fell(S, o, ev) {
  o.st = null; o.trap = false; ev.push({ e: 'down', to: o.id }); if (o.bagged) ev.push({ e: 'back', to: o.id }); if (o.loot) { gain(S, o.loot, ev); ev.push({ e: 'refund', to: o.id, n: o.loot }); o.loot = 0 }
  if (PASSIVE[o.mon] === 'spore' && o.sh > 0 && !o.open) { ev.push({ e: 'spore', to: o.id }); for (const q of alive(S, 'us')) { q.poison = 3; ev.push({ e: 'poisoned', to: q.id }) } }
}
/** its next move is stopped. A move that changes the fight (once) can be stopped one time only */
function stop(o, ev) { if (o.plan?.once && o.firm) { ev.push({ e: 'firm', to: o.id }); return false } if (o.plan?.once) o.firm = true; o.halt = true; ev.push({ e: 'halt', to: o.id }); return true }
/** one of ours is hurt: armour first, then HP; courage, song, the seal and standing fast hang on it */
function wound(S, to, n0, ev, x = {}) {
  let n = n0; if (to.ward) { const a = Math.min(to.ward, n); to.ward -= a; n -= a; if (a) ev.push({ e: 'ward', to: to.id, n: a }) }
  if (n >= to.hp && to.stand) { n = to.hp - 1; to.stand = false; ev.push({ e: 'stood', to: to.id }) }
  to.hp = Math.max(0, to.hp - n); ev.push({ e: 'hurt', from: x.from, to: to.id, n, good: x.good, t: x.t })
  if (to.id === 'knight' && to.hp > 0) brave(to, 1, ev)
  if (n > 0) { if (to.id === 'healer' && S.song) { S.song = 0; ev.push({ e: 'hush' }) } if (to.focus > 1.2) to.focus = 1.2 }
  if (to.hp <= 0) { to.cover = null; to.ripo = false; to.poison = 0; to.bomb = null; to.def = false; to.focus = 0; ev.push({ e: 'fallen', to: to.id }) }
  return n
}
const brave = (u, n, ev) => { const w = u.courage; u.courage = cl(0, COURAGE, w + n); if (u.courage !== w) ev.push({ e: 'brave', to: u.id, n: u.courage - w }) }
/** ours come later; a second time before their next turn hardly counts */
function delay(S, to, share, ev) { to.at += step(to) * share * (to.lated ? 0.2 : 1); to.lated = true; ev.push({ e: 'late', to: to.id }) }
/** pushed back on the line; again and again helps less */
function push(S, o, share) { o.at = Math.max(o.at, S.t) + (step(o) * share) / (1 + o.dl * (o.kind === 'normal' ? 0.6 : 1.2)); o.dl++ }
function heal(S, u, o, share, ev) { if (o.hp <= 0) return; const n = Math.min(o.max - o.hp, Math.round(o.max * share * (u?.heal ?? 1) * (1 + S.ups))); o.hp += n; ev.push({ e: 'heal', to: o.id, n }) }
const gain = (S, n, ev) => { const w = S.mana; S.mana = cl(0, MANA.max, S.mana + n); if (S.mana !== w) ev.push({ e: 'mana', n: S.mana - w }) }

/** may this member use the move now? null, or why not */
export function barred(S, key) {
  const k = SKILLS[key], u = unit(S, S.turn); if (!k || !u || k.who !== u.id) return 'who'
  if (!k.base && !carried(S.loadout, u.id, u.lv).includes(key)) return 'away'
  if (k.mp > S.mana) return 'mana'; if (k.brave > u.courage) return 'brave'; if (k.once && S.done?.includes(key)) return 'once'
  return aims(S, key).length ? null : 'none'
}
/** targets a move may be aimed at */
export const aims = (S, key) => { const k = SKILLS[key]; return k.on === 'foe' ? alive(S, 'foe') : k.on === 'ally' ? alive(S, 'us').filter((u) => (k.pal ? u.id !== k.who : true)) : [unit(S, k.who)] }
/** does Pyre change the element with this one? */
export const chainOf = (u, k) => !!(k.el && u.el && u.el !== k.el)
/** everything a button can tell about a move against a target: { n: damage, combo, chain, weak } */
export function hint(S, key, to) {
  const k = SKILLS[key], u = unit(S, S.turn), o = unit(S, to); if (k.on !== 'foe' || !o || !u) return {}
  const c = k.m && !k.fall ? comboOf(S, u, o) : k.fall && o.st === 'mark' ? COMBOS['mark+mage'] : null; return { n: k.m ? Math.round(reckon(S, u, o, { ...k, m: force(u, o, k) }, { combo: c, gift: S.extra?.x, key, chain: chainOf(u, k) })) : 0, combo: c, chain: chainOf(u, k), weak: k.t === 'p' ? o.wp : k.t === 'm' ? o.wm : false }
}
/** the damage of a move with what its owner has saved up */
const force = (u, o, k) => (k.m + (k.tree ? (u.rank[k.tree] || 0) * k.up : 0)) * (k === SKILLS.heart ? 1 + 0.45 * u.courage : 1) * (k === SKILLS.last && o.hp < o.max * 0.3 ? 2.4 / 1.3 : 1) * (k === SKILLS.ash && o.st === 'chill' ? 1.3 : 1)

/** ATTACK or a SKILL. good = the tap came in time */
export function act(S, key, to = null, good = false) {
  const ev = [], why = S.end || S.relay ? 'no' : barred(S, key); if (why) return null
  const k = SKILLS[key], u = unit(S, S.turn), gift = S.extra, list = aims(S, key), o = list.find((x) => x.id === to) || list[0]; if (!o) return null
  S.mana -= k.mp; if (k.mp) ev.push({ e: 'mana', n: -k.mp }); const chain = chainOf(u, k); ev.push({ e: 'use', by: u.id, k: key, to: k.all ? null : o.id, gift: !!gift, chain })
  if (k.once) S.done = [...(S.done || []), key]; if (k.brave) brave(u, -k.brave, ev)
  u.rep = u.lastKey === key && !k.base ? (u.rep || 1) + 1 : 1; u.lastKey = key; let broke = null
  if (k.el === 'ice') douse(S, ev)
  if (k.on === 'foe' && k.m) {
    if (k.fall) { S.falls.push({ at: S.t + k.fall, from: u.id, to: o.id, m: force(u, o, k) * (gift?.x || 1) * (u.focus || 1) * (chain ? CHAIN : 1) * (o.st === 'mark' ? COMBOS['mark+mage'].x : 1) }); if (o.st === 'mark') { o.st = null; ev.push({ e: 'combo', c: 'mark+mage', to: o.id }) } }
    else for (const f of k.all ? alive(S, 'foe') : [o]) {
      const c = comboOf(S, u, f), ck = c && `${f.st}+${u.id}`, ash = key === 'ash' && f.st === 'chill', m = force(u, f, k); if (c) { f.st = null; ev.push({ e: 'combo', c: ck, to: f.id }) } if (ash) f.st = null
      const x = strike(S, u, f, { ...k, m }, ev, { combo: c, gift: gift?.x, good, key, chain, sh: (chain ? 1 : 0) + (ash ? 2 : 0) }); if (x.broke) broke ??= f.id
      if (c) { if (c.splash) for (const q of alive(S, 'foe')) if (q.id !== f.id) strike(S, u, q, { m: k.m * c.splash, t: 'm' }, ev, { quiet: true, noShield: true }); if (c.ward) { u.ward = Math.max(u.ward || 0, Math.round(u.max * c.ward)); ev.push({ e: 'ward', to: u.id }) } if (c.mend) heal(S, u, lowest(alive(S, 'us')), c.mend, ev); if (c.mana) gain(S, c.mana, ev); if (c.late && f.hp > 0) { push(S, f, c.late); ev.push({ e: 'late', to: f.id }) } }
      if (f.hp > 0 && k.set) { f.st = k.set; ev.push({ e: 'state', to: f.id, s: k.set }) }
      if (f.hp > 0 && k.late) { push(S, f, k.late); ev.push({ e: 'late', to: f.id }) }
      if (key === 'leap' && chain) { const q = alive(S, 'foe').filter((z) => z.id !== f.id).sort((a, b) => a.hp - b.hp)[0]; if (q) { ev.push({ e: 'jump', from: f.id, to: q.id }); const y = strike(S, u, q, { ...k, m: 0.8 }, ev, { quiet: true, key }); if (y.broke) broke ??= q.id } }
      if (key === 'cut' && f.hp > 0 && f.plan && !f.plan.m && !f.halt) { if (f.plan.once) ev.push({ e: 'firm', to: f.id }); else stop(f, ev) }
      if (key === 'scout' && f.hp > 0) look2(S, f, ev)
    }
    if (key === 'heart' && u.courage) brave(u, -u.courage, ev)
    if (u.focus) u.focus = 0
    if (o.kind === 'boss') { if (S.same === key) S.sameN++; else { S.same = key; S.sameN = 1 } if (S.sameN === 2) ev.push({ e: 'learn', to: o.id, k: key }) }
  } else if (key === 'taunt') { o.taunt = 2; if (o.plan?.to) o.plan = { ...o.plan, to: 'knight' }; ev.push({ e: 'taunt', to: o.id }) }
  else if (key === 'thorn') { for (const q of S.units) q.trap = false; o.trap = true; ev.push({ e: 'trap', to: o.id }) }
  else if (key === 'guard') { u.cover = o.id; ev.push({ e: 'cover', by: u.id, to: o.id }) } else if (key === 'ripo') { u.ripo = true; ev.push({ e: 'stance', to: u.id }) }
  else if (key === 'twin') for (const q of [u, o]) { q.ward = Math.max(q.ward || 0, Math.round(q.max * 0.2)); ev.push({ e: 'ward', to: q.id }) }
  else if (key === 'stand') { u.stand = true; ev.push({ e: 'stance', to: u.id }) }
  else if (key === 'mend') heal(S, u, o, k.heal, ev)
  else if (key === 'dawn') { S.song = 3; ev.push({ e: 'song' }) }
  else if (key === 'clean') { cleanse(o, ev); heal(S, u, o, k.heal, ev) }
  else if (key === 'share') { const w = alive(S, 'us').filter((q) => q.id !== o.id).sort((a, b) => b.hp / b.max - a.hp / a.max)[0]; if (w) { const m = (o.hp / o.max + w.hp / w.max) / 2; for (const q of [o, w]) { const n = Math.max(1, Math.round(q.max * m)) - q.hp; q.hp += n; ev.push({ e: n >= 0 ? 'heal' : 'give', to: q.id, n: Math.abs(n) }) } } }
  else if (key === 'still') { for (const f of alive(S, 'foe')) { push(S, f, 0.5); ev.push({ e: 'late', to: f.id }) } }
  else if (key === 'haste') { o.at = S.t; ev.push({ e: 'hasten', to: o.id }) }
  else if (key === 'bless') { for (const q of alive(S, 'us')) { q.blessed = 0.35 + (u.rank.bless || 0) * k.up; heal(S, u, q, k.heal, ev) } ev.push({ e: 'bless' }) }
  else if (key === 'revive') { const up = (u.rank.revive || 0) * k.up, d = S.units.filter((q) => q.side === 'us' && q.hp <= 0); if (d.length) { for (const q of d) { q.hp = Math.round(q.max * (0.35 + up)); q.at = S.t + step(q) * 0.6; q.poison = 0; q.waited = false; ev.push({ e: 'rise', to: q.id }) } } else for (const q of alive(S, 'us')) heal(S, u, q, k.heal + up, ev) }
  else if (key === 'wall') { o.ward = Math.max(o.ward || 0, Math.round(o.max * 0.25)); o.icy = true; ev.push({ e: 'ward', to: o.id }, { e: 'icy', to: o.id }) }
  else if (key === 'seal') { u.focus = 1.6; ev.push({ e: 'seal', to: u.id }) }
  if (k.heal) u.healed = S.turns; if (k.el) u.el = k.el; if (k.base) gain(S, 1, ev)
  if (broke && S.shadow && !S.shadowed && alive(S, 'foe').length) { S.shadowed = true; const f = unit(S, broke); if (f.hp > 0) { ev.push({ e: 'shadow', id: S.shadow, to: f.id }); strike(S, { ...u, id: 'shadow', crit: 0 }, f, { m: 1.2, t: 'p' }, ev, { quiet: true, noShield: true }) } }
  return done(S, u, ev, broke, !!gift)
}
/** the end of an own turn: the next place on the line, flames that burst, the opening for a friend or for all four */
function done(S, u, ev, broke = null, gift = false, share = 1) {
  if (!gift) { u.at = S.t + step(u) * share; u.waited = false } else S.extra = null
  for (const q of alive(S, 'us')) if (q.bomb && !--q.bomb.n) { const b = q.bomb; q.bomb = null; ev.push({ e: 'boom', to: q.id }); wound(S, q, Math.max(1, Math.round(b.m * q.dm * (q.def ? 0.5 : 1 - (q.blessed || 0)))), ev, { t: 'm' }) }
  if (over(S, ev)) return ev
  const f = broke && unit(S, broke), foes = alive(S, 'foe'), pals = alive(S, 'us').filter((q) => q.id !== u.id), all = !S.fin && pals.length && foes.length && (foes.filter((q) => q.open).length >= 2 || (foes.length === 1 && f?.hp > 0 && f.kind !== 'normal' && f.breaks >= 2))
  if (f && f.hp > 0 && u.hp > 0 && pals.length && (!gift || all)) { S.relay = { from: u.id, foe: broke, fin: !!all, only: gift }; ev.push({ e: 'relay', to: broke, fin: !!all }); return ev }
  return next(S, ev)
}
/** DEFEND: half the damage until his next turn and something of his own, which does not come twice in a row */
export function defend(S) {
  const u = unit(S, S.turn), ev = []; if (S.end || S.relay || S.extra || !u || u.side !== 'us') return null
  const twice = u.lastKey === 'defend'; u.lastKey = 'defend'; u.rep = 1; u.def = true; ev.push({ e: 'use', by: u.id, k: 'defend' }, { e: 'defend', to: u.id })
  if (!twice) { if (u.id === 'knight') brave(u, 1, ev); if (u.id === 'healer') heal(S, null, u, 0.1, ev); if (u.id === 'mage') gain(S, 2, ev) }
  return done(S, u, ev, null, false, !twice && u.id === 'ranger' ? 0.75 : 1)
}
/** he lets the next one go first; once a turn */
export function wait(S) {
  const u = unit(S, S.turn); if (!canWait(S)) return null; const l = S.units.filter((q) => q.id !== u.id && q.hp > 0 && !q.gone).sort((a, b) => a.at - b.at)[0]; u.at = Math.max(S.t, l.at) + 1e-4; u.waited = true; return next(S, [{ e: 'wait', by: u.id }])
}
export const canWait = (S) => { const u = unit(S, S.turn); return !!(u && !S.end && !S.relay && !S.extra && u.side === 'us' && !u.waited && S.units.some((q) => q.id !== u.id && q.hp > 0 && !q.gone)) }
/** the line as it would be after a move, for the look before the press. what = a skill, 'defend' or 'wait' */
export function preview(S, what, to = null, n = 8) {
  const c = clone(S), id = c.turn, ev = what === 'defend' ? defend(c) : what === 'wait' ? wait(c) : act(c, what, to); if (!ev) return order(S, n); if (c.end) return [id]
  if (c.relay) { c.relay = null; c.turn = null } return [id, ...order(c, n - 1)]
}
const cleanse = (o, ev) => { if (o.poison || o.bomb) ev.push({ e: 'cured', to: o.id }); o.poison = 0; o.bomb = null; o.lated = false }
const douse = (S, ev) => { for (const q of alive(S, 'us')) if (q.bomb) { q.bomb = null; ev.push({ e: 'doused', to: q.id }) } }
/** seen through: nothing hidden, and the move after the next is known */
function look2(S, f, ev) { f.seen = true; f.sure = true; if (!f.then) { const q = f.plan ? soon(S, f, f.plan) : mayDo(S, f); const m = q.length ? draw(S, q) : f.plan; f.after = m.i; f.then = m.say } ev.push({ e: 'seen', to: f.id }) }
/** what the friend would do with this opening: the knight says so when the move cannot be stopped */
export const relayTxt = (S, id, f = S.relay && unit(S, S.relay.foe)) => id !== 'knight' || !f ? RELAY[id] : f.halt ? 'มันถูกหยุดอยู่แล้ว ได้ตีอีกเทิร์น' : f.plan?.once && f.firm ? 'ได้ตีอีกเทิร์น แต่หยุดท่านี้ไม่ได้' : RELAY.knight
/** hand the opening to a friend, let all four strike ('fin') or rally ('rally'), keep it as mana ('keep') or let it go (null) */
export function pass(S, id) {
  const r = S.relay, ev = []; if (!r) return null
  if (id === 'fin' || id === 'rally') { if (!r.fin) return null; S.relay = null; S.fin = true; ev.push({ e: 'finish', k: id }); if (id === 'rally') for (const q of alive(S, 'us')) heal(S, null, q, FINISH.heal, ev); else for (const q of alive(S, 'us')) for (const f of alive(S, 'foe')) strike(S, q, f, { m: FINISH.m, t: q.id === 'mage' || q.id === 'healer' ? 'm' : 'p', pure: 1 }, ev, { quiet: true, noShield: true }); return over(S, ev) ? ev : next(S, ev) }
  if (id === 'keep') { S.relay = null; gain(S, KEEP, ev); return next(S, ev) }
  const u = id && !r.only && alive(S, 'us').find((q) => q.id === id && q.id !== r.from); if (id && !u) return null; S.relay = null; if (!u) return next(S, ev)
  const f = unit(S, r.foe), txt = relayTxt(S, u.id, f); S.turn = u.id; S.extra = { x: u.id === 'mage' ? 1.6 : 1, foe: f.id }; ev.push({ e: 'pass', to: u.id, foe: f.id, txt })
  if (u.id === 'knight' && !f.halt) stop(f, ev)
  if (u.id === 'healer') { for (const q of alive(S, 'us')) heal(S, null, q, 0.12, ev); gain(S, 1, ev) }
  if (u.id === 'ranger') for (const q of alive(S, 'foe')) if (q.id !== f.id && !q.open) { q.sh = Math.max(1, q.sh - 2); ev.push({ e: 'shield', to: q.id, n: 2, left: q.sh }) }
  return ev
}

/** whom the next move of a monster falls on, as things stand now (the one it wanted may lie on the ground) */
export const aimOf = (S, u) => { const p = u.plan, us = alive(S, 'us'); return u.halt || !p || !us.length ? [] : p.all ? us.map((q) => q.id) : p.to ? [(us.find((q) => q.id === p.to) || lowest(us))?.id].filter(Boolean) : [] }
/** a monster acts. good = the four braced in time (−35%) */
export function foeTurn(S, good = false) {
  const u = unit(S, S.turn), ev = []; if (!u || u.side !== 'foe') return null
  const p = u.plan; u.acts++; u.dl = Math.max(0, u.dl - 1); u.shut = false; u.bark = false; let gone = false, fresh = false
  if (u.trap) { u.trap = false; const f = unit(S, 'ranger'); ev.push({ e: 'sprung', to: u.id }); fresh = strike(S, f, u, { m: 1.2, t: 'p' }, ev, { quiet: true }).broke; if (fresh && u.hp > 0 && !u.halt) stop(u, ev) }
  if (u.st === 'burn' && u.hp > 0) { const n = Math.max(1, Math.round(u.max * (u.kind === 'normal' ? 0.05 : 0.018))); u.hp = Math.max(0, u.hp - n); ev.push({ e: 'burn', to: u.id, n }); if (!u.hp) fell(S, u, ev) }
  if (u.rooted && !u.open && u.hp > 0 && u.st !== 'burn') { const n = Math.round(u.max * (alive(S, 'foe').some((q) => q.helper) ? 0.05 : 0.03)); u.hp = Math.min(u.max, u.hp + n); ev.push({ e: 'heal', to: u.id, n }) }
  if (u.hp > 0 && u.halt) { u.halt = false; ev.push({ e: 'halted', to: u.id }) } else if (u.hp > 0) {
    ev.push({ e: 'foe', by: u.id, k: p.k, say: p.say, to: p.to, all: p.all, big: p.big }); u.last = p.i; if (u.taunt) u.taunt--; if (p.once) u.did = [...(u.did || []), p.i]
    const soft = reads(S, u) ? 0.7 : 1 // the stance that answers him
    const blow = (to0) => {
      let to = to0, k = 1; const h = unit(S, 'knight'); if (!p.all && h?.hp > 0 && h.cover === to0.id) { to = h; k = 0.5; ev.push({ e: 'covered', by: h.id, for: to0.id }) }
      const guard = Math.min(k, to.ripo ? 0.5 : 1, to.def ? 0.5 : 1, 1 - (to.blessed || 0)) // the best of what protects him, never one on top of the other
      const n0 = Math.max(1, Math.round(u.atk * p.m * guard * soft * (p.t === 'm' ? to.dm : to.dp) * (stanceIn[S.stance] || 1) * (S.victim?.id === to0.id && u.kind === 'normal' ? 1.4 : 1) * (good ? 0.65 : 1) * (0.94 + 0.12 * rnd(S)))), n = wound(S, to, n0, ev, { from: u.id, good, t: p.t })
      if (to.icy) { if (!p.all && p.t === 'p' && !u.st) { u.st = 'chill'; ev.push({ e: 'state', to: u.id, s: 'chill' }) } if (!to.ward) to.icy = false }
      if (p.poison && to.hp > 0 && n > 0) { to.poison = 3; ev.push({ e: 'poisoned', to: to.id }) } if (p.late && to.hp > 0) delay(S, to, p.want === 'poison' && to.poison > 0 ? p.late * 1.8 : p.late, ev)
      if (p.drain && n) { const g = Math.min(u.max - u.hp, Math.round(n * p.drain)); u.hp += g; if (g) ev.push({ e: 'heal', to: u.id, n: g }) }
      if (to.hp > 0 && to.ripo && u.hp > 0) strike(S, to, u, { m: 1.8, t: 'p' }, ev, { quiet: true, noShield: u.open })
    }
    const us = alive(S, 'us'); let aim = unit(S, aimOf(S, u)[0])
    if (p.k === 'hit' || p.k === 'pack') { if (p.all) us.forEach(blow); else for (let i = 0; i < (p.n || 1); i++) { if (!aim || aim.hp <= 0) aim = alive(S, 'us').length ? lowest(alive(S, 'us')) : null; if (aim && u.hp > 0) blow(aim) } }
    else if (p.k === 'guard') { u.shut = true; if (!u.open) u.sh = Math.min(u.shMax + 1, u.sh + 1); ev.push({ e: 'shut', to: u.id }) }
    else if (p.k === 'mana') { const n = Math.min(S.mana, p.take); gain(S, -n, ev); if (p.keep) u.loot = (u.loot || 0) + n; ev.push({ e: 'drain', by: u.id, n }) }
    else if (p.k === 'bark') { u.bark = true; ev.push({ e: 'shut', to: u.id }) }
    else if (p.k === 'horn') { u.horn = true; ev.push({ e: 'shut', to: u.id }) }
    else if (p.k === 'copy') { u.ape = u.lastT || 'p'; ev.push({ e: 'copy', by: u.id, t: u.ape }) }
    else if (p.k === 'bomb') { const q = aim; if (q) { q.bomb = { n: 3, m: u.atk * p.x }; ev.push({ e: 'bomb', to: q.id }) } }
    else if (p.k === 'name') { if (aim) { S.victim = { id: aim.id, n: 3 }; ev.push({ e: 'named', to: aim.id }) } }
    else if (p.k === 'steal') { u.bagged = true; ev.push({ e: 'steal', by: u.id }) }
    else if (p.k === 'flee') { u.gone = true; gone = true; ev.push({ e: 'flee', by: u.id }) }
    else if (p.k === 'mend') { const w = lowest(alive(S, 'foe')), n = Math.min(w.max - w.hp, Math.round(w.max * p.v)); w.hp += n; ev.push({ e: 'heal', to: w.id, n }) }
    else if (p.k === 'rush') { for (const o of alive(S, 'foe')) if (o.id !== u.id) o.at = Math.max(S.t, o.at - step(o) * 0.4); ev.push({ e: 'rush', by: u.id }) }
    else if (p.k === 'root') { u.rooted = true; u.sh = u.shMax; ev.push({ e: 'root', to: u.id }) }
    else if (p.k === 'call') for (const id of p.call) { if (alive(S, 'foe').length >= 3) break; const o = { ...foe(id, S.units.length, 3, S.them * (u.kind === 'boss' ? 0.3 : 0.5)), helper: true }; o.seen = sight(S, o); o.at = S.t + step(o) * 0.8; S.units.push(o); plan(S, o); ev.push({ e: 'call', id: o.id, n: alive(S, 'foe').indexOf(o) }) }
  }
  if (S.victim && u.kind === 'normal' && !--S.victim.n) S.victim = null
  if (u.open && !fresh) { u.open = false; u.sh = u.shMax; ev.push({ e: 'up', to: u.id }) }
  if (!gone && u.hp > 0) { u.at = S.t + step(u); if (alive(S, 'us').length) plan(S, u) }
  S.extra = null; return next(S, ev)
}

/* ---------- things from the bag: two a fight, on a member's own turn, without losing it ---------- */
export const ITEM_MAX = 2
export function item(S, id, to = null) {
  const ev = [], u = unit(S, S.turn); if (S.end || S.relay || !u || u.side !== 'us' || S.items >= ITEM_MAX) return null
  const us = alive(S, 'us'), o = unit(S, to)
  if (id === 'trap') { const f = o?.side === 'foe' && o.hp > 0 ? o : null; if (!f) return null; push(S, f, 0.9); ev.push({ e: 'late', to: f.id }) }
  else if (id === 'plate') { const f = o?.side === 'us' && o.hp > 0 ? o : u; f.ward = Math.max(f.ward || 0, Math.round(f.max * 0.25)); ev.push({ e: 'ward', to: f.id }) }
  else if (id === 'mist') us.forEach((q) => heal(S, null, q, 0.2, ev))
  else if (id === 'bandage') { const f = o?.side === 'us' && o.hp > 0 ? o : lowest(us); if (f.hp >= f.max) return null; heal(S, null, f, 0.35, ev) }
  else if (id === 'antidote') { if (!us.some((q) => q.poison > 0 || q.bomb)) return null; us.forEach((q) => cleanse(q, ev)) }
  else if (id === 'tonic') { if (S.mana >= MANA.max) return null; gain(S, 3, ev) }
  else if (id === 'smoke') { const hot = alive(S, 'foe').filter((f) => f.plan && !f.halt && !f.plan.soft && (f.plan.m || f.plan.k === 'bomb')); if (!hot.length) return null; for (const f of hot) f.plan = { ...f.plan, soft: 1, ...(f.plan.m ? { m: f.plan.m * 0.5 } : {}), ...(f.plan.k === 'bomb' ? { x: f.plan.x * 0.5 } : {}), say: `${f.plan.say} (เบาลง)` }; ev.push({ e: 'smoke' }) }
  else if (id === 'potion') { const d = S.units.filter((q) => q.side === 'us' && q.hp <= 0)[0]; if (d) { d.hp = Math.round(d.max * 0.5); d.at = S.t + step(d) * 0.5; d.waited = false; ev.push({ e: 'rise', to: d.id }) } else heal(S, null, lowest(us), 0.6, ev) }
  else return null
  S.items++; ev.unshift({ e: 'item', id, to }); return ev
}
/** another stance, once a fight, free */
export function setStance(S, id) { if (S.end || !S.swaps || S.stance === id || !STANCE_BY_ID[id]) return false; S.swaps--; S.stance = id; return true }
/** what is left of each member after the fight (a fallen one gets up with a tenth) */
export const left = (S) => Object.fromEntries(S.units.filter((u) => u.side === 'us').map((u) => [u.id, Math.max(0.1, +(u.hp / u.max).toFixed(3))]))
/** three times as strong and unseen: the whole pack falls to one stroke */
export const outclassed = (power, foes, fx) => foes.every((id) => { const m = MON_BY_ID[id], q = strength(power, m, fx); return m.kind === 'normal' && q.us >= q.them * 3 })
