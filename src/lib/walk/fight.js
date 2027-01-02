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
import { COMMANDS } from './monsWorld'
import { movesOf, BY_ARCH, brainOf, passiveOf, elOf, has, PAIRS, STAMP } from './mons'
import { MON_ARCH } from '../combatStats'
import { BODY, partsOf, LIT, EXPOSE, PEEL, SOFT, BARE, PIECES, lit, broken, weaker } from './parts'
const { structuredClone } = globalThis

export { lit } from './parts'
export const COOLDOWN = 2, COUNTER = 1.25, MANA = { max: 10, start: 4 }, SCALE = 10, OPEN = 1.4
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
  clean: { who: 'healer', lv: 5, th: 'ชำระแสง', mp: 1, on: 'ally', heal: 0.12, txt: 'ล้างสถานะแย่ทั้งหมด ฟื้น 12%' },
  share: { who: 'healer', lv: 8, th: 'แบ่งชีพ', mp: 1, on: 'ally', txt: 'เฉลี่ย HP กับเพื่อนที่แข็งแรงสุด' },
  still: { who: 'healer', lv: 12, th: 'เพลงหยุดเวลา', mp: 3, on: 'team', once: 1, txt: 'มอนทุกตัวช้าลงครึ่งเทิร์น' },
  spark: { who: 'mage', base: 1, th: 'ลูกแก้วเวท', mp: 0, m: 1, t: 'm', on: 'foe', txt: 'ได้มานา 1' },
  ember: { who: 'mage', th: 'ลูกไฟ', mp: 1, m: 1.15, t: 'm', el: 'fire', on: 'foe', set: 'burn', txt: 'ติดไฟ' },
  frost: { who: 'mage', th: 'ศรน้ำแข็ง', mp: 2, m: 1, t: 'm', el: 'ice', on: 'foe', set: 'chill', late: 0.35, txt: 'มอนช้าลง ดับไฟหลอกและแผลลวก' },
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

/**
 * Two at once (owner 31 Dec 2026: "ท่าประสานของทีม"): every team move above, every opening handed on and every part broken off ties the four closer, up to TIE.
 * Then the one whose turn it is may call a friend: both strike, the tie is used up and the friend's next turn comes half a turn later. trust = how well they
 * know each other from the evenings at the fire (lib/walk/fireside.js): 5% stronger for each of three steps.
 */
export const TIE = 3, TRUST = 0.05
export const DUOS = {
  'knight+healer': { th: 'ดาบแสงสองใจ', m: 1.2, heal: 0.16, txt: 'ตีคู่ แล้วฟื้นคนที่เจ็บสุด 16%' }, 'knight+mage': { th: 'ดาบเพลิงดาวตก', m: 1.3, el: 'fire', sh: 1, set: 'burn', txt: 'ตีคู่ธาตุไฟ โล่หายเพิ่ม และติดไฟ' },
  'knight+ranger': { th: 'สายลมผ่าโล่', m: 1.1, sh: 2, txt: 'ตีคู่ โล่หายเพิ่มครั้งละ 2' }, 'healer+mage': { th: 'วงเวทแสงดาว', m: 0.75, all: 1, mana: 2, txt: 'โดนทุกตัว แล้วได้มานา 2' },
  'healer+ranger': { th: 'ศรพรจันทร์', m: 1.1, ward: 0.1, txt: 'ตีคู่ แล้วทุกคนได้เกราะ 10%' }, 'mage+ranger': { th: 'ฝนศรสายฟ้า', m: 0.8, all: 1, el: 'bolt', late: 0.25, txt: 'โดนทุกตัวธาตุสายฟ้า แล้วมอนช้าลง' },
}
const duoKey = (a, b) => [a, b].sort((x, y) => TEAM.indexOf(x) - TEAM.indexOf(y)).join('+')
export const duoOf = (a, b) => DUOS[duoKey(a, b)] || null
/** the friends he may call now */
export const pals = (S) => { const u = unit(S, S.turn); return !u || u.side !== 'us' || S.end || S.relay || S.extra || (S.tie || 0) < TIE || !open(S).length ? [] : alive(S, 'us').filter((q) => q.id !== u.id && duoOf(u.id, q.id)).map((q) => q.id) }
const tie = (S, ev, n = 1) => { const w = S.tie || 0; S.tie = Math.min(TIE, w + n); if (S.tie !== w) ev.push({ e: 'tie', n: S.tie }) }

/* ---------- small tools ---------- */
const rnd = (S) => { S.seed = (Math.imul(S.seed, 1664525) + 1013904223) >>> 0; return S.seed / 4294967296 }
export const clone = (S) => structuredClone(S)
export const unit = (S, id) => S.units.find((u) => u.id === id)
/** those of them that can be hit: not the ones under the ground */
export const open = (S) => alive(S, 'foe').filter((u) => !u.under)
export const alive = (S, side) => S.units.filter((u) => u.side === side && u.hp > 0 && !u.gone)
const top = (u) => u.cap ?? u.max // as far as he can be healed: a wound of an earlier fight stays open (lib/walk/hurt.js)
const lowest = (l) => l.reduce((a, b) => (b.hp / top(b) < a.hp / top(a) ? b : a))
const step = (u) => 1 / u.spd // length of a turn on the line
const cl = (a, b, x) => Math.max(a, Math.min(b, x))

/** one of the four, from the same numbers as the idle hunt. hp = the share he has left, wd = the share that is wounded */
/** fewer than four share the strength of the whole party: each of them stands for more */
const FEW = (n) => 4 / Math.max(1, Math.min(4, n))
export function member(id, { power, lv, pts, hp = 1, wd = 0, rank = {}, n = 4 }) {
  const s = memberStats(id, lv, pts), mid = STAT_BASE + lv, r = (k) => s[k] / mid // 1 = what an average stat has at this level
  const main = id === 'mage' || id === 'healer' ? r('int') : Math.max(r('str'), r('dex')), few = FEW(n), max = Math.round(power * SCALE * (0.5 + 0.25 * r('vit')) * few ** 0.9)
  return { id, side: 'us', lv, courage: 0, dealt: 0, max, wd, took: 0, cap: Math.round(max * (1 - wd)), hp: hp > 0 ? Math.max(1, Math.round(max * Math.min(1 - wd, hp))) : 0, atk: power * SCALE * 0.1 * (0.6 + 0.2 * main) * few ** 0.95, heal: 0.7 + 0.15 * r('wis'), dp: 1 / (0.8 + 0.1 * r('vit')), dm: 1 / (0.8 + 0.1 * r('wis')), spd: cl(0.8, 1.45, 0.8 + 0.2 * r('dex')), crit: cl(0.03, 0.3, 0.03 + 0.03 * r('luk')), rank }
}
/** how hard the lands are, [life, blow] for everyday ones, elite and boss: later lands ask for better answers (tests/check-walk.mjs holds the shares of won fights) */
export const TOUGH = {
  meadow: [[1, 1.1], [1.05, 1.15], [1.02, 1.05]], forest: [[1.05, 1.12], [1.02, 1.06], [1.01, 1.04]], mine: [[1.15, 1.6], [1.14, 1.41], [1.16, 1.42]], swamp: [[1.15, 1.5], [1.26, 1.74], [1.07, 1.19]],
  desert: [[1.2, 1.6], [1.18, 1.52], [1.34, 1.97]], snow: [[1.2, 1.55], [1.29, 1.84], [1.17, 1.49]], volcano: [[1.18, 1.55], [1.24, 1.69], [1.14, 1.39]], shadow: [[1.25, 1.75], [1.08, 1.22], [1.02, 1.05]],
}
const toughOf = (m) => (TOUGH[m.map] || [[1, 1], [1, 1], [1, 1]])[m.kind === 'normal' ? 0 : m.kind === 'elite' ? 1 : 2]
/** a glowing one of the night: tougher in everything, and it takes a shield whenever it means to use the move that is only its own */
export const GLOW = { hp: 1.25, atk: 1.12, sh: 1.2 }, GLOW_BIG = { hp: 1.12, atk: 1.05, sh: 1 }
export function foe(mon, i, n, mp, glow = false) {
  const m = MON_BY_ID[mon] || mon, st = monStats(m.id), [h0, a0] = m.kind === 'normal' ? PACK[Math.min(3, n)] : BIG[m.kind], [th, ta] = toughOf(m), h = h0 * th, a = a0 * ta, g = glow ? (m.kind === 'normal' ? GLOW : GLOW_BIG) : { hp: 1, atk: 1, sh: 1 }, max = Math.round(mp * SCALE * h * g.hp), sh = Math.ceil((Math.ceil(st.ten / 2) + (m.kind === 'elite' ? 2 : m.kind === 'boss' ? 4 : 0)) * g.sh), pas = passiveOf(m.id), [el, res] = elOf(m.id)
  return { id: `f${i}`, slot: Math.min(2, i), side: 'foe', mon: m.id, kind: m.kind, name: m.name, max, hp: max, glow: !!glow, pas, el, res, slip: pas === 'dodge', atk: mp * SCALE * a * g.atk, dp: 1.24 - 0.08 * st.def, dm: 1.24 - 0.08 * st.res, spd: [0.8, 0.88, 0.96, 1.06, 1.18][st.spd - 1], sh, shMax: sh, wp: st.def <= 2, wm: st.res <= 2, acts: 0, dl: 0, st: null, open: false, rg: st.atk, mg: st.mag, brain: brainOf(m.id), breaks: 0, ...(m.kind === 'normal' ? {} : { parts: partsOf(m.id, m.kind, max) }) }
}
/** power against this pack: win points count as power, as in winChance */
export function strength(power, mon, fx) { const w = winParts(power, mon, fx); return { us: w.power + (2 * Math.max(-20, w.pts) / 100) * w.mp, them: w.mp } }

/**
 * begin({ power, fx, party: [{ id, lv, pts, hp }], foes: [monster ids], stance, first: 'us' | 'foe' | null, ranks, loadout, seed, shadow, notes, known, glow: [which of them glow] })
 * known = { monster id: how often it was beaten }: from KNOWN on nothing about it is hidden.
 * One strength for the whole fight: that of the first (strongest) monster.
 */
export const KNOWN = 10
export function begin({ power, fx = {}, party, foes, stance = 'balanced', first = null, ranks = {}, loadout = {}, seed = 1, shadow = null, notes = false, known = {}, reads = {}, glow = [], whet = false, warm = false, named = null, trust = {}, plain = false }) {
  const big = foes.map((id) => MON_BY_ID[id]).sort((a, b) => ['normal', 'elite', 'boss'].indexOf(b.kind) - ['normal', 'elite', 'boss'].indexOf(a.kind))[0]
  const eq = strength(power, big, { ...fx, stance: 'balanced' }), S = { seed: (seed >>> 0) || 1, t: 0, mana: MANA.start, stance, swaps: 1, units: [], falls: [], items: 0, turns: 0, shadow, notes, relay: null, extra: null, turn: null, end: null, same: null, sameN: 0, loadout, us: eq.us, them: eq.them, ups: 0, fin: false, song: 0, victim: null, trial: null, whet, warm }
  if (stance === 'conserve') S.mana += 2; if (stance === 'burst') S.mana -= 1
  for (const p of party) S.units.push(member(p.id, { ...p, power: eq.us, rank: ranks, n: party.length }))
  foes.forEach((id, i) => S.units.push(foe(id, i, foes.length, strength(power, MON_BY_ID[id], { ...fx, stance: 'balanced' }).them, glow[i])))
  if (named) { const f = unit(S, 'f0'); f.name = named.name; f.named = true; f.max = f.hp = Math.round(f.max * named.hp); f.atk *= named.atk; f.sh = f.shMax = f.shMax + named.sh }
  S.tie = 0; S.trust = trust; S.snaps = []; S.keeps = []
  for (const u of S.units) u.at = step(u) * (0.55 + 0.25 * rnd(S)) + (first === 'us' && u.side === 'foe' ? 0.9 : 0) + (first === 'foe' && u.side === 'us' ? 0.6 : 0)
  S.known = known; for (const u of alive(S, 'foe')) u.seen = sight(S, u)
  if (big.id === 'bandit' && first !== 'us' && stance !== 'guard') unit(S, 'f0').at = 0.05 // he strikes from the dark, unless they expect it
  S.right = {}; S.plain = plain
  if (big.kind === 'normal') {
    const all = alive(S, 'foe'), pair = PAIRS.find(([a, b]) => foes.includes(a) && foes.includes(b))
    // Even the weakest member of a mixed pack needs a turn in the book.
    const unseen = all.filter((f) => Object.keys(reads[f.mon] || {}).length < STAMP), pool = unseen.length ? unseen : all
    const leader = pair ? all.find((f) => f.mon === pair[0]) : S.seed % 4 ? pool.reduce((a, b) => a.hp > b.hp ? a : b) : pool[(S.seed >>> 2) % pool.length]
    S.watch = leader.id
    if (pair) leader.partner = { id: all.find((f) => f.mon === pair[1]).id, say: pair[2] }
  }
  for (const u of alive(S, 'foe')) plan(S, u)
  next(S, []); return S
}

/* ---------- the monsters think ---------- */
const reads = (S, u) => u.kind !== 'normal' && MON_COUNTER[u.mon] === S.stance
/** the moves he may choose from now; a forced one (w 99) leaves no choice */
/** is its next move read from the start? the sly ones hide it until he knows them, the notebook reads everybody, helpers too */
const sight = (S, u) => u.brain !== 'sly' || u.kind !== 'normal' || !!S.notes || (S.known?.[u.mon] || 0) >= KNOWN
/** what it may do after the move p: it is told from how things stand once p is done, as far as p itself changes them */
const soon = (S, u, p) => {
  if (p.next) return [{ ...p.next, i: -1 }]; const v = { ...u, open: false, sh: u.open ? u.shMax : u.sh, acts: u.acts + 1, last: p.i, did: p.once ? [...(u.did || []), p.i] : u.did }
  if (p.sig) v.ready = v.acts + COOLDOWN
  if (p.k === 'steal' && S.mana && !u.helper) v.bagged = true; else if (p.k === 'horn') v.horn = true; else if (p.k === 'copy') v.ape = u.lastT || 'p'; else if (p.k === 'root') v.rooted = true; else if (p.k === 'gather') v.charged = true; else if (p.k === 'link') v.link = p.to; else if (p.k === 'mana' && p.keep) v.loot = (u.loot || 0) + Math.min(S.mana, p.take); if (p.m && p.k !== 'gather') v.charged = false
  const T = p.k === 'mana' ? { ...S, mana: Math.max(0, S.mana - p.take) } : p.k === 'signal' ? { ...S, trial: { by: u.id } } : S; return p.k === 'signal' ? [{ k: 'watch', say: 'รอดูคำตอบ', i: -2, w: 1 }] : mayDo(T, v)
}
const normalMoves = (S, u, list) => {
  const sig = list.find((m) => m.sig), other = list.filter((m) => !m.sig && (!m.when || m.when(S, u)))
  if (!sig || other.some((m) => m.w >= 99)) return other
  if (S.watch !== u.id || u.acts < (u.ready || 0)) {
    // Without their signature in the draw, large secondary attacks would repeat every other turn.
    return other.map((m) => {
      if (!S.watch || !m.m) return m
      const power = m.all ? Math.min(m.m, 1.35 / alive(S, 'us').length) : m.m
      return { ...m, m: power * (u.id === S.watch ? 1 : 0.74) }
    })
  }
  // Check supplies when the move lands. The party can still spend the last mana or hit the mimic.
  return [sig]
}
export const signOf = (S) => {
  const u = unit(S, S.watch)
  return u?.hp > 0 && !u.gone && !u.halt && u.plan?.answer ? u : null
}
const plainHit = (p) => ({ k: 'hit', say: 'โจมตี', m: p.soft ? 0.5 : 1, t: 'p', i: p.i, to: p.to })
function breakPair(S) {
  const u = signOf(S), mate = u?.plan.pair && unit(S, u.plan.pair)
  if (mate && (!mate.hp || mate.halt || mate.gone)) { u.plan = plainHit(u.plan); u.then = null; u.ready = u.acts + 1 + COOLDOWN }
}
/** An answer the next hand can actually give, also with a lone hero or an empty mana bar. */
function showSign(S, u) {
  const f = signOf(S); if (!f) return
  const p = f.plan, need = p.need, free = BASE[u.id], can = (key) => !barred(S, key)
  const hit = !u.blind && !f.under && !f.slip && !screenOf(S, f)
  const legal = need === 'heal' ? can('mend') : need === 'shield' ? hit && (can('bash') || (!f.open && f.sh <= 1)) :
    need === 'el' ? hit && (u.oil?.n || can('ember') || can('frost') || can('bolt')) : hit && SKILLS[free].t === need
  p.answer = hit && (f.risen || !f.pas?.startsWith('rise')) && f.hp < hint(S, free, f.id).n * 0.9 ? 'finish' : legal ? need : 'defend'
}
function answerSign(S, ev, item = false) {
  const f = unit(S, S.watch), p = f?.plan
  if (p?.substitute && !item) p.offered = true
  if (!p?.answer || p.answered || (!f.hp && !ev.some((x) => x.e === 'down' && x.to === f.id))) return
  const by = (e) => ev.some((x) => x.e === e && (x.to === f.id || (p.pair && x.to === p.pair)))
  const hit = ev.find((x) => x.e === 'hit' && x.to === f.id && x.from === S.turn)
  const k = ev.find((x) => x.e === 'use')?.k, need = p.answer
  // A lethal hit skips the shield step. Revival gives a new shield, but the old one is gone.
  const right = need === 'defend' ? k === 'defend' : need === 'heal' ? ev.some((x) => x.e === 'heal') :
    need === 'shield' ? (hit && (k === 'bash' || by('getup'))) || by('break') || by('down') : need === 'finish' ? by('down') :
    hit && (need === 'el' ? hit.element : hit.t === need)
  if (!item) p.offered = true
  if (right || (item && p.need === 'heal' && ev.some((x) => x.e === 'heal')) || by('halt') || (p.pair && by('down'))) {
    if (f.aura) { f.aura = false; f.sh = Math.min(f.sh, f.shMax) }
    p.answered = true; f.halt = true; S.right[f.mon] = (S.right[f.mon] || 0) + 1
    const mana = S.mana < MANA.max && (k !== 'defend' || f.hp <= 0)
    if (mana) gain(S, 1, ev); else (f.hp > 0 ? f : alive(S, 'foe')[0] || f).exposed = COUNTER
    ev.push({ e: 'read', to: f.id, mon: f.mon, mana })
  }
  breakPair(S)
}
const mayDo = (S, u, last = u.last) => {
  const raw = (movesOf(u.mon) || BY_ARCH[MON_ARCH[u.mon] || 'B']).map((m, i) => ({ ...m, i })).filter((m) => !(m.once && u.did?.includes(m.i)))
  // The condition admits a phase once. Its retry still belongs to that phase, even after acts==0 expires.
  const retry = u.firm && u.plan?.once && raw.find((m) => m.i === u.plan.i)
  if (retry) return [weaker(u, retry)]
  const list = u.kind === 'normal' ? normalMoves(S, u, raw) : raw.filter((m) => !m.when || m.when(S, u)).map((m) => weaker(u, m))
  const force = list.find((m) => m.w >= 99)
  if (force) return [force]
  if (u.follow) return [u.follow]
  return list.length ? list.filter((m) => list.length < 2 || m.i !== last || (u.sure || S.notes) && m.i === u.after) : [{ i: -3, w: 1, k: 'hit', say: 'กระแทก', m: 1, t: 'p' }]
}
/** A broken part queues a blow for the next free turn. A retry or a new phase can go first. */
export function nextMoveName(S, u) {
  if (!u.follow) return u.halt ? null : u.then
  if (S.trial?.by === u.id || (!u.halt && u.plan.k === 'signal')) return null
  const pool = u.halt ? mayDo(S, u) : soon(S, u, u.plan)
  return pool.length === 1 ? pool[0].say : null
}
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
  if (mv.weakest) n += 60 * hurt; if (mv.want && has(q, mv.want)) n += 70; if (mv.k === 'pack' && alive(S, 'foe').some((o) => o.id !== u.id && o.plan?.to === q.id)) n += 200; if (S.victim?.id === q.id && u.kind === 'normal') n += 60
  if (q.def || q.blessed) n -= 20; return Math.max(5, n)
}
function choose(S, u, mv, us) { const k = us.find((q) => q.id === 'knight'); if (u.taunt > 0 && k) return k; const l = us.map((q) => [q, points(S, u, q, mv)]); let r = rnd(S) * l.reduce((a, [, n]) => a + n, 0); for (const [q, n] of l) { r -= n; if (r <= 0) return q } return l[0][0] }
/** Keep the guard steps and every answer already given. When a whole attack
 * type is missing, ask for the surviving party's basic attack in its place. */
function fitSignal(S, p, start = 0) {
  const types = new Set(alive(S, 'us').map((q) => SKILLS[BASE[q.id]].t))
  if (types.size !== 1) return
  const [only] = types, seq = p.seq.map((k, i) => i < start || k === 'd' ? k : only)
  if (seq.every((k, i) => p.seq[i] === k)) return
  p.seq = seq
  p.say = 'ปริศนา ' + seq.map((k) => ({ d: 'กัน', p: 'ดาบ', m: 'เวท' })[k]).join(' ') + (p.say.includes('(เบา)') ? ' (เบา)' : '')
}
/** the next move of a monster, always shown; with the notebook (S.notes) the one after it is known too, unless something forces another */
export function plan(S, u) {
  let mv; if (S.trial?.by === u.id) mv = { k: 'watch', say: 'รอดูคำตอบ', i: -2 }; else if (u.next) { mv = { ...u.next, i: -1 }; u.next = null; u.after = u.then = null; u.sure = false }
  else {
    const pool = mayDo(S, u), known = (S.notes || u.sure) && pool.find((m) => m.i === u.after); mv = known || draw(S, pool)
    if (mv === u.follow) { u.follow = u.follow2; u.follow2 = null }
    if (S.notes) { const q = soon(S, u, mv), m = q.length ? draw(S, q) : mv; u.after = m.i; u.then = m.say } else { u.sure = false; u.after = u.then = null }
  }
  const us = alive(S, 'us'); if (!us.length) return
  const m = { ...mv }; delete m.when
  if (m.answer) {
    m.need = m.answer
    const mate = u.partner && unit(S, u.partner.id)
    if (mate?.hp > 0 && !mate.gone && !mate.halt) { m.pair = mate.id; m.say = u.partner.say
      // The second monster joins the blow. A pair aims together, even if its first choice has fallen.
      m.tandem = 0.1 }
    if (m.all) m.m /= us.length
  }
  if (u.kind === 'normal' && !m.sig && ['swap', 'shell', 'name', 'rush'].includes(m.k)) Object.assign(m, { m: 0.85, t: 'p', withHit: true })
  u.plan = { ...m, to: m.all || (!m.answer && !m.withHit && !AIMED.includes(m.k)) ? null : m.locked || choose(S, u, m, us).id }
  if (m.k === 'signal') fitSignal(S, u.plan)
  if (m.pair && u.plan.to && !S.plain) {
    const mate = unit(S, m.pair)
    if (mate.plan?.to) mate.plan.to = u.plan.to
  }
  const lead = signOf(S)
  if (lead?.plan.pair === u.id && lead.plan.to && u.plan.to) u.plan.to = lead.plan.to
  if (m.answer && S.plain) { u.plan = { ...plainHit(u.plan), to: u.plan.to || us[0].id, substitute: true }; u.then = null }
  if (mv.slow) u.at += step(u) * mv.slow
  if (u.glow && u.shMax && mv.sig && !u.open && !u.aura) { u.aura = true; u.sh++ }
}
const AIMED = ['hit', 'pack', 'bomb', 'name', 'link']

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
    breakPair(S)
    const watch = signOf(S)
    const pending = watch || (unit(S, S.watch)?.plan?.substitute && unit(S, S.watch))
    if (pending && !pending.plan.offered) {
      const hand = alive(S, 'us').sort((a, b) => a.at - b.at)[0]
      if (hand.at >= pending.at) pending.at = hand.at + 0.0001
    }
    const l = S.units.filter((u) => u.hp > 0 && !u.gone).sort((a, b) => a.at - b.at || (a.side === 'us' ? -1 : 1)), f = S.falls.sort((a, b) => a.at - b.at)[0]
    if (f && f.at <= l[0].at) { S.falls.shift(); S.t = Math.max(S.t, f.at); const from = unit(S, f.from), l = open(S), to = l.find((q) => q.id === f.to) || l[0]; if (!to) { ev.push({ e: 'fizzle' }); continue } ev.push({ e: 'fall', to: to.id }); strike(S, from, to, { m: f.m, t: 'm', sh: 1, el: 'fire' }, ev, { quiet: true, good: f.good }); for (const o of l) if (o.id !== to.id && o.hp > 0) strike(S, from, o, { m: f.m * 0.35, t: 'm', el: 'fire' }, ev, { quiet: true, noShield: true, good: f.good }); if (over(S, ev)) return ev; continue }
    const u = l[0]; S.t = u.at; S.turn = u.id; S.turns++
    if (u.side === 'us' && !u.waited) { // a new turn of his: what he held up ends, poison bites, the song goes on
      u.cover = null; u.ripo = false; u.def = false; u.lated = false; if (u.id === 'healer') { for (const o of S.units) o.blessed = 0; if (S.song && !--S.song) ev.push({ e: 'hush' }) }
      if (S.song) heal(S, unit(S, 'healer'), u, SKILLS.dawn.heal * (S.tune || 1), ev)
      if (u.ctl) u.ctl--; if (u.curse) u.curse--; if (u.scald > 0) { u.scald--; const n = Math.min(u.hp - 1, Math.round(u.max * 0.04)); if (n > 0) { u.hp -= n; ev.push({ e: 'scald', to: u.id, n }) } }
      if (u.poison > 0) { u.poison--; const n = Math.min(u.hp - 1, Math.round(u.max * 0.045)); if (n > 0) { u.hp -= n; ev.push({ e: 'poison', to: u.id, n }) } }
    }
    if (u.side === 'us') showSign(S, u)
    ev.push({ e: 'turn', id: u.id }); return ev
  }
}
function over(S, ev) {
  if (!alive(S, 'us').length) { S.end = 'lose'; S.turn = null; ev.push({ e: 'end', win: false }); return true }
  if (!alive(S, 'foe').length) { S.end = 'win'; S.turn = null; ev.push({ e: 'end', win: true }); return true }
  return false
}

/* ---------- a blow ---------- */
/** the right element of Pyre, and the wrong one */
export const WEAK = 1.3, RESIST = 0.7
/** what a tap in time is worth: missed, GOOD, PERFECT */
export const TAP = [1, 1.1, 1.2], BRACE = [1, 0.75, 0.6]
const stanceOut = { burst: 1.15, guard: 0.95, conserve: 0.92, balanced: 1 }, stanceIn = { burst: 1.08, guard: 0.85, conserve: 1, balanced: 1 }
/** what a hit of ours does, before luck: for the hint on the button and for the blow */
export function reckon(S, u, o, k, x = {}) {
  const s = u.side === 'us'
  let m = k.m * (stanceOut[S.stance] || 1) * (k.t === 'p' ? (k.pure ? 1 : o.dp) : k.pure ? 1 : o.dm)
  if (o.open) m *= OPEN; if (o.shut) m *= 0.5; if (o.rooted && !o.dry && k.t === 'p') m *= 0.55
  if (x.combo) m *= x.combo.x; if (x.gift) m *= x.gift; if (x.chain) m *= CHAIN; if (s && x.key && u.focus) m *= u.focus
  if (o.horn) m *= 0.1; if (o.ape === k.t) m *= 0.3; if (o.air && k.t === 'p') m *= 0.4; if (s && u.weak) m *= 0.7
  if (k.el) m *= o.el === k.el ? (o.kind === 'boss' ? 1 + (WEAK - 1) / 2 : WEAK) : o.res === k.el ? RESIST : 1
  if (o.kind === 'boss' && S.same === x.key && S.sameN >= 2) m *= 0.5
  if (s && u.id !== 'shadow') {
    if (o.exposed) m *= o.exposed
    if (o.peel != null && (x.quiet || k.all || k.fall || !aimedPart(S, o))) m *= o.peel ? SOFT : BARE
  }
  return u.atk * m
}
export const comboOf = (S, u, o) => (o?.st && COMBOS[`${o.st}+${u.id}`]) || null
function strike(S, u, o, k, ev, x = {}) {
  const ours = u.side === 'us'; if (o.under || o.hp <= 0) return { n: 0 }
  if (o.slip && ours && !x.quiet && !k.all && !o.open && o.st !== 'snare' && o.st !== 'chill') { o.slip = false; ev.push({ e: 'dodged', to: o.id }); return { n: 0, miss: true } }
  const crit = !x.quiet && rnd(S) < u.crit, n0 = Math.max(1, Math.round(reckon(S, u, o, k, x) * (crit ? 1.5 : 1) * (0.95 + 0.1 * rnd(S)) * TAP[+x.good || 0])), hurts = k.el && o.el === k.el, weak = hurts || (k.t === 'p' ? o.wp : o.wm), us = ours && u.id !== 'shadow', pt = us && !x.quiet && !k.all ? aimedPart(S, o) : null, n = pt ? Math.max(1, Math.round(n0 * BODY)) : n0
  o.hp = Math.max(0, o.hp - n); ev.push({ e: 'hit', from: u.id, to: o.id, n, crit, weak, element: k.el, el: hurts || undefined, res: (k.el && o.res === k.el) || undefined, good: +x.good || 0, t: k.t, ...(pt ? { part: pt.id } : {}) }); if (k.el) o.elSeen = true; if (us) { o.exposed = 0; if (!pt && o.peel) o.peel-- }
  const shields = o.sh
  if (pt) { pt.hp = Math.max(0, pt.hp - Math.round(n0 * (lit(o, pt) ? LIT : 1))); if (!pt.hp) snap(S, o, pt, ev) }
  if (o.horn) { o.horn = false; ev.push({ e: 'horned', to: o.id }) } if (o.ape) { const same = o.ape === k.t; ev.push({ e: same ? 'aped' : 'fooled', to: o.id }); o.ape = null }
  o.lastT = k.t; if (us) { o.hit = u.id; u.dealt = (u.dealt || 0) + n }
  if ((o.bark && k.t === 'p') || (o.glass && k.t === 'm')) if (us && o.hp > 0) { const b = Math.min(u.hp - 1, Math.round(n * 0.3)); if (b > 0) { u.hp -= b; ev.push({ e: 'thorns', from: o.id, to: u.id, n: b }) } }
  if (o.link && ours) { const q = unit(S, o.link), b = q?.hp > 0 ? Math.min(q.hp - 1, Math.round(n * 0.4)) : 0; if (b > 0) { q.hp -= b; ev.push({ e: 'shared', from: o.id, to: q.id, n: b }) } }
  let broke = false
  if (o.hp > 0 && !o.open && o.shMax && !x.noShield) {
    const c = ((k.t === 'p' ? o.wp : o.wm) ? 2 : 1) + (hurts && o.kind !== 'boss' ? 1 : 0) + (k.sh || 0) + (x.combo?.sh || 0) + (x.sh || 0) + (us && S.whet ? 2 : 0), was = shields; if (us && S.whet) { S.whet = false; ev.push({ e: 'whet', to: o.id }) } o.sh = Math.max(0, o.sh - c); ev.push({ e: 'shield', to: o.id, n: was - o.sh, left: o.sh })
    if (!o.sh) { broke = true; shatter(S, o, ev, us ? u.id : null, shields <= c) }
  }
  if (o.hp <= 0) fell(S, o, ev, k); else if (o.pas === 'split' && !o.parted && o.hp <= o.max / 2 && alive(S, 'foe').length < 3) part(S, o, ev)
  return { n, broke: broke && o.hp > 0 }
}
/** the part he aims at, if it is still on */
export const aimedPart = (S, o) => (S.aim?.foe === o?.id && o?.parts?.find((p) => p.id === S.aim.part && p.hp > 0)) || null
export function aimAt(S, foe, part) { const o = unit(S, foe); S.aim = part && o?.parts?.some((p) => p.id === part && p.hp > 0) ? { foe, part } : null; return S.aim }
/** a part comes off: it is less from now on */
function snap(S, o, p, ev) {
  const timed = !o.halt && PIECES[p.fx].moves.includes(o.plan?.i), fast = PIECES[p.fx].fast
  S.aim = null; S.snaps.push(p.id); S.keeps.push(p.fx)
  // While the boss watches the answers, the pending blow belongs to the original signal.
  const r = S.trial
  if (r?.by === o.id && PIECES[p.fx].moves.includes(r.move)) {
    const light = weaker(o, { k: 'signal', i: r.move, m: r.m, say: r.say })
    r.m = light.m; r.say = light.say
  }
  if (fast) {
    if (p.id === 'jelly') o.peel = PEEL
    else if (PIECES[p.fx].cracksShield) o.sh = Math.min(o.sh, 1)
    if (o.mon === 'sphinx' || o.mon === 'crystal_wyrm') o.wp = o.wm = true
    if (o.pas === 'thick' || o.pas === 'dodge') { o.pas = null; o.slip = false }
    if (['bark', 'moss'].includes(p.id)) o.dry = true
    const flags = { fly: 'air', bark: 'bark', mirror: 'glass', screen: 'screen', guard: 'shut', horn: 'horn' }
    for (const i of PIECES[p.fx].moves) {
      const flag = flags[movesOf(o.mon)[i].k]
      if (flag) o[flag] = false
    }
  }
  if (p.id === 'crown') for (const q of alive(S, 'foe')) if (q.helper && q.mon === 'slime_g') q.sh = q.shMax = 0
  if (['staff', 'claw'].includes(p.id)) o.link = null
  if (['fang', 'jelly'].includes(p.id)) o.charged = false
  if (timed) {
    if (!o.plan.once || !o.firm) { o.halt = true; if (o.plan.once) o.firm = true }
    else o.plan = { ...weaker(o, o.plan), to: o.plan.to || lowest(alive(S, 'us')).id }
    o.exposed = EXPOSE; push(S, o, 0.25)
  }
  // A phase still goes first. The next free turn is always the same weak blow.
  const follow = { k: 'hit', i: -3, w: 1, say: PIECES[p.fx].say, m: 0.65, t: 'p' }
  if (o.follow) o.follow2 = follow; else o.follow = follow
  o.sure = false; o.after = null; o.then = nextMoveName(S, o)
  ev.push({ e: 'snap', to: o.id, part: p.id, th: p.th, fx: p.fx, timed })
  gain(S, timed && p.id === 'crown' ? 2 : 1, ev); tie(S, ev)
}
/** A shield lost with its part still opens the relay. Only a blow that would have broken the shield by itself earns its push. */
function shatter(S, o, ev, by, natural = true) {
  o.sh = 0; o.open = true; o.shut = o.bark = o.glass = o.air = o.screen = o.charged = false; o.link = null; o.breaks++; S.breaker = by || S.breaker; if (o.rooted) { o.rooted = false; ev.push({ e: 'unroot', to: o.id }) } if (natural) push(S, o, 0.4); ev.push({ e: 'break', to: o.id })
  if (o.loot) { gain(S, o.loot, ev); ev.push({ e: 'refund', to: o.id, n: o.loot }); o.loot = 0 } if (o.plan?.frail && !o.halt) stop(o, ev)
}
/** a monster falls, whatever felled it (k = the blow): what it carried comes back; some burst, some get up again */
function fell(S, o, ev, k = {}) {
  if (o.pas?.startsWith('rise') && !o.risen && !(o.pas === 'rise:magic' ? k.t === 'm' : k.el === 'fire')) { o.risen = true; o.hp = Math.round(o.max * 0.3); o.sh = Math.ceil(o.shMax / 2); o.open = false; o.st = null; ev.push({ e: 'getup', to: o.id }); return }
  const cold = k.iced || o.st === 'chill' || k.el === 'ice'; o.st = null; o.trap = o.screen = o.under = false; o.link = null; if (S.trial?.by === o.id) S.trial = null
  ev.push({ e: 'down', to: o.id }); if (o.bagged) ev.push({ e: 'back', to: o.id }); if (o.loot) { gain(S, o.loot, ev); ev.push({ e: 'refund', to: o.id, n: o.loot }); o.loot = 0 }
  if (o.pas === 'spore' && o.sh > 0 && !o.open) { ev.push({ e: 'spore', to: o.id }); for (const q of alive(S, 'us')) { q.poison = 3; ev.push({ e: 'poisoned', to: q.id }) } }
  if (o.pas === 'ember' && !cold) { ev.push({ e: 'burst', to: o.id }); for (const q of alive(S, 'us')) wound(S, q, Math.max(1, Math.round(o.atk * 0.6 * q.dm * (q.def ? 0.5 : 1 - (q.blessed || 0)))), ev, { from: o.id, t: 'm' }) }
}
/** the lowest place of the three that nobody stands on */
const place = (S) => { const l = alive(S, 'foe').map((q) => q.slot); return [0, 1, 2].find((i) => !l.includes(i)) ?? 2 }
/** it falls into two smaller ones: together they have what it had left */
function part(S, o, ev) {
  o.parted = true; const hp = Math.max(1, Math.round(o.hp * 0.6)), q = { ...structuredClone(o), id: `f${S.units.length}`, slot: place(S), helper: true, parts: null, hp, max: Math.round(o.max / 2), atk: o.atk * 0.6, sh: Math.max(1, Math.ceil(o.shMax / 2)), shMax: Math.max(1, Math.ceil(o.shMax / 2)), open: false, st: null, loot: 0, bagged: false, link: null, trap: false, aura: false, halt: false, next: null }
  Object.assign(o, { hp, atk: o.atk * 0.6, small: true, max: q.max, shMax: q.shMax, sh: Math.min(o.sh, q.shMax) }); q.small = true; q.at = S.t + step(q) * 0.7; S.units.push(q); plan(S, q); ev.push({ e: 'split', to: o.id, id: q.id, n: alive(S, 'foe').indexOf(q) })
}
/** Only a phase gets a protected retry. A pack signature goes through its normal cooldown. */
function stop(o, ev) {
  if (o.plan?.once && !o.plan.answer) {
    if (o.firm) { ev.push({ e: 'firm', to: o.id }); return false }
    o.firm = true
  }
  o.halt = true; ev.push({ e: 'halt', to: o.id }); return true
}
/** one of ours is hurt: armour first, then HP; courage, song, the seal and standing fast hang on it */
function wound(S, to, n0, ev, x = {}) {
  let n = n0; if (to.ward) { const a = Math.min(to.ward, n); to.ward -= a; n -= a; if (a) ev.push({ e: 'ward', to: to.id, n: a }) }
  if (n >= to.hp && to.stand) { n = to.hp - 1; to.stand = false; ev.push({ e: 'stood', to: to.id }) }
  to.took += Math.min(n, to.hp) / to.max; to.hp = Math.max(0, to.hp - n); ev.push({ e: 'hurt', from: x.from, to: to.id, n, good: x.good, t: x.t })
  if (to.id === 'knight' && to.hp > 0) brave(to, 1, ev)
  if (n > 0) { if (to.id === 'healer' && S.song) { S.song = 0; ev.push({ e: 'hush' }) } if (to.focus > 1.2) to.focus = 1.2 }
  if (to.hp <= 0) { to.cover = null; to.ripo = false; to.poison = 0; to.bomb = null; to.def = false; to.focus = 0; to.scald = to.curse = to.weak = 0; to.cold = to.hushed = to.blind = false; ev.push({ e: 'fallen', to: to.id })
    if (S.trial) fitSignal(S, S.trial, S.trial.i)
    for (const f of alive(S, 'foe')) if (f.plan?.k === 'signal') fitSignal(S, f.plan)
  }
  return n
}
const brave = (u, n, ev) => { const w = u.courage; u.courage = cl(0, COURAGE, w + n); if (u.courage !== w) ev.push({ e: 'brave', to: u.id, n: u.courage - w }) }
/** ours come later. Who has just lost time or his voice is steady: neither comes again before he had a whole turn of his own */
function delay(S, to, share, ev) { if (to.ctl) { ev.push({ e: 'steady', to: to.id }); return } to.at += step(to) * share; to.lated = true; to.ctl = 2; ev.push({ e: 'late', to: to.id }) }
/** what may cling to one of ours */
export const AILS = { poison: 'พิษ', scald: 'แผลลวก', cold: 'หนาว', hushed: 'ปิดสกิล', weak: 'อ่อนแรง', curse: 'ต้องสาป', blind: 'ตาพร่า' }
export const AIL_TXT = { poison: 'เสีย HP ต้นเทิร์น 3 เทิร์น', scald: 'เสีย HP ต้นเทิร์น 3 เทิร์น น้ำแข็งดับได้', cold: 'สกิลถัดไปใช้มานาเพิ่ม 1', hushed: 'เทิร์นหน้าใช้สกิลไม่ได้', weak: 'ตีเบาลง 30% 2 เทิร์น', curse: 'ฟื้น HP ได้ครึ่งเดียว 3 เทิร์น', blind: 'ตีครั้งถัดไปอาจพลาด' }
function ail(S, q, p, ev) {
  if (q.hp <= 0) return; const put = (k, v) => { q[k] = v; ev.push({ e: 'ail', to: q.id, s: k }) }
  if (p.scald) put('scald', 3); if (p.cold && !q.cold && !S.warm) put('cold', true); if (p.weak) put('weak', 2); if (p.curse) put('curse', 3); if (p.blind && !q.blind) put('blind', true)
  if (p.hushed) { if (q.ctl) ev.push({ e: 'steady', to: q.id }); else { q.ctl = 2; put('hushed', true) } } if (p.brave && q.id === 'knight' && q.courage) brave(q, -1, ev)
}
/** pushed back on the line; again and again helps less */
function push(S, o, share) { o.at = Math.max(o.at, S.t) + (step(o) * share) / (1 + o.dl * (o.kind === 'normal' ? 0.6 : 1.2)); o.dl++ }
function heal(S, u, o, share, ev) { if (o.hp <= 0) return; const n = Math.max(0, Math.min(top(o) - o.hp, Math.round(o.max * share * (o.curse ? 0.5 : 1) * (u?.heal ?? 1) * (1 + S.ups)))); o.hp += n; ev.push({ e: 'heal', to: o.id, n }) }
const worst = (l) => l.reduce((a, b) => (b.hp / b.max < a.hp / a.max ? b : a))
/** a thing of the bag closes the wound too */
const mends = (o, share) => { if (o.wd > 0) { o.wd = Math.max(0, o.wd - share); o.cap = Math.round(o.max * (1 - o.wd)) } }
const gain = (S, n, ev) => { const w = S.mana; S.mana = cl(0, MANA.max, S.mana + n); if (S.mana !== w) ev.push({ e: 'mana', n: S.mana - w }) }

/** mana a skill takes now: one more for who is cold */
export const costOf = (S, key) => { const k = SKILLS[key]; return k.mp && unit(S, k.who)?.cold ? k.mp + 1 : k.mp }
/** may this member use the move now? null, or why not */
export function barred(S, key) {
  const k = SKILLS[key], u = unit(S, S.turn); if (!k || !u || k.who !== u.id) return 'who'
  if (!k.base && !carried(S.loadout, u.id, u.lv).includes(key)) return 'away'
  if (u.hushed && !k.base) return 'hushed'; if (costOf(S, key) > S.mana) return 'mana'; if (k.brave > u.courage) return 'brave'; if (k.once && S.done?.includes(key)) return 'once'
  return aims(S, key).length ? null : 'none'
}
/** targets a move may be aimed at */
export const aims = (S, key) => { const k = SKILLS[key]; return k.on === 'foe' ? (key === 'thorn' ? alive(S, 'foe') : open(S)) : k.on === 'ally' ? alive(S, 'us').filter((u) => (k.pal ? u.id !== k.who : true)) : [unit(S, k.who)] }
/** is the element that hurts it known: seen in this fight, or from three wins on */
export const elKnown = (S, o) => !!o.elSeen || !!S.notes || (S.known?.[o.mon] || 0) >= 3
/** the one that stands before the others and takes what is meant for them */
export const screenOf = (S, o) => open(S).find((q) => q.screen && q.id !== o.id) || null
/** whom a move against all of them reaches: those who stand before the others, if there are any */
export const struck = (S) => { const l = open(S), w = l.filter((q) => q.screen); return w.length ? w : l }
/** does Pyre change the element with this one? */
export const chainOf = (u, k) => !!(k.el && u.el && u.el !== k.el)
/** a weapon with oil on it: moves without an element of their own take the oil's (three times). Pyre's chain does not count it */
export const coat = (u, k) => (k.m && !k.el && !k.fall && u?.oil?.n > 0 ? { ...k, el: u.oil.el, oiled: true } : k)
/** everything a button can tell about a move against a target: { n: damage, combo, chain, weak } */
export function hint(S, key, to) {
  const k = SKILLS[key], u = unit(S, S.turn), o = unit(S, to); if (k.on !== 'foe' || !o || !u) return {}
  const K = coat(u, k), c = k.m && !k.fall ? comboOf(S, u, o) : k.fall && o.st === 'mark' ? COMBOS['mark+mage'] : null; return { n: k.m ? Math.round(reckon(S, u, o, { ...K, m: force(u, o, k) }, { combo: c, gift: S.extra?.x, key, chain: chainOf(u, k) }) * (!k.all && !k.fall && aimedPart(S, o) ? BODY : 1)) : 0, combo: c, chain: chainOf(u, k), weak: (k.t === 'p' ? o.wp : k.t === 'm' ? o.wm : false) || (!!K.el && K.el === o.el && elKnown(S, o)), bad: !!K.el && K.el === o.res && elKnown(S, o), dodge: !!o.slip && !k.all && !o.open && o.st !== 'snare' && o.st !== 'chill', screen: k.all && o.screen ? null : screenOf(S, o)?.id || null }
}
/** the damage of a move with what its owner has saved up */
const force = (u, o, k) => (k.m + (k.tree ? (u.rank[k.tree] || 0) * k.up : 0)) * (k === SKILLS.heart ? 1 + 0.45 * u.courage : 1) * (k === SKILLS.last && o.hp < o.max * 0.3 ? 2.4 / 1.3 : 1) * (k === SKILLS.ash && o.st === 'chill' ? 1.3 : 1)

/** ATTACK or a SKILL. good = how well the tap came: 0, 1 GOOD, 2 PERFECT */
export function act(S, key, to = null, good = false) {
  const ev = [], why = S.end || S.relay ? 'no' : barred(S, key); if (why) return null
  const k = SKILLS[key], u = unit(S, S.turn), gift = S.extra, list = aims(S, key); let o = list.find((x) => x.id === to) || list[0], said = null; if (!o) return null
  const K = coat(u, k); /* the move as the weapon is now: with oil on it, it has an element */
  const cost = costOf(S, key); S.mana -= cost; if (cost) { ev.push({ e: 'mana', n: -cost }); u.cold = false } const chain = chainOf(u, k); ev.push({ e: 'use', by: u.id, k: key, to: k.all ? null : o.id, gift: !!gift, chain })
  const well = TAP[+good || 0] // a song sung in time heals more, by the same share as a blow
  if (k.once) S.done = [...(S.done || []), key]; if (k.brave) brave(u, -k.brave, ev)
  u.rep = u.lastKey === key && !k.base ? (u.rep || 1) + 1 : 1; u.lastKey = key; let broke = null
  if (K.el === 'ice') douse(S, ev)
  if (k.on === 'foe' && k.m) {
    const wall = !k.fall && screenOf(S, o); if (wall) { ev.push({ e: 'blocked', by: wall.id, for: o.id }); if (!k.all) o = wall }
    if (u.blind && k.fall) { good = 0; u.blind = false } /* he calls the stone without seeing where: it falls, but not at its best */
    if (u.blind) { good = 0; u.blind = false; if (rnd(S) < 0.3) { ev.push({ e: 'missed', by: u.id, to: o.id }); if (u.focus) u.focus = 0; if (k.base) gain(S, 1, ev); reply(S, 'x', ev); return done(S, u, ev, null, !!gift) } }
    if (k.fall) { S.falls.push({ at: S.t + k.fall, good: +good || 0, from: u.id, to: o.id, m: force(u, o, k) * (gift?.x || 1) * (u.focus || 1) * (chain ? CHAIN : 1) * (o.st === 'mark' ? COMBOS['mark+mage'].x : 1) }); if (o.st === 'mark') { o.st = null; ev.push({ e: 'combo', c: 'mark+mage', to: o.id }) } }
    else for (const f of k.all ? struck(S) : [o]) {
      const c = comboOf(S, u, f), ck = c && `${f.st}+${u.id}`, iced = f.st === 'chill', ash = key === 'ash' && f.st === 'chill', m = force(u, f, k); if (c) { f.st = null; ev.push({ e: 'combo', c: ck, to: f.id }); tie(S, ev) } if (ash) f.st = null
      const x = strike(S, u, f, { ...K, m, iced }, ev, { combo: c, gift: gift?.x, good, key, chain, sh: (chain ? 1 : 0) + (ash ? 2 : 0) }); if (x.broke) broke ??= f.id; if (x.miss) continue; if (S.trial?.by === f.id) said = k.t
      if (c) { if (c.splash) for (const q of open(S)) if (q.id !== f.id) strike(S, u, q, { m: k.m * c.splash, t: 'm' }, ev, { quiet: true, noShield: true }); if (c.ward) { u.ward = Math.max(u.ward || 0, Math.round(u.max * c.ward)); ev.push({ e: 'ward', to: u.id }) } if (c.mend && alive(S, 'us').length) heal(S, u, lowest(alive(S, 'us')), c.mend, ev); if (c.mana) gain(S, c.mana, ev); if (c.late && f.hp > 0) { push(S, f, c.late); ev.push({ e: 'late', to: f.id }) } }
      if (f.hp > 0 && k.set) { f.st = k.set; ev.push({ e: 'state', to: f.id, s: k.set }) }
      if (f.hp > 0 && k.late) { push(S, f, k.late); ev.push({ e: 'late', to: f.id }) }
      if (key === 'leap' && chain) { const q = open(S).filter((z) => z.id !== f.id).sort((a, b) => a.hp - b.hp)[0]; if (q) { ev.push({ e: 'jump', from: f.id, to: q.id }); const y = strike(S, u, q, { ...k, m: 0.8 }, ev, { quiet: true, key }); if (y.broke) broke ??= q.id } }
      if (key === 'cut' && f.hp > 0 && f.plan && (!f.plan.m || (f.plan.answer && !['hit', 'pack'].includes(f.plan.k))) && !f.halt) { if (f.plan.once) ev.push({ e: 'firm', to: f.id }); else stop(f, ev) }
      if (key === 'scout' && f.hp > 0) look2(S, f, ev)
    }
    if (K.oiled) { u.oil = u.oil.n > 1 ? { ...u.oil, n: u.oil.n - 1 } : null; if (!u.oil) ev.push({ e: 'dry', by: u.id }) }
    if (key === 'heart' && u.courage) brave(u, -u.courage, ev)
    if (u.focus) u.focus = 0
    if (o.kind === 'boss') { if (S.same === key) S.sameN++; else { S.same = key; S.sameN = 1 } if (S.sameN === 2) ev.push({ e: 'learn', to: o.id, k: key }) }
  } else if (key === 'taunt') { o.taunt = 2; if (o.plan?.to) o.plan = { ...o.plan, to: 'knight' }; ev.push({ e: 'taunt', to: o.id }) }
  else if (key === 'thorn') { for (const q of S.units) q.trap = false; o.trap = true; ev.push({ e: 'trap', to: o.id }) }
  else if (key === 'guard') { u.cover = o.id; ev.push({ e: 'cover', by: u.id, to: o.id }) } else if (key === 'ripo') { u.ripo = true; ev.push({ e: 'stance', to: u.id }) }
  else if (key === 'twin') for (const q of [u, o]) { q.ward = Math.max(q.ward || 0, Math.round(q.max * 0.2)); ev.push({ e: 'ward', to: q.id }) }
  else if (key === 'stand') { u.stand = true; ev.push({ e: 'stance', to: u.id }) }
  else if (key === 'mend') heal(S, u, o, k.heal * well, ev)
  else if (key === 'dawn') { S.song = 3; S.tune = TAP[+good || 0]; ev.push({ e: 'song' }) }
  else if (key === 'clean') { cleanse(o, ev); heal(S, u, o, k.heal * well, ev) }
  else if (key === 'share') { const w = alive(S, 'us').filter((q) => q.id !== o.id).sort((a, b) => b.hp / b.max - a.hp / a.max)[0]; if (w) { const m = (o.hp / o.max + w.hp / w.max) / 2, up = Math.max((w.hp - top(w)) / w.max, Math.min(m, top(o) / o.max) - o.hp / o.max) /* neither gets more than his wound leaves room for */; for (const [q, d] of [[o, up], [w, -up]]) { const n = Math.max(1, Math.round(q.hp + q.max * d)) - q.hp; q.hp += n; ev.push({ e: n >= 0 ? 'heal' : 'give', to: q.id, n: Math.abs(n) }) } } }
  else if (key === 'still') { for (const f of alive(S, 'foe')) { push(S, f, 0.5); ev.push({ e: 'late', to: f.id }) } }
  else if (key === 'haste') { o.at = S.t; ev.push({ e: 'hasten', to: o.id }) }
  else if (key === 'bless') { for (const q of alive(S, 'us')) { q.blessed = 0.35 + (u.rank.bless || 0) * k.up; heal(S, u, q, k.heal * well, ev) } ev.push({ e: 'bless' }) }
  else if (key === 'revive') { const up = (u.rank.revive || 0) * k.up, d = S.units.filter((q) => q.side === 'us' && q.hp <= 0); if (d.length) { for (const q of d) { q.hp = Math.min(top(q), Math.round(q.max * (0.35 + up) * well)); q.at = S.t + step(q) * 0.6; q.poison = 0; q.waited = false; ev.push({ e: 'rise', to: q.id }) } } else for (const q of alive(S, 'us')) heal(S, u, q, (k.heal + up) * well, ev) }
  else if (key === 'wall') { o.ward = Math.max(o.ward || 0, Math.round(o.max * 0.25)); o.icy = true; ev.push({ e: 'ward', to: o.id }, { e: 'icy', to: o.id }) }
  else if (key === 'seal') { u.focus = 1.6; ev.push({ e: 'seal', to: u.id }) }
  if (k.heal) u.healed = S.turns; if (k.el) u.el = k.el; if (k.base) gain(S, 1, ev)
  const solved = reply(S, said || 'x', ev); if (solved) broke ??= solved
  if (broke && S.shadow && !S.shadowed && alive(S, 'foe').length) { S.shadowed = true; const f = unit(S, broke); if (f.hp > 0) { ev.push({ e: 'shadow', id: S.shadow, to: f.id }); strike(S, { ...u, id: 'shadow', crit: 0 }, f, { m: 1.2, t: 'p' }, ev, { quiet: true, noShield: true }) } }
  return done(S, u, ev, broke, !!gift)
}
/** the end of an own turn: the next place on the line, flames that burst, the opening for a friend or for all four */
function done(S, u, ev, broke = null, gift = false, share = 1) {
  answerSign(S, ev)
  u.hushed = false; if (u.weak && !gift) u.weak--
  if (!gift) { u.at = S.t + step(u) * share; u.waited = false } else S.extra = null
  for (const q of alive(S, 'us')) if (q.bomb && !--q.bomb.n) { const b = q.bomb; q.bomb = null; ev.push({ e: 'boom', to: q.id }); wound(S, q, Math.max(1, Math.round(b.m * q.dm * (q.def ? 0.5 : 1 - (q.blessed || 0)))), ev, { t: 'm' }) }
  if (over(S, ev)) return ev
  const f = broke && unit(S, broke), foes = alive(S, 'foe'), pals = alive(S, 'us').filter((q) => q.id !== u.id), all = !S.fin && pals.length && foes.length && (foes.filter((q) => q.open).length >= 2 || (foes.length === 1 && f?.hp > 0 && f.kind !== 'normal' && f.breaks >= 2))
  if (f && f.hp > 0 && u.hp > 0 && pals.length && (!gift || all)) { S.relay = { from: u.id, foe: broke, fin: !!all, only: gift }; ev.push({ e: 'relay', to: broke, fin: !!all }); return ev }
  return next(S, ev)
}
/** a riddle of a boss is open: does this command answer it? p steel that hits him, m magic that hits him, d somebody defends. Five commands, a wrong one only costs time. → the id of the boss when it is solved */
function reply(S, what, ev) {
  const r = S.trial, b = r && unit(S, r.by); if (!r || !(b?.hp > 0)) { S.trial = null; return null }
  r.left--; const ok = r.seq[r.i] === what; if (ok) r.i++; ev.push({ e: 'answer', to: b.id, ok, i: r.i, left: r.left })
  if (r.i >= r.seq.length) { S.trial = null; b.next = null; ev.push({ e: 'solved', to: b.id }); if (!b.open) { shatter(S, b, ev, S.turn); plan(S, b); return b.id } plan(S, b); return null }
  if (r.left <= 0) { S.trial = null; b.halt = false; b.plan = { k: 'hit', say: r.say, m: r.m, t: r.t, all: 1, big: 1, i: -1, to: null }; b.at = S.t; b.open = false; b.sh = Math.max(1, b.sh); ev.push({ e: 'failed', to: b.id }) }
  return null
}
/** A relay does not take away a displayed DEFEND answer or spend the friend's regular turn. */
export const needsGuard = (S) => S.trial?.seq[S.trial.i] === 'd'
export const canDefend = (S) => !S.extra || needsGuard(S) || signOf(S)?.plan.answer === 'defend'
/** DEFEND: half the damage until his next turn and something of his own, which does not come twice in a row */
export function defend(S) {
  const u = unit(S, S.turn), ev = []; if (S.end || S.relay || !canDefend(S) || !u || u.side !== 'us') return null
  const twice = u.lastKey === 'defend'; u.lastKey = 'defend'; u.rep = 1; u.def = true; ev.push({ e: 'use', by: u.id, k: 'defend' }, { e: 'defend', to: u.id })
  if (!twice) { if (u.id === 'knight') brave(u, 1, ev); if (u.id === 'healer') heal(S, null, u, 0.1, ev); if (u.id === 'mage') gain(S, 2, ev) }
  return done(S, u, ev, reply(S, 'd', ev), !!S.extra, !twice && u.id === 'ranger' ? 0.75 : 1)
}
/** he and a friend strike together. good = how well the tap came */
export function duo(S, pal, to = null, good = 0) {
  if (!pals(S).includes(pal)) return null; const u = unit(S, S.turn), q = unit(S, pal), D = duoOf(u.id, pal), list = open(S), ev = [{ e: 'duo', by: u.id, pal, th: D.th }], more = 1 + TRUST * Math.min(3, (S.trust?.[u.id === 'knight' ? pal : u.id] || 0)); let o = list.find((x) => x.id === to) || list[0], broke = null, said = null
  const wall = !D.all && screenOf(S, o); if (wall) { ev.push({ e: 'blocked', by: wall.id, for: o.id }); o = wall }
  S.tie = 0; u.rep = 1; u.lastKey = 'duo'; if (D.el === 'ice') douse(S, ev)
  for (const w of [u, q]) for (const f of D.all ? struck(S) : [o]) { if (f.hp <= 0) continue; const t = w.id === 'mage' || w.id === 'healer' ? 'm' : 'p', x = strike(S, w, f, { m: D.m * more, t, el: D.el, sh: D.sh, all: D.all }, ev, { good, key: 'duo' }); if (x.broke) broke ??= f.id; if (!x.miss && S.trial?.by === f.id) said ??= t; if (f.hp > 0 && D.set && !f.st) { f.st = D.set; ev.push({ e: 'state', to: f.id, s: D.set }) } if (f.hp > 0 && D.late && w === q) { push(S, f, D.late); ev.push({ e: 'late', to: f.id }) } }
  if (D.heal && alive(S, 'us').length) heal(S, null, lowest(alive(S, 'us')), D.heal * more, ev); if (D.mana) gain(S, D.mana, ev); if (D.ward) for (const a of alive(S, 'us')) { a.ward = Math.max(a.ward || 0, Math.round(a.max * D.ward)); ev.push({ e: 'ward', to: a.id }) }
  q.at = Math.max(q.at, S.t) + step(q) * 0.5; const solved = reply(S, said || 'x', ev); return done(S, u, ev, broke ?? solved)
}
/** he lets the next one go first; once a turn */
export function wait(S) {
  const u = unit(S, S.turn); if (!canWait(S)) return null; const l = S.units.filter((q) => q.id !== u.id && q.hp > 0 && !q.gone).sort((a, b) => a.at - b.at)[0]; u.at = Math.max(S.t, l.at) + 1e-4; u.waited = true; return next(S, [{ e: 'wait', by: u.id }])
}
export const canWait = (S) => { const u = unit(S, S.turn); return !!(u && !S.end && !S.relay && !S.extra && u.side === 'us' && !u.waited && S.units.some((q) => q.id !== u.id && q.hp > 0 && !q.gone)) }
/** the line as it would be after a move, for the look before the press. what = a skill, 'defend' or 'wait'. A blow can part a monster in two
 *  in the thought-out copy: the new half does not stand on the field yet, so it is left out (the screen has no picture of it) */
export function preview(S, what, to = null, n = 8) {
  const c = clone(S), id = c.turn, ev = what === 'defend' ? defend(c) : what === 'wait' ? wait(c) : act(c, what, to); if (!ev) return order(S, n); if (c.end) return [id]
  if (c.relay) { c.relay = null; c.turn = null } return [id, ...order(c, n + 6).filter((q) => q === 'fall' || unit(S, q))].slice(0, n)
}
export const sick = (o) => !!(o.poison > 0 || o.bomb || o.scald || o.cold || o.hushed || o.weak || o.curse || o.blind)
const cleanse = (o, ev) => { if (sick(o)) ev.push({ e: 'cured', to: o.id }); o.poison = o.scald = o.weak = o.curse = 0; o.cold = o.hushed = o.blind = false; o.bomb = null; o.lated = false }
const douse = (S, ev) => { for (const q of alive(S, 'us')) if (q.bomb || q.scald) { q.bomb = null; q.scald = 0; ev.push({ e: 'doused', to: q.id }) } }
/** seen through: nothing hidden, and the move after the next is known */
function look2(S, f, ev) { f.seen = true; f.sure = true; if (!f.then) { const q = f.plan ? soon(S, f, f.plan) : mayDo(S, f); const m = q.length ? draw(S, q) : f.plan; f.after = m.i; f.then = m.say } ev.push({ e: 'seen', to: f.id }) }
/** what the friend would do with this opening: the knight says so when the move cannot be stopped */
export const relayTxt = (S, id, f = S.relay && unit(S, S.relay.foe)) => id !== 'knight' || !f ? RELAY[id] : f.halt ? 'มันถูกหยุดอยู่แล้ว ได้ตีอีกเทิร์น' : f.plan?.once && f.firm ? 'ได้ตีอีกเทิร์น แต่หยุดท่านี้ไม่ได้' : RELAY.knight
/** hand the opening to a friend, let all four strike ('fin') or rally ('rally'), keep it as mana ('keep') or let it go (null) */
export function pass(S, id) {
  const r = S.relay, ev = []; if (!r) return null
  if (id === 'fin' || id === 'rally') { if (!r.fin) return null; S.relay = null; S.fin = true; ev.push({ e: 'finish', k: id }); if (id === 'rally') for (const q of alive(S, 'us')) heal(S, null, q, FINISH.heal, ev); else for (const q of alive(S, 'us')) for (const f of open(S)) strike(S, q, f, { m: FINISH.m, all: 1, t: q.id === 'mage' || q.id === 'healer' ? 'm' : 'p', pure: 1 }, ev, { quiet: true, noShield: true }); return over(S, ev) ? ev : next(S, ev) }
  if (id === 'keep') { S.relay = null; gain(S, KEEP, ev); return next(S, ev) }
  const u = id && !r.only && alive(S, 'us').find((q) => q.id === id && q.id !== r.from); if (id && !u) return null; S.relay = null; if (!u) return next(S, ev)
  const f = unit(S, r.foe), txt = relayTxt(S, u.id, f); S.turn = u.id; S.extra = { x: u.id === 'mage' ? 1.6 : 1, foe: f.id }; ev.push({ e: 'pass', to: u.id, foe: f.id, txt }); tie(S, ev)
  if (u.id === 'knight' && !f.halt) { stop(f, ev); answerSign(S, ev, true) }
  if (u.id === 'healer') { for (const q of alive(S, 'us')) heal(S, null, q, 0.12, ev); gain(S, 1, ev) }
  if (u.id === 'ranger') for (const q of alive(S, 'foe')) if (q.id !== f.id && q.shMax && !q.open) { q.sh = Math.max(1, q.sh - 2); ev.push({ e: 'shield', to: q.id, n: 2, left: q.sh }) }
  showSign(S, u)
  return ev
}

/** whom the next move of a monster falls on, as things stand now (the one it wanted may lie on the ground) */
export const aimOf = (S, u) => { const p = u.plan, us = alive(S, 'us'); return u.halt || !p || !us.length ? [] : p.all ? us.map((q) => q.id) : p.to ? [(us.find((q) => q.id === p.to) || lowest(us))?.id].filter(Boolean) : [] }
/** a monster acts. good = how well the four braced: 0, 1 GOOD, 2 PERFECT */
export function foeTurn(S, good = false) {
  const u = unit(S, S.turn), ev = []; if (!u || u.side !== 'foe') return null
  breakPair(S)
  let p = u.plan; u.acts++
  if (u.kind === 'normal') {
    if (p.sig || p.substitute) u.ready = u.acts + COOLDOWN
    const empty = p.k === 'mend' ? !alive(S, 'foe').some((q) => q.hp < q.max) : p.k === 'mana' ? !S.mana || (p.keep && u.loot) : p.k === 'steal' ? u.bagged || u.helper || !S.mana : p.k === 'copy' ? !u.lastT || u.ape : false
    if (empty) p = { ...plainHit(p), to: p.to || alive(S, 'us')[0]?.id }
  }
  u.dl = Math.max(0, u.dl - 1); u.shut = u.bark = u.glass = u.air = u.screen = u.under = false; u.slip = u.pas === 'dodge'; if (u.aura) { u.aura = false; u.sh = Math.min(u.sh, u.shMax) } if (u.pas === 'thick' && !u.open && u.sh < u.shMax && u.acts > 1) { u.sh++; ev.push({ e: 'regrow', to: u.id }) } let fresh = false
  if (u.trap) { u.trap = false; const f = unit(S, 'ranger'); ev.push({ e: 'sprung', to: u.id }); fresh = strike(S, f, u, { m: 1.2, t: 'p' }, ev, { quiet: true }).broke; if (fresh && u.hp > 0 && !u.halt) stop(u, ev) }
  if (u.st === 'burn' && u.hp > 0) { const n = Math.max(1, Math.round(u.max * (u.kind === 'normal' ? 0.05 : 0.018))); u.hp = Math.max(0, u.hp - n); ev.push({ e: 'burn', to: u.id, n }); if (!u.hp) fell(S, u, ev, { t: 'm', el: 'fire' }) }
  if (ev.some((x) => x.e === 'halt' || x.e === 'down')) answerSign(S, ev, true)
  if (u.rooted && !u.dry && !u.open && u.hp > 0 && u.st !== 'burn') { const n = Math.round(u.max * (alive(S, 'foe').some((q) => q.helper) ? 0.05 : 0.03)); u.hp = Math.min(u.max, u.hp + n); ev.push({ e: 'heal', to: u.id, n }) }
  if (u.hp > 0 && u.halt) { u.halt = false; ev.push({ e: 'halted', to: u.id }) } else if (u.hp > 0) {
    ev.push({ e: 'foe', by: u.id, k: p.k, say: p.say, to: p.to, all: p.all, big: p.big }); u.last = p.i; if (u.taunt) u.taunt--; if (p.once) u.firm = false; if (p.once) u.did = [...(u.did || []), p.i]
    const soft = reads(S, u) ? 0.7 : 1 // the stance that answers him
    const blow = (to0) => {
      if (u.hp <= 0) return
      let to = to0, k = 1; const h = unit(S, 'knight'); if (!p.all && h?.hp > 0 && h.cover === to0.id) { to = h; k = 0.5; ev.push({ e: 'covered', by: h.id, for: to0.id }) }
      const guard = Math.min(k, to.ripo ? 0.5 : 1, to.def && !p.pure ? 0.5 : 1, 1 - (to.blessed || 0)) // the best of what protects him, never one on top of the other
      const n0 = Math.max(1, Math.round(u.atk * (p.m + (p.tandem || 0) / (p.all ? alive(S, 'us').length : 1)) * guard * soft * (p.t === 'm' ? to.dm : to.dp) * (stanceIn[S.stance] || 1) * (S.victim?.id === to0.id && u.kind === 'normal' ? 1.4 : 1) * (u.charged ? 2 : 1) * BRACE[+good || 0] * (0.94 + 0.12 * rnd(S)))), n = wound(S, to, n0, ev, { from: u.id, good, t: p.t })
      if (to.icy) { if (!p.all && p.t === 'p' && !u.st) { u.st = 'chill'; ev.push({ e: 'state', to: u.id, s: 'chill' }) } if (!to.ward) to.icy = false }
      if (p.poison && to.hp > 0 && n > 0) { to.poison = 3; ev.push({ e: 'poisoned', to: to.id }) } ail(S, to, p, ev); if (p.late && to.hp > 0) delay(S, to, p.want === 'poison' && to.poison > 0 ? p.late * 1.8 : p.late, ev)
      if (p.drain && n) { const g = Math.min(u.max - u.hp, Math.round(n * p.drain)); u.hp += g; if (g) ev.push({ e: 'heal', to: u.id, n: g }) }
      if (to.hp > 0 && to.ripo && u.hp > 0) strike(S, to, u, { m: 1.8, t: 'p' }, ev, { quiet: true, noShield: u.open })
    }
    const us = alive(S, 'us'); let aim = unit(S, aimOf(S, u)[0])
    if (p.k === 'hit' || p.k === 'pack') { if (p.all) us.forEach(blow); else for (let i = 0; i < (p.n || 1); i++) { if (!aim || aim.hp <= 0) aim = alive(S, 'us').length ? lowest(alive(S, 'us')) : null; if (aim && u.hp > 0) blow(aim) } u.charged = false }
    else if (p.m && (p.answer || p.withHit) && aim) blow(aim)
    // A riposte can fell the caller during its blow. No healing, theft or other effect follows it.
    if (u.hp <= 0) return finishFoe(S, u, ev, fresh)
    if (p.next && u.kind === 'normal') u.next = { ...p.next, locked: p.to }
    if (p.k === 'watch') ev.push({ e: 'watch', by: u.id })
    else if (p.k === 'fly') { u.air = true; ev.push({ e: 'fly', by: u.id }) }
    else if (p.k === 'mirror') { u.glass = true; ev.push({ e: 'mirror', by: u.id }) }
    else if (p.k === 'screen') { u.screen = true; ev.push({ e: 'screen', by: u.id }) }
    else if (p.k === 'gather') { u.charged = true; ev.push({ e: 'gather', by: u.id }) }
    else if (p.k === 'dig' || p.k === 'charge') { u.next ||= p.next; if (p.k === 'dig') u.under = true; ev.push({ e: p.k, by: u.id }) }
    else if (p.k === 'swap') { if (p.cracked) u.wp = u.wm = true; else if (u.wp === u.wm) { u.wp = true; u.wm = false } else { u.wp = !u.wp; u.wm = !u.wm } ev.push({ e: 'swap', by: u.id, t: u.wp ? 'p' : 'm' }) }
    else if (p.k === 'shell') { const l = alive(S, 'foe').filter((q) => q.id !== u.id && !q.open).sort((a, b) => a.sh - b.sh), q = (p.to0 === 'mate' && l[0]) || u; if (!q.open && q.shMax) q.sh = Math.min(q.shMax + 2, q.sh + (p.cracked ? 1 : 2)); ev.push({ e: 'shell', by: u.id, to: q.id }) }
    else if (p.k === 'link') { if (aim) { u.link = aim.id; ev.push({ e: 'linked', by: u.id, to: aim.id }) } }
    else if (p.k === 'signal') { fitSignal(S, p); S.trial = { by: u.id, move: p.i, seq: p.seq, i: 0, left: COMMANDS, m: p.m, t: p.t, say: p.say }; ev.push({ e: 'signal', by: u.id, seq: p.seq }) }
    else if (p.k === 'guard') { u.shut = true; if (!u.open) u.sh = Math.min(u.shMax + 1, u.sh + 1); ev.push({ e: 'shut', to: u.id }) }
    else if (p.k === 'mana') { const n = Math.min(S.mana, p.take); gain(S, -n, ev); if (p.keep) u.loot = (u.loot || 0) + n; ev.push({ e: 'drain', by: u.id, n }) }
    else if (p.k === 'bark') { u.bark = true; ev.push({ e: 'shut', to: u.id }) }
    else if (p.k === 'horn') { u.horn = true; ev.push({ e: 'shut', to: u.id }) }
    else if (p.k === 'copy') { u.ape = u.lastT || 'p'; ev.push({ e: 'copy', by: u.id, t: u.ape }) }
    else if (p.k === 'bomb') { const q = aim; if (q) { q.bomb = { n: 3, m: u.atk * p.x }; ev.push({ e: 'bomb', to: q.id }) } }
    else if (p.k === 'name') { if (aim) { S.victim = { id: aim.id, n: 3 }; ev.push({ e: 'named', to: aim.id }) } }
    else if (p.k === 'steal') { u.bagged = true; ev.push({ e: 'steal', by: u.id }) }
    else if (p.k === 'flee') { u.gone = true; ev.push({ e: 'flee', by: u.id }) }
    else if (p.k === 'mend') { const w = lowest(alive(S, 'foe')), n = Math.min(w.max - w.hp, Math.round(w.max * p.v)); w.hp += n; ev.push({ e: 'heal', to: w.id, n }) }
    else if (p.k === 'rush') { for (const o of alive(S, 'foe')) if (o.id !== u.id) o.at = Math.max(S.t, o.at - step(o) * 0.4); ev.push({ e: 'rush', by: u.id }) }
    else if (p.k === 'root') { u.rooted = true; if (!p.cracked) u.sh = u.shMax; ev.push({ e: 'root', to: u.id }) }
    else if (p.k === 'call') for (const id of p.call) { if (alive(S, 'foe').length >= 3) break; const o = { ...foe(id, S.units.length, 3, S.them * (u.kind === 'boss' ? 0.3 : 0.5)), helper: true, slot: place(S) }; if (broken(u, 'crown') && id === 'slime_g') o.sh = o.shMax = 0; o.seen = sight(S, o); o.at = S.t + step(o) * 0.8; S.units.push(o); plan(S, o); ev.push({ e: 'call', id: o.id, n: alive(S, 'foe').indexOf(o) }) }
  }
  return finishFoe(S, u, ev, fresh)
}
function finishFoe(S, u, ev, fresh) {
  if (S.victim && u.kind === 'normal' && !--S.victim.n) S.victim = null
  if (u.open && !fresh && u.hp > 0) { u.open = false; u.sh = u.shMax; ev.push({ e: 'up', to: u.id }) }
  if (!u.gone && u.hp > 0) { u.at = S.t + step(u); if (alive(S, 'us').length) plan(S, u) }
  S.extra = null; return next(S, ev)
}

/* ---------- things from the bag: two a fight, on a member's own turn, without losing it ---------- */
export const ITEM_MAX = 2
export function item(S, id, to = null) {
  const ev = [], u = unit(S, S.turn); if (S.end || S.relay || !u || u.side !== 'us' || S.items >= ITEM_MAX) return null
  const us = alive(S, 'us'), o = unit(S, to)
  if (id === 'trap') { const f = o?.side === 'foe' && o.hp > 0 ? o : null; if (!f) return null; push(S, f, 0.9); ev.push({ e: 'late', to: f.id }) }
  else if (id === 'plate') { const f = o?.side === 'us' && o.hp > 0 ? o : u; f.ward = Math.max(f.ward || 0, Math.round(f.max * 0.25)); ev.push({ e: 'ward', to: f.id }) }
  else if (id === 'mist') { if (us.every((q) => q.hp >= q.max)) return null; us.forEach((q) => { mends(q, 0.2); heal(S, null, q, 0.2, ev) }) }
  else if (id === 'bandage') { const f = o?.side === 'us' && o.hp > 0 ? o : worst(us); if (f.hp >= f.max) return null; mends(f, 0.35); heal(S, null, f, 0.35, ev) }
  else if (id === 'antidote') { if (!us.some(sick)) return null; us.forEach((q) => cleanse(q, ev)) }
  else if (id === 'soup') { if (!us.some((q) => q.cold || q.hp < q.max)) return null; for (const q of us) if (q.cold) { q.cold = false; ev.push({ e: 'cured', to: q.id }) } us.forEach((q) => { mends(q, 0.2); heal(S, null, q, 0.2, ev) }) }
  else if (id === 'lure') { const l = alive(S, 'foe').filter((f) => f.under || f.air || f.screen); if (!l.length) return null; for (const f of l) { f.under = f.air = f.screen = false; ev.push({ e: 'lit', to: f.id }) } }
  else if (id === 'frostoil' || id === 'fireoil') { const f = o?.side === 'us' && o.hp > 0 ? o : u, el = id === 'fireoil' ? 'fire' : 'ice'; f.oil = { el, n: 3 }; ev.push({ e: 'oil', to: f.id, el }) }
  else if (id === 'tonic') { if (S.mana >= MANA.max) return null; gain(S, 3, ev) }
  else if (id === 'smoke') { const hot = alive(S, 'foe').filter((f) => f.plan && !f.halt && !f.plan.soft && (f.plan.m || f.plan.k === 'bomb')); if (!hot.length) return null; for (const f of hot) f.plan = { ...f.plan, soft: 1, ...(f.plan.m ? { m: f.plan.m * 0.5 } : {}), ...(f.plan.k === 'bomb' ? { x: f.plan.x * 0.5 } : {}), say: `${f.plan.say} (เบาลง)` }; ev.push({ e: 'smoke' }) }
  else if (id === 'potion') { const d = S.units.filter((q) => q.side === 'us' && q.hp <= 0)[0]; if (d) { mends(d, 0.6); d.hp = Math.min(top(d), Math.round(d.max * 0.5)); d.at = S.t + step(d) * 0.5; d.waited = false; ev.push({ e: 'rise', to: d.id }) } else { const f = worst(us); if (f.hp >= f.max) return null; mends(f, 0.6); heal(S, null, f, 0.6, ev) } }
  else return null
  answerSign(S, ev, true); showSign(S, u)
  S.items++; ev.unshift({ e: 'item', id, to }); return ev
}
/** another stance, once a fight, free */
export function setStance(S, id) {
  if (S.end || !S.swaps || S.stance === id || !STANCE_BY_ID[id]) return false
  S.swaps--; S.stance = id
  const u = unit(S, S.turn)
  if (u?.side === 'us') showSign(S, u)
  return true
}
/** what is left of each member after the fight: [HP (a fallen one gets up with a tenth), wound he carries, blows he took], shares of his whole bar */
export const left = (S) => Object.fromEntries(S.units.filter((u) => u.side === 'us').map((u) => [u.id, [u.hp > 0 ? Math.max(0.01, +(u.hp / u.max).toFixed(3)) : 0.1, u.wd, +u.took.toFixed(3)]]))
/** three times as strong and unseen: the whole pack falls to one stroke */
export const outclassed = (power, foes, fx) => foes.every((id) => { const m = MON_BY_ID[id], q = strength(power, m, fx); return m.kind === 'normal' && q.us >= q.them * 3 })
