/**
 * What the monsters of the walking hunt do in a fight (owner 30 Dec 2026: turn by turn, deep, on the systems that exist).
 * Every move is announced one turn ahead. A move: m damage (1 = a plain hit), t 'p' steel or 'm' magic, all = everybody, n hits, slow = comes later (share of a turn),
 * say = what the badge tells. `when` may refuse a move. Personalities, weak sides and shields come from MON_STATS (lib/combatStats.js).
 */
import { MON_BY_ID } from '../farmData'
import { MON_ARCH } from '../combatStats'
import { WORLD } from './monsWorld'
const hit = (say, x = {}) => ({ k: 'hit', say, m: 1, t: 'p', w: 3, ...x })
/** by personality: for every monster that has no list of its own (later lands) */
export const BY_ARCH = {
  B: [hit('โจมตี'), hit('ฟาดแรง', { m: 1.7, slow: 0.35, w: 1, big: 1 })],
  S: [hit('โจมตี'), hit('โจมตีสองครั้ง', { m: 0.62, n: 2, w: 2 })],
  R: [hit('โจมตี', { m: 1.15 }), hit('ทุ่มสุดแรง', { m: 2, slow: 0.4, w: 2, big: 1 })],
  T: [hit('กระแทก'), { k: 'guard', say: 'ตั้งรับ', w: 2 }],
  C: [hit('ร่ายเวท', { t: 'm', m: 1.1 }), hit('เวทใส่ทุกคน', { t: 'm', m: 0.62, all: 1, w: 2 })],
  P: [hit('ดูดพลัง', { t: 'm', m: 0.9, drain: 0.8 }), hit('เวทเย็น', { t: 'm', late: 0.3, m: 0.8, w: 2 })],
  X: [hit('พ่นพิษ', { t: 'm', m: 0.75, poison: 1 }), hit('โจมตี')],
  E: [hit('โจมตีลอบ', { weakest: 1 }), { k: 'mana', say: 'แย่งมานา 1', take: 1, w: 1 }],
  G: [hit('ทุบ', { m: 1.8, slow: 0.4, big: 1 }), { k: 'guard', say: 'ตั้งรับ', w: 1 }],
  H: [hit('ชน', { m: 1.1 }), hit('พุ่งชน', { m: 1.8, slow: 0.35, w: 1, big: 1 })],
}
/** sig = the move that is only his · frail = undone when his shield breaks · want = whom he looks for · keep = he holds what he took until his shield breaks */
export const MOVES = {
  // a second wolf bites the one the first has chosen
  wolf: [hit('กัด', { w: 2 }), hit('ขย้ำประสาน', { k: 'pack', m: 1.5, w: 4, sig: 1, when: (S, u) => S.units.some((o) => o.mon === 'wolf' && o.id !== u.id && o.hp > 0) })],
  spider: [hit('เขี้ยวพิษ', { m: 0.75, poison: 1, w: 3 }), hit('ใยมรณะ', { m: 0.55, late: 0.4, want: 'poison', w: 3, sig: 1 })],
  treant: [hit('ฟาดกิ่ง', { m: 1.9, slow: 0.4, big: 1, w: 3 }), { k: 'bark', say: 'เปลือกสะท้อน', w: 3, sig: 1 }],
  owlbear: [hit('ตะปบ', { m: 1.2 }), hit('คลั่งเลือด ตีสามครั้ง', { m: 0.72, n: 3, slow: 0.3, big: 1, w: 6, sig: 1, when: (S, u) => u.hp < u.max * 0.5 })],
  goblin: [hit('แทงลอบ', { weakest: 1, w: 2 }), { k: 'steal', say: 'มือไว ฉกแล้วเตรียมเผ่น', w: 3, sig: 1, when: (S, u) => !u.bagged && u.acts > 0 }, { k: 'flee', say: 'กำลังจะหนีไปกับของ', w: 99, slow: 0.3, when: (S, u) => u.bagged }],
  fox_fire: [hit('ลูกไฟ', { t: 'm', m: 1.1 }), hit('ไฟล้อมวง', { t: 'm', m: 0.6, all: 1, w: 2 }), { k: 'bomb', say: 'ไฟล่อหลอก', x: 2.1, w: 3, sig: 1, when: (S) => !S.units.some((q) => q.bomb) }],
  beetle: [hit('ชนด้วยเขา', { m: 1.8, slow: 0.35, big: 1, w: 3 }), hit('หนีบ'), { k: 'horn', say: 'ตั้งเขารับ', w: 3, sig: 1, when: (S, u) => !u.horn }],
  bat: [hit('ดูดเลือดดำ', { m: 0.85, drain: 1, w: 4, sig: 1 }), hit('โฉบสองครั้ง', { m: 0.55, n: 2, w: 2 })],
  deer: [hit('ขวิด', { m: 1.1 }), { k: 'rush', say: 'เสียงนำฝูง', w: 3, sig: 1, frail: 1, when: (S, u) => S.units.some((o) => o.side === 'foe' && o.id !== u.id && o.hp > 0) }],
  mushroom_p: [hit('พ่นสปอร์ใส่ทุกคน', { t: 'm', m: 0.35, all: 1, poison: 1, w: 3 }), hit('กระแทกหมวก')],
  monkey: [hit('ขว้างผลไม้', { w: 4 }), { k: 'copy', say: 'เลียนแบบ', w: 3, sig: 1, when: (S, u) => !!u.lastT && !u.ape }, { k: 'mana', say: 'แย่งมานา 1', take: 1, w: 1 }],
  raccoon: [hit('ข่วน', { w: 3 }), { k: 'mana', say: 'ซ่อนมานา 2', take: 2, keep: 1, w: 3, sig: 1, when: (S, u) => !u.loot && S.mana > 0 }],
  pixie: [hit('ผงหลับ ทำให้ช้า', { t: 'm', m: 0.5, late: 0.4 }), { k: 'mend', say: 'สายใยชีวิต', v: 0.25, w: 5, sig: 1, frail: 1, when: (S) => S.units.some((o) => o.side === 'foe' && o.hp > 0 && o.hp < o.max * 0.65) }],
  // the elite: names a victim for his men, strikes from the dark, calls one of them once
  bandit: [hit('ลอบแทง', { m: 1.5, weakest: 1, w: 3 }), hit('กวาดมีดใส่ทุกคน', { m: 0.7, all: 1, w: 2 }), { k: 'name', say: 'ชี้เป้าสังหาร', w: 4, sig: 1, when: (S) => !S.victim && S.units.some((o) => o.helper && o.hp > 0) }, { k: 'guard', say: 'หลบในควัน', w: 1, when: (S, u) => u.acts > 1 }, { k: 'call', say: 'เป่าปากเรียกลูกน้อง', call: ['goblin'], w: 99, once: 1, when: (S, u) => u.hp < u.max * 0.7 }],
  // the boss: roots, one great blow, leaves for all; under 60% he takes root, steel no longer bites, and stumps help him heal
  ent: [hit('รากรัด ทำให้ช้า', { m: 0.8, late: 0.45, w: 2 }), hit('กิ่งยักษ์ฟาด', { m: 2.4, slow: 0.45, big: 1, w: 2 }), hit('พายุใบไม้ใส่ทุกคน', { t: 'm', m: 0.72, all: 1, w: 2 }), { k: 'root', say: 'รากหัวใจป่า', w: 99, once: 1, sig: 1, when: (S, u) => u.hp < u.max * 0.6 }, { k: 'call', say: 'ปลุกตอไม้ขึ้นมา', call: ['treant', 'treant'], w: 99, once: 1, when: (S, u) => u.hp < u.max * 0.5 }],
}
/* ---------- the words a condition may use (monsWorld.js) ---------- */
const mates = (S, u) => S.units.filter((o) => o.side === 'foe' && o.id !== u.id && o.hp > 0 && !o.gone), ours = (S) => S.units.filter((q) => q.side === 'us' && q.hp > 0)
/** one of ours suffers from this */
export const has = (q, s) => (s === 'late' ? !!q.lated : s === 'courage' ? q.courage > 0 : !!q[s])
/** how many changes of phase it has been through */
export const phaseOf = (u) => (u.did || []).filter((i) => MOVES[u.mon]?.[i]?.w >= 99).length
const NUM = { acts: (S, u) => u.acts, shield: (S, u) => (u.open ? 0 : u.sh), mana: (S) => S.mana, foes: (S, u) => mates(S, u).length + 1, hp: (S, u) => u.hp / u.max, mateHp: (S, u) => Math.min(1, ...mates(S, u).map((o) => o.hp / o.max)), heroCourage: (S) => ours(S).find((q) => q.id === 'knight')?.courage || 0 }
const WORD = {
  shield: (S, u) => u.sh > 0 && !u.open, alone: (S, u) => !mates(S, u).length, mates: (S, u) => mates(S, u).length > 0, bagged: (S, u) => !!u.bagged, loot: (S, u) => !!u.loot, noLoot: (S, u) => !u.loot, gathered: (S, u) => !!u.charged, horn: (S, u) => !!u.horn, ape: (S, u) => !!u.ape, linked: (S, u) => !!u.link, open: (S, u) => !!u.open, lastT: (S, u) => !!u.lastT,
  trialActive: (S) => !!S.trial, victim: (S) => !!S.victim, hurtMate: (S, u) => mates(S, u).some((o) => o.hp < o.max * 0.65), notCharging: (S, u) => !u.next, phase2: (S, u) => phaseOf(u) >= 1, phase3: (S, u) => phaseOf(u) >= 2, every3: (S, u) => u.acts % 3 === 2, nextIsThird: (S, u) => u.acts % 3 === 1,
}
const OPS = { '<': (a, b) => a < b, '>': (a, b) => a > b, '>=': (a, b) => a >= b, '==': (a, b) => a === b }
function word(t) {
  if (t[0] === '!') { const f = word(t.slice(1)); return (S, u) => !f(S, u) }
  const n = /^(\w+)(>=|==|<|>)([\d.]+)$/.exec(t); if (n) return (S, u) => OPS[n[2]](NUM[n[1]](S, u), +n[3])
  if (WORD[t]) return WORD[t]; const h = /^(has|no)([A-Z]\w+)$/.exec(t); if (h) { const s = h[2].toLowerCase(); return (S) => ours(S).some((q) => has(q, s)) === (h[1] === 'has') }
  throw new Error(`monsWorld: ${t}`)
}
export const whenOf = (text) => { const l = text.split('&&').map(word); return (S, u) => l.every((f) => f(S, u)) }
for (const [id, m] of Object.entries(WORLD)) MOVES[id] = m.m.map(({ if: c, ...q }) => (c ? { ...q, when: whenOf(c) } : q))
/** the element of Pyre that hurts a monster of the forest, and the one it resists; the others are in monsWorld.js */
const EL = { wolf: ['fire', null], spider: ['fire', null], treant: ['fire', 'bolt'], owlbear: ['bolt', null], goblin: ['bolt', null], fox_fire: ['ice', 'fire'], beetle: ['bolt', null], bat: ['bolt', null], deer: ['ice', null], mushroom_p: ['fire', 'ice'], monkey: ['ice', null], raccoon: ['bolt', null], pixie: ['fire', null], bandit: ['bolt', null], ent: ['fire', 'bolt'] }
export const elOf = (id) => (WORLD[id] ? [WORLD[id].el, WORLD[id].res] : EL[id] || [null, null])
/** what a monster does by itself: spore = bursts into poison if it falls with a shield left · split = falls into two at half life · rise:magic, rise:fire = gets up once unless the last blow was of that kind · ember = blows up when it dies unless frozen · dodge = the first single blow of a round misses unless it is snared, chilled or open · thick = a shield grows back every turn */
export const passiveOf = (id) => (id === 'mushroom_p' ? 'spore' : WORLD[id]?.p || null)
export const PASSIVE_TH = { spore: 'ล้มตอนมีโล่ พิษแตกทั้งทีม', split: 'HP ครึ่งหนึ่งแล้วแตกเป็นสองตัว', 'rise:magic': 'ลุกได้อีกครั้ง ถ้าไม่ปิดด้วยเวท', 'rise:fire': 'ลุกได้อีกครั้ง ถ้าไม่ปิดด้วยไฟ', ember: 'ระเบิดตอนตาย ถ้าไม่ถูกแช่แข็ง', dodge: 'หลบทีแรกของรอบ ถ้าไม่ติดบ่วงหรือหนาว', thick: 'โล่งอกคืนทีละ 1 ทุกเทิร์น' }
/** how a monster chooses whom it hits, see points() in fight.js */
export const BRAINS = {
  beast: { th: 'สัตว์ร้าย', txt: 'กัดคนที่ตีมันล่าสุด' }, pack: { th: 'ฝูง', txt: 'รุมเป้าเดียวกัน' }, sly: { th: 'เจ้าเล่ห์', txt: 'เล็งคนเจ็บและคนที่เพิ่งรักษา' }, chief: { th: 'ผู้บัญชาการ', txt: 'เล็งคนที่ทุบโล่และคนที่ใช้ท่าซ้ำ' },
}
const BRAIN = { wolf: 'pack', deer: 'pack', bat: 'beast', monkey: 'sly', raccoon: 'sly', goblin: 'sly', fox_fire: 'sly', spider: 'sly', pixie: 'pack', mushroom_p: 'beast', bandit: 'chief', ent: 'chief' }, BY = { B: 'beast', S: 'pack', R: 'beast', T: 'beast', C: 'sly', P: 'pack', X: 'sly', E: 'sly', G: 'beast', H: 'pack' }
export const brainOf = (id) => WORLD[id]?.b || BRAIN[id] || (MON_BY_ID[id]?.kind === 'boss' ? 'chief' : BY[MON_ARCH[id]] || 'beast')
/** how to answer the move that is only his */
export const TIPS = {
  wolf: 'ขย้ำประสาน: ตัวที่สองกัดคนเดิมแรงขึ้น ให้ฮีโร่ยืนขวาง', spider: 'ใยมรณะ: คนติดพิษโดนแล้วช้ามาก ล้างพิษก่อน', treant: 'เปลือกสะท้อน: ตีด้วยดาบหรือธนูแล้วเจ็บเอง ใช้เวทแทน', owlbear: 'HP ต่ำกว่าครึ่งแล้วคลั่ง เก็บท่าทุบโล่ไว้',
  goblin: 'มือไว: ฉกแล้วหนีเทิร์นหน้า รีบล้มหรือใช้ศรตัดบท', fox_fire: 'ไฟล่อหลอก: ระเบิดหลังเราเล่น 3 ครั้ง ใช้น้ำแข็งดับ ล้าง หรือป้องกัน', beetle: 'ตั้งเขารับ: ทีแรกแทบไม่เข้า เปิดด้วยโจมตีธรรมดา', bat: 'ดูดเลือดดำ: ฟื้นเท่าที่ทำเราเจ็บ ใส่เกราะไว้มันจะไม่ฟื้น',
  deer: 'เสียงนำฝูง: เร่งเพื่อนทั้งฝูง ทุบโล่ก่อนมันร้อง', mushroom_p: 'สปอร์แตก: ล้มตอนยังมีโล่จะพ่นพิษทั้งทีม ทุบโล่ก่อน', monkey: 'เลียนแบบ: ต้านดาบหรือเวทแบบที่โดนล่าสุด สลับแบบตี', raccoon: 'ซ่อนมานา: ทุบโล่แตกแล้วได้คืน', pixie: 'สายใยชีวิต: รักษาเพื่อน 25% ทุบโล่ให้แตกหรือใช้ศรตัดบท',
  bandit: 'ชี้เป้าสังหาร: ลูกน้องตีคนนั้นแรงขึ้น 40% รับแทนหรือล้มลูกน้องก่อน', ent: 'รากหัวใจป่า: ดาบเข้าน้อยและฟื้นตัว ใช้ไฟ ล้มตอไม้ หรือทุบโล่ให้แตก',
}
for (const [id, m] of Object.entries(WORLD)) TIPS[id] = m.tip
export const movesOf = (id) => MOVES[id]

/** A single sign for both friends. Either can be interrupted. Each pair lives together in a real pack. */
export const PAIRS = [
  ['rabbit', 'bee', 'เขากับเหล็กใน'], ['bat_g', 'cave_bat', 'ปีกไขว้'], ['frog', 'leech', 'พิษริมบึง'],
  ['tumble', 'cactus', 'หนามกลิ้ง'], ['snowman', 'ice_imp', 'ป้อมหิมะ'], ['ember', 'imp', 'ถ่านติดไฟ'],
]
export const STAMP = 3, ANSWER = {
  defend: ['กัน', 'กด DEFEND', 28], shield: ['ทุบโล่', 'ใช้ทุบโล่หรือตีจนโล่แตก', 0],
  p: ['ดาบ', 'ตีด้วยดาบหรือธนู', 4], m: ['เวท', 'ตีด้วยเวท', 10], el: ['ธาตุ', 'ตีด้วยธาตุไหนก็ได้', 11],
  heal: ['รักษา', 'ใช้ท่าหรือของฟื้น HP', 30], finish: ['ปิดงาน', 'ล้มตัวที่มีป้าย', 18],
}
const main = (m) => {
  if (['shell', 'rush', 'name', 'gather', 'screen', 'mend', 'call'].includes(m.k)) return 'shield'
  if (['bark', 'fly', 'horn'].includes(m.k)) return 'm'
  if (['mirror', 'mana', 'copy', 'swap', 'link'].includes(m.k)) return 'p'
  if (['dig', 'bomb'].includes(m.k) || m.cold || m.scald) return 'el'
  if (m.curse || m.poison || m.drain) return 'heal'
  return 'defend'
}
// After the sign lands the player needs the remedy for the active effect.
export const HELD = { ...TIPS }, SIGN = {}
const followUp = { screen: 'กระแทกจากแนวหน้า', fly: 'โฉบลงจิก', gather: 'ปล่อยแรงสะสม' }
for (const [id, moves] of Object.entries(MOVES)) if (MON_BY_ID[id]?.kind === 'normal') {
  const sig = moves.find((m) => m.sig) || moves[0]
  sig.sig = 1; sig.answer = main(sig); SIGN[id] = sig
  TIPS[id] = `${sig.say} · ${ANSWER[sig.answer][1]} ถ้าป้ายเปลี่ยนให้ทำตามป้าย`
  // The damage budget is per action. A two-turn move reserves a plain hit for its second turn.
  for (const m of moves) {
    if (followUp[m.k]) m.next = hit(followUp[m.k], { big: 1 })
    if (!m.sig) continue
    const setup = !!m.next, extra = m.poison || m.scald || m.drain || m.k === 'mend' || m.k === 'link' || m.k === 'call'
    m.value = m.all ? 1.8 : 1.5
    if (m.k === 'bomb') { m.x = m.value; continue }
    if (setup) {
      m.next = { ...m.next, m: m.k === 'gather' ? 1 : 1.6, slow: 0 }
      m.m = m.k === 'gather' ? 0.5 : 0.9
    } else m.m = (m.value - (extra ? 0.35 : 0)) / (m.n || 1)
    m.t ||= 'p'; m.slow = 0
  }
}
