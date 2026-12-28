/**
 * ดันเจี้ยนลงลึก — one swipe, one step. Foes show the red squares they will strike after your next step: walk out, kill first, or lure one
 * into another's blow. The stairs open when the floor is quiet. A relic out of three on every floor; at a camp you may go home with
 * all the treasure, whoever falls keeps half. Every weapon brings two skills that cost energy (a kill gives 2, every fourth step 1);
 * rooms differ in size, altars and traders stand in some, and the last floor of a stage is the den of the land's own boss.
 * Round three (owner 26 Dec 2026): crates and jars to break, a locked chest whose key one of the foes carries, diggers that come up where he
 * stands, floors that crack and fall, moving belts, a fire to rest at on every third floor.
 * Round four (27 Dec 2026): a ghost is shy, it stands still and hides its face while he looks at it and comes two squares a step behind his back;
 * two gates in a room lead to each other.
 * Big round (28 Dec 2026): a crate is kicked, not only broken. It slides on until something stops it: a foe is struck, a hole is filled, a wall holds it and it
 * stands there as cover, against which arrows and charges break.
 */
import { DT, clamp, seedOf, rnd, int, pick, emit } from './kit.js'
import { outfit, offerNow } from './outfit.js'

/** rooms: width, height. The first floors keep the plain one */
export const ROOMS = { hall: [7, 8], cell: [5, 7], long: [6, 10], wide: [8, 8], pit: [7, 9] }
export const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
export const KIND = {
  slime: { hp: 2, dmg: 1, gold: 8, pat: 'near' }, bat: { hp: 1, dmg: 1, gold: 8, pat: 'near', fast: true }, archer: { hp: 2, dmg: 1, gold: 14, pat: 'line' }, bomb: { hp: 2, dmg: 1, gold: 12, pat: 'burst' },
  shield: { hp: 2, dmg: 1, gold: 18, pat: 'near' }, charge: { hp: 3, dmg: 2, gold: 20, pat: 'charge' }, ghost: { hp: 2, dmg: 1, gold: 18, pat: 'near' }, caller: { hp: 3, dmg: 1, gold: 26, pat: 'call' },
  digger: { hp: 2, dmg: 1, gold: 20, pat: 'dig' },
  golem: { hp: 4, dmg: 2, gold: 20, pat: 'wide' }, mage: { hp: 2, dmg: 1, gold: 18, pat: 'cross' }, boss: { hp: 8, dmg: 1, gold: 120, pat: 'boss' },
}
/** two skills for every weapon. dir: swipe where to; without it the skill goes off at once */
export const SKILL = {
  dash: { th: 'Dash', d: 'ทะลุทุกตัวในแนวเดียว', e: '💨', cost: 6, dir: 1 }, whirl: { th: 'Whirl', d: 'โดนทั้ง 8 ช่องรอบเรา', e: '🌀', cost: 5 },
  hurl: { th: 'Spear Throw', d: 'แทงทุกตัวในแนว ไม่ต้องขยับ', e: '🗡️', cost: 5, dir: 1 }, vault: { th: 'Vault', d: 'กระโดดข้าม 1 ช่อง แล้วแทงตัวที่ข้าม', e: '🦅', cost: 4, dir: 1 },
  slam: { th: 'Slam', d: 'รอบตัวเจ็บและมึน 2 ก้าว', e: '🔨', cost: 5 }, shove: { th: 'Shove', d: 'ดันปลิวไปจนชน ยิ่งไกลยิ่งเจ็บ', e: 'hb_exercise', cost: 4, dir: 1 },
  blink: { th: 'Shadow Step', d: 'โผล่หลังตัวแรกในแนว แทงแรง 3', e: 'sk_eagle', cost: 4, dir: 1 }, fan: { th: 'Blade Fan', d: 'ทุกตัวในระยะ 2 ช่อง โดน 2', e: '⚔️', cost: 6 },
  fire: { th: 'Fireball', d: 'ยิงตัวแรกในแนว ระเบิดรอบ ๆ', e: '🔥', cost: 5, dir: 1 }, frost: { th: 'Freeze', d: 'ทุกตัวหยุด 2 ก้าว ท่าที่เล็งไว้หาย', e: '❄️', cost: 6 },
}
export const KIT = { sword: ['dash', 'whirl'], spear: ['hurl', 'vault'], hammer: ['slam', 'shove'], twin: ['blink', 'fan'], staff: ['fire', 'frost'] }
export const POWER = 8
/** the blows of every boss in turn, and what he does when he is down to half */
export const BOSS = { meadow: [['leap', 'star'], 'split'], forest: [['ring', 'x', 'leap'], 'call'], mine: [['breath', 'leap', 'star'], 'rocks'], swamp: [['x', 'ring', 'half'], 'call'], desert: [['most', 'breath', 'x'], 'rocks'], snow: [['half', 'star', 'ring'], 'chill'], volcano: [['breath', 'x', 'most'], 'burn'], shadow: [['checker', 'most', 'leap'], 'step'] }
export const BOONS = {
  blade: { th: 'Sharp Blade', d: 'ตีแรงขึ้น 1', e: '⚔️', max: 4 }, heart: { th: 'Big Heart', d: 'หัวใจสูงสุด +1 และฟื้น 2', e: '❤', max: 5 }, lunge: { th: 'Lunge', d: 'เดินเข้าไปหยุดติดศัตรู ได้แทงฟรี 1 ที', e: '🗡️', max: 2 },
  spin: { th: 'Spin Slash', d: 'ตีครั้งเดียว โดนทุกตัวที่ติดเรา', e: '🌀', max: 1 }, vamp: { th: 'Soul Drink', d: 'ล้มศัตรูครบ 4 ตัว ฟื้นหัวใจ 1', e: '💧', max: 2 }, boots: { th: 'Quiet Boots', d: 'เข้าชั้นใหม่ ศัตรูหลับ 2 ก้าว', e: 'g_boots', max: 3 },
  shield: { th: 'First Shield', d: 'กันการโดนครั้งแรกของทุกชั้น', e: '🛡️', max: 2 }, push: { th: 'Heavy Fist', d: 'ตีแล้วศัตรูกระเด็น ชนอะไรเจ็บเพิ่ม 1', e: 'hb_exercise', max: 1 }, thunder: { th: 'Chain Spark', d: 'ล้มศัตรู ฟ้าผ่าอีกตัว 1', e: '⚡', max: 3 },
  dash: { th: 'Energy Flow', d: 'สกิลใช้พลังงานน้อยลง 1', e: '💨', max: 2 }, gold: { th: 'Big Bag', d: 'สมบัติที่ได้ +30%', e: '💰', max: 4 }, thorn: { th: 'Thorn Armor', d: 'ใครตีเรา โดนคืน 2', e: '🌵', max: 2 },
  whirl: { th: 'Sword Storm', d: 'ฟันหมุนแรงขึ้น 1 และเหวี่ยงทุกตัวกระเด็น', e: 'ev_blade', max: 1, mix: ['spin', 'push'] }, storm: { th: 'Thunder Dash', d: 'ใช้สกิลแล้วฟ้าผ่าตัวที่เหลือทุกตัว 1', e: 'sk_storm', max: 1, mix: ['thunder', 'dash'] }, blood: { th: 'Blood King', d: 'ดื่มวิญญาณไวขึ้น ฟื้นครั้งละ 2', e: 'ev_noble', max: 1, mix: ['vamp', 'heart'] }, keep: { th: 'Walking Keep', d: 'กันได้แล้วสะท้อนคืน 3 และโล่กลับมาทุก 8 ก้าว', e: 'rl_shield', max: 1, mix: ['shield', 'thorn'] },
  cblade: { th: 'Cursed Blade', d: 'ตีแรงขึ้น 2 แต่หัวใจสูงสุด −1', e: 'gr_weapon3', max: 1, curse: true }, cgold: { th: 'Cursed Coin', d: 'สมบัติ +80% แต่ศัตรูเพิ่มชั้นละ 1 ตัว', e: '🪙', max: 1, curse: true },
}
/** rooms to choose from on the way down */
export const WAYS = { hall: { th: 'Hall', d: 'ห้องธรรมดา', e: 'it_lantern' }, vault: { th: 'Treasure Room', d: 'หีบเพิ่ม 2 ใบ แต่ศัตรูเพิ่ม 1 ตัว', e: '💰' }, spring: { th: 'Holy Spring', d: 'ฟื้นหัวใจ 2 ไม่มีหีบ', e: '❤' }, altar: { th: 'Altar', d: 'สละหัวใจ 1 ดวง แลกของขวัญ 1 อย่าง', e: 'camp_altar' }, shop: { th: 'Underground Trader', d: 'ใช้สมบัติซื้อหัวใจหรือของขวัญ', e: '🪙' }, nest: { th: 'Enemy Nest', d: 'ศัตรูเพิ่ม 2 ตัว ผ่านได้ของขวัญเพิ่มอีกอย่าง', e: '🥚' } }
export const ROW = 12
const LANDS = ['mine', 'shadow', 'forest', 'volcano', 'snow', 'desert']
export const landOf = (f, s) => s?.map || s?.land || LANDS[Math.floor((f - 1) / 5) % LANDS.length]
const has = (s, k) => s.boons[k] || 0, K = (x, y) => y * ROW + x, inside = (s, x, y) => x >= 0 && y >= 0 && x < s.w && y < s.h
export const skillsOf = (s) => KIT[s.kit?.wpn?.k] || KIT.sword
export const needOf = (s, i = 0) => Math.max(2, SKILL[skillsOf(s)[i]].cost - has(s, 'dash') - (s.kit?.wpn?.k === 'staff' ? 1 : 0))
const fill = (s, n) => { s.power = Math.min(POWER, s.power + n) }
const law = (s, k, d = 0) => s.law?.[k] ?? d, W1 = (s) => s.kit?.wpn?.k, EL = (s, e) => { const w = s.kit?.wpn; return !!w && (w.el === e || w.el2 === e) }
export const foeAt = (s, x, y) => s.foes.find((f) => f.hp > 0 && f.x === x && f.y === y)
/** what stands in the way and can be broken: blows it takes, treasure in it */
export const BREAK = { crate: [1, 9], jar: [1, 6], iron: [3, 55] }
const STANDS = new Set(['altar', 'shop', 'safe', 'fire', ...Object.keys(BREAK)])
export const isHole = (s, x, y) => !!s.holes?.includes(K(x, y))
const solid = (s, x, y) => !inside(s, x, y) || s.walls.includes(K(x, y)) || isHole(s, x, y) || s.items.some((q) => STANDS.has(q.k) && q.x === x && q.y === y)

/** opt.floors: out after that many (an activity) · opt.hard: starts deeper */
export function init(seed, opt = {}) { const s = { goal: opt.floors || 0, up: opt.hard || 0, hits: 0, rs: seedOf(seed), t: 0, ev: [], floor: 0, x: 3, y: 7, hp: 5, max: 5, loot: 0, kills: 0, drink: 0, glow: 0, gust: 0, power: 0, arm: null, w: 7, h: 8, casts: 0, felled: 0, say: null, turns: 0, walls: [], foes: [], items: [], stairs: null, open: false, guard: 0, boons: {}, offer: null, phase: 'hero', pt: 0, over: false, home: false, id: 1, env: null, holes: [], cracks: {}, belts: [], keys: 0, trail: [], warps: [], dir: [0, -1] }; const pk = opt.pack; if (pk) opt = { ...opt, kit: { ...(opt.kit || {}), pow: (opt.kit?.pow || 0) + pk.pow, life: (opt.kit?.life || 0) + pk.life, first: (opt.kit?.first || 0) + pk.first, boons: { ...(opt.kit?.boons || {}), ...(pk.sleep ? { boots: (opt.kit?.boons?.boots || 0) + pk.sleep } : {}) } } }; outfit(s, opt, BOONS, gain); s.land = opt.land || null; s.power = pk?.power || 0; s.max = Math.max(2, s.max + (s.map ? 1 : 0) + s.kit.life); s.hp = s.max; floor(s); return s }
/** way: his own way, for whom a gate is no floor to walk over */
function reach(s, x0, y0, way = false, push = false) { const D = Array(ROW * 12).fill(-1), q = [[x0, y0]]; D[K(x0, y0)] = 0; while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of Object.values(DIR)) { const a = x + dx, b = y + dy; if ((!solid(s, a, b) || (push && s.items.some((q) => q.k === 'crate' && q.x === a && q.y === b))) && D[K(a, b)] < 0 && !(way && s.warps.some((w) => w.x === a && w.y === b))) { D[K(a, b)] = D[K(x, y)] + 1; q.push([a, b]) } } } return D }
function floor(s) {
  s.floor++; const f = s.floor + s.up, boss = s.goal ? !!s.map && s.floor === s.goal : f % 5 === 0, way = s.way; s.arm = null; s.ask = 0; { const q = boss ? 'hall' : f < 3 ? 'hall' : ['altar', 'shop', 'spring'].includes(way) ? 'cell' : pick(s, ['hall', 'cell', 'long', 'wide', 'pit']); [s.w, s.h] = ROOMS[q] } const mid = s.w >> 1; s.x = mid; s.y = s.h - 1; s.foes = []; s.items = []; s.holes = []; s.cracks = {}; s.belts = []; s.warps = []; s.dir = [0, -1]; s.keys = 0; s.trail.push({ f: s.floor, k: boss ? 'boss' : way || 'hall' }); s.open = false; s.guard = has(s, 'shield'); s.sleep = has(s, 'boots') * 2 + (s.kit.calm ? 2 : 0) + (law(s, 'sleep')); s.env = null; s.envN = 0; s.way = null; if (way === 'spring') heal(s, 2); if (boss && s.map) heal(s, 2)
  let D; for (let tr = 0; tr < 40; tr++) { s.walls = []; const n = boss ? 4 : Math.round((s.w * s.h) / 11) + int(s, 5); for (let i = 0; i < n; i++) { const x = int(s, s.w), y = 1 + int(s, s.h - 3); if (!s.walls.includes(K(x, y))) s.walls.push(K(x, y)) } D = reach(s, s.x, s.y); let all = true; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (!solid(s, x, y) && D[K(x, y)] < 0) all = false; if (all) break }
  s.stairs = { x: int(s, s.w), y: 0 }; const free = () => { for (let i = 0; i < 200; i++) { const x = int(s, s.w), y = int(s, s.h - 3); if (!solid(s, x, y) && !foeAt(s, x, y) && !(x === s.stairs.x && y === 0) && !s.items.some((q) => q.x === x && q.y === y) && !s.warps.some((q) => q.x === x && q.y === y) && Math.abs(x - s.x) + Math.abs(y - s.y) > 3) return { x, y } } return null }
  const up = Math.floor((f - 1) / 4) + (s.map ? 0 : Math.floor((Math.max(0, f - 8) ** 2) / 14)), add = (k) => { const p = k === 'boss' ? { x: mid, y: 2 } : free(); if (!p) return; if (k === 'boss') s.walls = s.walls.filter((w) => w !== K(mid, 2)); const b = KIND[k], hp = b.hp + (k === 'boss' ? up * 3 + (s.map ? 1 : 0) : Math.floor(up * (b.hp > 3 ? 1.5 : 0.8))); s.foes.push({ id: s.id++, k, ...p, hp, max: hp, dmg: b.dmg + (s.map ? (f > 14 ? 1 : 0) : Math.floor(Math.max(0, f - 5) / 5)), aim: null, rest: 0, n: 0 }) }
  if (boss) add('boss'); const pool = ['slime', 'slime', 'bat', ...(f > 2 ? ['shield'] : []), ...(f > 3 ? ['charge'] : []), ...(f > 4 ? ['ghost'] : []), ...(f > 3 ? ['digger'] : []), ...(f > 5 ? ['caller'] : []), ...(f > 1 ? ['archer'] : []), ...(f > 2 ? ['bomb', 'archer'] : []), ...(f > 3 ? ['golem', 'bat'] : []), ...(f > 5 ? ['mage', 'golem'] : []), ...(f > 8 ? ['mage', 'bomb'] : [])]; for (let i = 0; i < (boss ? (s.map ? 0 : 1) + Math.floor(f / 10) : ['altar', 'shop'].includes(way) ? 1 + Math.floor(f * 0.2) : Math.min(8, 2 + Math.floor(f * 0.45) + (way === 'vault' ? 1 : way === 'nest' ? 2 : 0) + has(s, 'cgold'))); i++) add(pick(s, pool))
  const put = (k) => { const p = free(); if (p) s.items.push({ id: s.id++, k, ...p }) }; if (way === 'altar' || way === 'shop') for (let i = 0; i < 12; i++) { put(way); const D2 = reach(s, s.x, s.y), it = s.items.at(-1); if (D2[K(s.stairs.x, 0)] >= 0 && s.foes.every((q) => D2[K(q.x, q.y)] >= 0) && it && Object.values(DIR).some(([a, b]) => D2[K(it.x + a, it.y + b)] >= 0)) break; s.items.pop() } if (!['spring', 'altar', 'shop'].includes(way)) put('chest'); if (way === 'vault') { put('chest'); put('chest') } s.nest = way === 'nest'; if (rnd(s) < (s.hp < 3 ? 0.8 : 0.4)) put('heart'); if (f > 1 && rnd(s) < 0.45) put('spike'); if (f > 4 && rnd(s) < 0.6) put('spike'); if (!boss) furnish(s, f, free, put); stack(s, boss ? 2 : 3 + int(s, 2))
  s.phase = 'hero'; s.pt = 0; emit(s, 'floor', { n: s.floor, boss, way, land: landOf(s.floor, s) })
}
/** things that must leave every way open: placed one by one, taken back when they would shut something in */
function furnish(s, f, free, put) {
  const well = () => { const D = reach(s, s.x, s.y, true); return D[K(s.stairs.x, 0)] >= 0 && s.foes.every((q) => D[K(q.x, q.y)] >= 0) && s.items.every((q) => (STANDS.has(q.k) ? Object.values(DIR).some(([a, b]) => inside(s, q.x + a, q.y + b) && D[K(q.x + a, q.y + b)] >= 0) : D[K(q.x, q.y)] >= 0)) }, stand = (k, extra) => { for (let i = 0; i < 6; i++) { const n = s.items.length; put(k); if (s.items.length === n) return null; const it = s.items.at(-1); if (well()) return Object.assign(it, extra) ; s.items.pop() } return null }
  for (let i = 1 + int(s, 3); i > 0; i--) { const k = rnd(s) < 0.3 ? 'jar' : 'crate'; stand(k, { hp: BREAK[k][0] }) } if (f > 2 && rnd(s) < 0.22) stand('iron', { hp: BREAK.iron[0] }); if (s.floor > 1 && s.floor % 3 === 0) stand('fire')
  if (f > 1 && rnd(s) < 0.42) { const l = s.foes.filter((q) => q.k !== 'digger' && q.k !== 'bomb'); if (l.length && stand('safe')) pick(s, l).key = true }
  if (f > 2 && rnd(s) < 0.45) for (let i = 3 + int(s, 3), c = free(); c && i > 0; i--) { if (inside(s, c.x, c.y) && c.y > 0 && c.y < s.h - 1 && !solid(s, c.x, c.y) && !s.items.some((q) => q.x === c.x && q.y === c.y)) s.cracks[K(c.x, c.y)] = 1; const [a, b] = pick(s, Object.values(DIR)); c = { x: c.x + a, y: c.y + b } }
  if (f > 1 && rnd(s) < 0.36) for (let i = 0; i < 20; i++) { const a = free(), b = free(); if (!a || !b || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 4 || s.cracks[K(a.x, a.y)] || s.cracks[K(b.x, b.y)]) continue; s.warps = [a, b]; if (well() && [a, b].every((q) => Object.values(DIR).some(([u, v]) => inside(s, q.x + u, q.y + v) && reach(s, s.x, s.y, true)[K(q.x + u, q.y + v)] >= 0))) break; s.warps = [] }
  if (f > 3 && rnd(s) < 0.4) { const y = 2 + int(s, s.h - 4), d = rnd(s) < 0.5 ? 1 : -1; for (let x = 0; x < s.w; x++) if (!solid(s, x, y) && !s.cracks[K(x, y)] && !s.warps.some((q) => q.x === x && q.y === y) && !s.items.some((q) => q.x === x && q.y === y)) s.belts.push({ x, y, d: [d, 0] }) }
}
/** empty crates to be kicked: no treasure in them, room to push from and a way of two squares or more to slide */
function stack(s, n) {
  const ok = (x, y) => inside(s, x, y) && !solid(s, x, y) && !foeAt(s, x, y) && !s.items.some((q) => q.x === x && q.y === y) && !s.warps.some((q) => q.x === x && q.y === y) && !(x === s.x && y === s.y) && !(x === s.stairs.x && y === s.stairs.y) && !s.cracks[K(x, y)] && !s.belts.some((q) => q.x === x && q.y === y)
  for (let t = 0; t < 60 && n > 0; t++) {
    const x = int(s, s.w), y = 1 + int(s, s.h - 2); if (!ok(x, y) || Math.abs(x - s.x) + Math.abs(y - s.y) < 2 || !Object.values(DIR).some(([a, b]) => (ok(x - a, y - b) || (x - a === s.x && y - b === s.y)) && ok(x + a, y + b) && ok(x + 2 * a, y + 2 * b))) continue
    const it = { id: s.id++, k: 'crate', x, y, hp: 1, bare: true }; s.items.push(it); const D = reach(s, s.x, s.y, true); if (D[K(s.stairs.x, 0)] < 0 || s.foes.some((q) => D[K(q.x, q.y)] < 0) || s.items.some((q) => !STANDS.has(q.k) && D[K(q.x, q.y)] < 0) || s.items.some((q) => STANDS.has(q.k) && q.k !== 'crate' && !Object.values(DIR).some(([a, b]) => inside(s, q.x + a, q.y + b) && D[K(q.x + a, q.y + b)] >= 0))) { s.items.pop(); continue } n--
  }
}
/** he looks this way: a quarter of the room before him, walls do not matter */
export const sees = (s, x, y) => { const [a, b] = s.dir, u = (x - s.x) * a + (y - s.y) * b, w = Math.abs((x - s.x) * b) + Math.abs((y - s.y) * a); return u > 0 && w <= u }
/** a gate takes him to the other one; whoever stands there is hit and keeps it shut while he lives */
function gateway(s) { const i = s.warps.findIndex((q) => q.x === s.x && q.y === s.y); if (i < 0) return; const o = s.warps[1 - i], f = foeAt(s, o.x, o.y); if (f) { hurt(s, f, 2, 'skill'); if (f.hp > 0) { emit(s, 'shut', { x: s.x, y: s.y }); return } } const x = s.x, y = s.y; s.x = o.x; s.y = o.y; s.warped = (s.warped || 0) + 1; emit(s, 'warp', { x, y, tx: o.x, ty: o.y, i }) }
/** a cracked floor gives way behind him, unless that would shut the way out */
function crumble(s, x, y) { const k = K(x, y); if (!s.cracks[k] || foeAt(s, x, y)) return; s.holes.push(k); const D = reach(s, s.x, s.y, true); if (D[K(s.stairs.x, 0)] < 0 || s.foes.some((q) => q.hp > 0 && q.k !== 'ghost' && D[K(q.x, q.y)] < 0) || s.items.some((q) => !STANDS.has(q.k) && D[K(q.x, q.y)] < 0)) { s.holes.pop(); return } delete s.cracks[k]; emit(s, 'fallin', { x, y }) }
/** pushed into a hole: gone, whatever life it had */
const drop = (s, f, x, y) => { f.x = x; f.y = y; s.dropped = (s.dropped || 0) + 1; emit(s, 'dropin', { x, y, id: f.id }); f.under = false; hurt(s, f, 99, 'env') }
/** one square on, if it is free */
function carry(s, q) { const b = s.belts.find((z) => z.x === q.x && z.y === q.y); if (!b) return; const x = q.x + b.d[0], y = q.y + b.d[1]; if (solid(s, x, y) || foeAt(s, x, y) || (x === s.x && y === s.y)) return; q.x = x; q.y = y; if (q === s) emit(s, 'belt', { x, y }) }
/** he strikes something that stands in the way */
function smash(s, it, dx, dy) { it.hp--; emit(s, 'slash', { x: s.x, y: s.y, dx, dy }); if (it.hp > 0) { emit(s, 'dent', { x: it.x, y: it.y, t: it.k }); return } s.items = s.items.filter((q) => q !== it); s.broke = (s.broke || 0) + 1; const heart = it.k !== 'iron' && !it.bare && rnd(s) < 0.17, g = heart || it.bare ? 0 : loot(s, BREAK[it.k][1] + int(s, 5)); emit(s, 'break', { x: it.x, y: it.y, t: it.k, g }); if (heart) s.items.push({ id: s.id++, k: 'heart', x: it.x, y: it.y }) }
/** blow of a sliding crate */
export const KICK = 3
/** a push against a crate: it slides as far as it can. Nowhere to go: it breaks, as before */
function kick(s, it, dx, dy) {
  const x0 = it.x, y0 = it.y; let x = x0, y = y0, f = null, hole = false, n = 0; const taken = (a, b) => s.items.some((q) => q !== it && q.x === a && q.y === b) || s.warps.some((q) => q.x === a && q.y === b) || (a === s.stairs.x && b === s.stairs.y)
  for (;;) { const a = x + dx, b = y + dy; if (isHole(s, a, b)) { hole = true; x = a; y = b; n++; break } if (!inside(s, a, b) || s.walls.includes(K(a, b))) break; const q = foeAt(s, a, b); if (q && !q.under) { f = q; break } if (q || taken(a, b)) break; x = a; y = b; n++ }
  if (!n && !f) { smash(s, it, dx, dy); return } s.kicks = (s.kicks || 0) + 1; emit(s, 'slash', { x: s.x, y: s.y, dx, dy }); it.x = x; it.y = y; emit(s, 'kick', { x: x0, y: y0, tx: f ? f.x : x, ty: f ? f.y : y, id: it.id, n })
  if (hole) { s.holes = s.holes.filter((k) => k !== K(x, y)); s.items = s.items.filter((q) => q !== it); emit(s, 'filled', { x, y }); return }
  if (f) { s.items = s.items.filter((q) => q !== it); s.crashed = (s.crashed || 0) + 1; const g = it.bare ? 0 : loot(s, BREAK.crate[1] + int(s, 5)); emit(s, 'break', { x: f.x, y: f.y, t: 'crate', g, crash: true }); f.aim = f.k === 'boss' ? f.aim : null; f.rest = f.k === 'boss' ? f.rest : Math.max(f.rest, 1); hurt(s, f, KICK + (W1(s) === 'hammer' ? 1 : 0), 'crate') }
}
const stopAt = (s, A) => A.findIndex(([x, y]) => s.walls.includes(K(x, y)) || s.items.some((q) => STANDS.has(q.k) && q.x === x && q.y === y)), LINES = new Set(['archer', 'charge'])
/** the squares a foe will really strike as the room stands now */
export function aimNow(s, f) { if (!f.aim || !LINES.has(f.k)) return f.aim; const i = stopAt(s, f.aim); return i < 0 ? f.aim : f.aim.slice(0, i) }
/** an arrow or a charge ends at whatever stands in its way; a crate breaks under it */
function covered(s, f, A) {
  const i = stopAt(s, A); if (i < 0) return A; const [x, y] = A[i], c = s.items.find((q) => q.x === x && q.y === y && BREAK[q.k]); if (c) { if (c.k !== 'iron') s.items = s.items.filter((q) => q !== c); s.shielded = (s.shielded || 0) + 1; emit(s, 'cover', { x, y, t: c.k, id: f.id }) } return A.slice(0, i)
}
const loot = (s, n) => { const v = Math.round(n * (1 + (s.floor - 1) * 0.15) * (1 + 0.3 * has(s, 'gold') + 0.8 * has(s, 'cgold'))); s.loot += v; return v }
function hurt(s, f, n, by = 'hero') {
  if (f.hp <= 0) return; if (f.under) { emit(s, 'clang', { x: f.x, y: f.y, id: f.id, under: true }); return } if (f.k === 'boss' && !f.form && f.hp - n <= f.max / 2 && f.hp > n) form(s, f); if (by === 'hero') { if (EL(s, 'fire')) f.burn = 1; if (EL(s, 'ice') && f.k !== 'boss' && rnd(s) < 0.45) { f.rest = Math.max(f.rest, 1); f.aim = null } } f.hp -= n; emit(s, 'hurt', { x: f.x, y: f.y, n, id: f.id, by }); if (f.hp > 0) return
  f.hp = 0; f.aim = null; s.kills++; const g = loot(s, KIND[f.k].gold * (by === 'foe' ? 1.5 : 1)); fill(s, 2); if (f.k === 'boss') s.felled++; emit(s, 'kill', { x: f.x, y: f.y, who: f.k, id: f.id, g, by }); if (f.key) { f.key = false; const at = [[f.x, f.y], [s.x, s.y]].find(([x, y]) => !isHole(s, x, y)) || [s.x, s.y]; s.items.push({ id: s.id++, k: 'key', x: at[0], y: at[1] }); emit(s, 'key', { x: at[0], y: at[1] }) }
  if (has(s, 'vamp') && ++s.drink >= 5 - has(s, 'vamp') - has(s, 'blood')) { s.drink = 0; heal(s, 1 + has(s, 'blood')) } if (EL(s, 'light') && ++s.glow >= 6) { s.glow = 0; heal(s, 1) } if (by === 'env') s.lured = (s.lured || 0) + 1; if (by === 'foe') s.lured = (s.lured || 0) + 1; if (f.k === 'bomb' && by !== 'self') burst(s, f)
  if (has(s, 'thunder') && by !== 'bolt') { const l = s.foes.filter((q) => q.hp > 0); if (l.length) { const q = pick(s, l); emit(s, 'bolt', { x: q.x, y: q.y }); hurt(s, q, has(s, 'thunder'), 'bolt') } }
  if (!s.open && s.foes.every((q) => q.hp <= 0)) { s.open = true; emit(s, 'open', { x: s.stairs.x, y: s.stairs.y }) }
}
function heal(s, n) { const a = s.hp; s.hp = Math.min(s.max, s.hp + n); if (s.hp > a) emit(s, 'heal', { x: s.x, y: s.y, n: s.hp - a }) }
function harm(s, n, f, why) { if (s.over) return; if (s.guard > 0) { s.guard--; emit(s, 'block', { x: s.x, y: s.y }); if (f && has(s, 'keep')) hurt(s, f, 3, 'thorn'); return } s.hp -= n; s.hits++; emit(s, 'harm', { x: s.x, y: s.y, n, why }); if (f && has(s, 'thorn')) hurt(s, f, 2 * has(s, 'thorn'), 'thorn'); if (s.hp <= 0) { s.hp = 0; s.over = true; s.kept = Math.round(s.loot / 2); emit(s, 'over') } }
function burst(s, f) { emit(s, 'burst', { x: f.x, y: f.y }); if (Math.max(Math.abs(s.x - f.x), Math.abs(s.y - f.y)) <= 1) harm(s, f.dmg, null, 'bomb'); for (const q of s.foes) if (q !== f && q.hp > 0 && Math.max(Math.abs(q.x - f.x), Math.abs(q.y - f.y)) <= 1) hurt(s, q, 3, 'foe') }
/** half dead: he changes, hits without a pause and does his own trick */
function form(s, f) {
  f.form = 2; if (s.floor + s.up > 5) f.dmg++; f.aim = null; f.rest = 1; const k = (BOSS[landOf(s.floor, s)] || BOSS.mine)[1]; emit(s, 'form', { x: f.x, y: f.y, id: f.id, t: k }); const near = (n, r) => { const o = []; for (let i = 0; i < 60 && o.length < n; i++) { const x = f.x + int(s, r * 2 + 1) - r, y = f.y + int(s, r * 2 + 1) - r; if (!solid(s, x, y) && !foeAt(s, x, y) && !(x === s.x && y === s.y) && !(x === s.stairs.x && y === 0) && Math.abs(x - s.x) + Math.abs(y - s.y) > 1 && !o.some((q) => q[0] === x && q[1] === y)) o.push([x, y]) } return o }
  if (k === 'split' || k === 'call') for (const [x, y] of near(k === 'split' ? 2 : 1, 2)) s.foes.push(spawn(s, k === 'split' ? 'slime' : 'bomb', x, y)); if (k === 'rocks') for (const [x, y] of near(3, 3)) { s.walls.push(K(x, y)); const D = reach(s, s.x, s.y); if (D[K(f.x, f.y)] < 0 || D[K(s.stairs.x, 0)] < 0) s.walls.pop() }
}
const spawn = (s, k, x, y) => ({ id: s.id++, k, x, y, hp: KIND[k].hp, max: KIND[k].hp, dmg: KIND[k].dmg, aim: null, rest: 1, n: 0, kid: true })
/** the squares a skill would hit or cross from here: drawn before he swipes */
export function cellsOf(s, k, d) {
  const [dx, dy] = DIR[d] || [0, 0], o = [], line = (n = 12, stop = false) => { let x = s.x + dx, y = s.y + dy; while (n-- > 0 && !solid(s, x, y)) { o.push([x, y]); if (stop && foeAt(s, x, y)) break; x += dx; y += dy } }
  if (k === 'dash' || k === 'hurl') line(); else if (k === 'shove') line(1); else if (k === 'vault') { if (!solid(s, s.x + 2 * dx, s.y + 2 * dy) && !foeAt(s, s.x + 2 * dx, s.y + 2 * dy)) o.push([s.x + dx, s.y + dy], [s.x + 2 * dx, s.y + 2 * dy]) } else if (k === 'fire' || k === 'blink') { line(12, true); if (!o.length || !foeAt(s, ...o[o.length - 1])) o.length = 0 }
  else { const r = k === 'fan' ? 2 : k === 'frost' ? 99 : 1; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if ((x !== s.x || y !== s.y) && Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) <= r && (k !== 'frost' || foeAt(s, x, y))) o.push([x, y]) } return o
}
/** use skill i now (with a direction when it needs one). False: nothing there, nothing spent */
function cast(s, i, d) {
  const k = skillsOf(s)[i], C = cellsOf(s, k, d), need = needOf(s, i); if (!C.length || s.power < need || (k === 'shove' && !foeAt(s, ...C[0]))) return false
  const [dx, dy] = DIR[d] || [0, 0], hit = C.map(([x, y]) => foeAt(s, x, y)).filter(Boolean), p = s.P * (1 + 0.35 * has(s, 'blade')), D = (n) => Math.max(1, Math.round(n * p)), x0 = s.x, y0 = s.y; s.arm = null; s.power -= need; s.casts++; let end = null; emit(s, 'cast', { x: s.x, y: s.y, t: k, a: C, dx, dy })
  if (k === 'dash') { let j = C.length - 1; const bi = C.findIndex(([x, y]) => foeAt(s, x, y)?.k === 'boss'); if (bi >= 0) j = bi - 1; for (const f of hit) if (bi < 0 || C.findIndex(([x, y]) => x === f.x && y === f.y) <= bi) hurt(s, f, D(3), 'skill'); while (j >= 0 && foeAt(s, ...C[j])) j--; if (j >= 0) end = C[j] }
  else if (k === 'whirl') hit.forEach((f) => hurt(s, f, D(2), 'skill')); else if (k === 'hurl') hit.forEach((f) => hurt(s, f, D(3), 'skill')); else if (k === 'fan') hit.forEach((f) => hurt(s, f, D(2), 'skill'))
  else if (k === 'slam') hit.forEach((f) => { hurt(s, f, D(2), 'skill'); if (f.hp > 0) { f.aim = null; f.rest = f.k === 'boss' ? 1 : 2 } }); else if (k === 'frost') hit.forEach((f) => { f.aim = null; f.rest = f.k === 'boss' ? 1 : 3; f.ice = 1 })
  else if (k === 'vault') { end = C[1]; hit.forEach((f) => hurt(s, f, D(2), 'skill')) }
  else if (k === 'shove') { const f = hit[0]; let n = 0; if (f.k !== 'boss') while (!solid(s, f.x + dx, f.y + dy) && !foeAt(s, f.x + dx, f.y + dy) && n < 9) { f.x += dx; f.y += dy; n++ } if (f.k !== 'boss' && isHole(s, f.x + dx, f.y + dy)) { f.aim = null; drop(s, f, f.x + dx, f.y + dy); return true } const o = foeAt(s, f.x + dx, f.y + dy); f.aim = null; f.rest = Math.max(f.rest, 1); hurt(s, f, D(2 + Math.min(3, n)), 'skill'); if (o && o !== f) hurt(s, o, D(2), 'skill') }
  else if (k === 'blink') { const f = hit[0], a = [f.x + dx, f.y + dy]; if (!solid(s, ...a) && !foeAt(s, ...a)) end = a; else if (C.length > 1) end = C[C.length - 2]; hurt(s, f, D(3), 'skill') }
  else if (k === 'fire') { const f = hit[0], x = f.x, y = f.y; hurt(s, f, D(3), 'skill'); for (const q of s.foes) if (q !== f && q.hp > 0 && Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) <= 1) hurt(s, q, D(2), 'skill') }
  if (end) { s.x = end[0]; s.y = end[1]; emit(s, 'dash', { x: x0, y: y0, tx: s.x, ty: s.y }) } if (has(s, 'storm')) for (const f of s.foes.filter((q) => q.hp > 0 && !hit.includes(q))) { emit(s, 'bolt', { x: f.x, y: f.y }); hurt(s, f, 1, 'bolt') } return true
}
/** the button of a skill: one with a direction waits for the swipe, the others go off at once */
export function arm(s, i) { if (s.phase !== 'hero' || s.over || s.power < needOf(s, i)) return false; if (SKILL[skillsOf(s)[i]].dir) { s.arm = s.arm === i ? null : i; return true } if (!cast(s, i)) return false; after(s); return true }
/** an altar or a trader: the first push asks, the second agrees */
export const PRICE = (s) => 40 + s.floor * 12
function deal(s, it) {
  const alt = it.k === 'altar', heal2 = !alt && s.hp <= s.max - 2, ok = alt ? s.hp > 1 : s.loot >= PRICE(s); if (s.ask !== it.id) { s.ask = it.id; emit(s, 'ask', { x: it.x, y: it.y, alt, ok, heal: heal2, price: PRICE(s) }); return } if (!ok) { emit(s, 'ask', { x: it.x, y: it.y, alt, ok, heal: heal2, price: PRICE(s) }); return }
  s.ask = 0; s.items = s.items.filter((q) => q !== it); s.deals = (s.deals || 0) + 1; if (alt) { s.hp--; emit(s, 'harm', { x: s.x, y: s.y, n: 1, why: 'altar' }) } else { s.loot -= PRICE(s); emit(s, 'buy', { x: it.x, y: it.y }) } if (heal2) { heal(s, 2); return } s.back = s.phase; offerNow(s, BOONS)
}
/** the strength of one blow: whole hearts, the rest is a chance */
export function hitOf(s) { const v = (1 + has(s, 'blade') + 2 * has(s, 'cblade') + (W1(s) === 'hammer' ? 1 : 0)) * s.P, n = Math.floor(v); return n + (rnd(s) < v - n ? 1 : 0) }
function strike(s, f, dx, dy) {
  emit(s, 'slash', { x: s.x, y: s.y, dx, dy }); const l = has(s, 'spin') ? s.foes.filter((q) => q.hp > 0 && Math.max(Math.abs(q.x - s.x), Math.abs(q.y - s.y)) <= 1) : [f]
  if (W1(s) === 'spear') { const b = foeAt(s, f.x + dx, f.y + dy); if (b && !l.includes(b)) l.push(b) }
  for (const q of l) { if (q.k === 'shield' && q.face && W1(s) !== 'hammer' && Math.sign(s.x - q.x) === q.face[0] && Math.sign(s.y - q.y) === q.face[1]) { emit(s, 'clang', { x: q.x, y: q.y, id: q.id }); continue } const atk = hitOf(s) + has(s, 'whirl'); if (W1(s) === 'twin') { const a = Math.max(1, Math.ceil(atk / 2)); hurt(s, q, a); if (q.hp > 0) hurt(s, q, Math.max(1, atk - a + (rnd(s) < 0.5 ? 1 : 0))) } else hurt(s, q, atk); if (EL(s, 'bolt') && rnd(s) < 0.3) { const o = s.foes.filter((z) => z.hp > 0 && z !== q); if (o.length) { const z = pick(s, o); emit(s, 'bolt', { x: z.x, y: z.y }); hurt(s, z, 1, 'bolt') } } if ((has(s, 'push') || has(s, 'whirl') || W1(s) === 'hammer') && q.hp > 0 && q.k !== 'boss') { const a = q.x + Math.sign(q.x - s.x), b = q.y + Math.sign(q.y - s.y), o = foeAt(s, a, b), at = s.env?.a.some(([x, y]) => x === a && y === b); void at; if (isHole(s, a, b)) drop(s, q, a, b); else if (solid(s, a, b) || o) { hurt(s, q, 1); if (o) hurt(s, o, 1) } else { q.x = a; q.y = b; q.aim = null; q.rest = 1 } } }
}
export function act(s, d) {
  if (s.phase !== 'hero' || s.over) return false
  if (d !== 'wait') {
    const [dx, dy] = DIR[d], was = s.dir; s.dir = [dx, dy]; if (s.arm != null) { if (!cast(s, s.arm, d)) { s.dir = was; emit(s, 'bump', { dx, dy }); return false } }
    else { const x = s.x + dx, y = s.y + dy, f = foeAt(s, x, y); const it = s.items.find((q) => q.x === x && q.y === y && (q.k === 'altar' || q.k === 'shop')); if (it) { deal(s, it); return false } s.ask = 0; const th = s.items.find((q) => q.x === x && q.y === y && STANDS.has(q.k)); if (th) { if (BREAK[th.k]) { if (th.k === 'crate') kick(s, th, dx, dy); else smash(s, th, dx, dy); after(s); return true } if (th.k === 'fire') { if (th.used) { emit(s, 'bump', { dx, dy }); return false } th.used = true; heal(s, 2); fill(s, 4); emit(s, 'rest', { x, y }); after(s); return true } if (!s.keys) { emit(s, 'locked', { x, y }); return false } s.keys--; s.items = s.items.filter((q) => q !== th); const g = loot(s, 95 + int(s, 40)); s.safes = (s.safes || 0) + 1; emit(s, 'chest', { x, y, g, q: 19, safe: true }); after(s); return true } if (f) strike(s, f, dx, dy); else if (solid(s, x, y)) { emit(s, 'bump', { dx, dy }); return false } else if (W1(s) === 'spear' && foeAt(s, x + dx, y + dy)) strike(s, foeAt(s, x + dx, y + dy), dx, dy); else { const ox = s.x, oy = s.y; s.x = x; s.y = y; emit(s, 'step', { x, y }); crumble(s, ox, oy); gateway(s); if (EL(s, 'wind') && ++s.gust >= 4) { s.gust = 0; fill(s, 1) } const q = foeAt(s, x + dx, y + dy); if (has(s, 'lunge') && q) { emit(s, 'slash', { x, y, dx, dy }); hurt(s, q, has(s, 'lunge')) } } }
  } else emit(s, 'wait', { x: s.x, y: s.y })
  after(s); return true
}
function after(s) {
  s.turns++; if (s.turns % 4 === 0) fill(s, 1); if (has(s, 'keep') && s.turns % 8 === 0) s.guard = Math.max(1, s.guard); carry(s, s); const it = s.items.find((q) => q.x === s.x && q.y === s.y); if (it) { if (it.k === 'spike') { harm(s, 1, null, 'spike') } else { s.items = s.items.filter((q) => q !== it); if (it.k === 'heart') heal(s, 1); else if (it.k === 'key') { s.keys++; emit(s, 'gotkey', { x: s.x, y: s.y }) } else { const q = int(s, 20), g = loot(s, 30 + q); emit(s, 'chest', { x: s.x, y: s.y, g, q }) } } }
  if (s.over) return
  if (s.open && s.x === s.stairs.x && s.y === s.stairs.y) { s.phase = 'down'; s.pt = 0; emit(s, 'down'); return } s.phase = 'foe'; s.pt = 0
}
/** a boss always leaves one square he can reach with the next step */
function safe(s, a) { const out = (x, y) => !a.some(([p, q]) => p === x && q === y); if (out(s.x, s.y)) return a; const l = Object.values(DIR).map(([dx, dy]) => [s.x + dx, s.y + dy]).filter(([x, y]) => !solid(s, x, y) && !foeAt(s, x, y) && !s.items.some((q) => q.k === 'spike' && q.x === x && q.y === y)); if (!l.length || l.some(([x, y]) => out(x, y))) return a; const [x, y] = pick(s, l); return a.filter(([p, q]) => p !== x || q !== y) }
function bossAim(s, f) {
  const L = (BOSS[landOf(s.floor, s)] || BOSS.mine)[0], k = L[f.n++ % L.length], o = [], add = (x, y) => { if (!solid(s, x, y) && !(x === f.x && y === f.y) && !o.some((q) => q[0] === x && q[1] === y)) o.push([x, y]) }, box = (cx, cy, r) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) add(cx + x, cy + y) }, dx = s.x - f.x, dy = s.y - f.y, side = rnd(s) < 0.5 ? 1 : -1; f.move = null
  if (k === 'star') for (const [a, b] of Object.values(DIR)) { let x = f.x + a, y = f.y + b; while (!solid(s, x, y)) { add(x, y); x += a; y += b } } else if (k === 'x') for (let i = -7; i < 8; i++) { add(s.x + i, s.y + i); add(s.x + i, s.y - i) }
  else if (k === 'checker') { const e = (s.x + s.y) % 2; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if ((x + y) % 2 === e) add(x, y) } else if (k === 'ring') { for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) if (x || y) add(s.x + x, s.y + y) }
  else if (k === 'leap') { const v = Math.abs(dy) > Math.abs(dx), cx = clamp(s.x + (v ? 0 : -Math.sign(dx) || side), 1, s.w - 2), cy = clamp(s.y + (v ? -Math.sign(dy) || side : 0), 1, s.h - 2); box(cx, cy, 1); if (!solid(s, cx, cy) && !(cx === s.x && cy === s.y) && !foeAt(s, cx, cy)) f.move = [cx, cy] }
  else if (k === 'breath') { const v = Math.abs(dy) >= Math.abs(dx); for (let i = 0; i < 12; i++) for (const w of [0, side, side * 2]) v ? add(s.x + w, i) : add(i, s.y + w) }
  else if (k === 'half') { const v = rnd(s) < 0.5; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const c = v ? x : y, m = v ? s.x : s.y, n = v ? s.w : s.h; if (m > n / 2 ? c >= m : c <= m) add(x, y) } }
  else { const keep = Object.values(DIR).map(([a, b]) => [s.x + a, s.y + b]).filter(([x, y]) => !solid(s, x, y) && !foeAt(s, x, y)), a = keep.length ? pick(s, keep) : null, spare = [a, [int(s, s.w), int(s, s.h)], [int(s, s.w), int(s, s.h)], [int(s, s.w), int(s, s.h)]].filter(Boolean); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (!spare.some(([p, q]) => p === x && q === y)) add(x, y) }
  return o
}
/** the squares a foe would strike from here, or null when it has nothing in reach */
function aimOf(s, f) {
  const dx = s.x - f.x, dy = s.y - f.y, near = Math.abs(dx) + Math.abs(dy) === 1, o = [], add = (x, y) => { if (inside(s, x, y) && !s.walls.includes(K(x, y))) o.push([x, y]) }, line = (a, b, n = 9) => { let x = f.x + a, y = f.y + b; while (n-- > 0 && !solid(s, x, y)) { o.push([x, y]); x += a; y += b } }, p = KIND[f.k].pat
  if (p === 'near') { if (!near) return null; add(s.x, s.y) }
  else if (p === 'line') { if (dx && dy) return null; const a = Math.sign(dx), b = Math.sign(dy); line(a, b, 5); if (!o.some(([x, y]) => x === s.x && y === s.y)) return null }
  else if (p === 'burst') { if (Math.max(Math.abs(dx), Math.abs(dy)) > 1) return null; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (a || b) add(f.x + a, f.y + b) }
  else if (p === 'wide') { if (!near) return null; for (let i = -1; i < 2; i++) add(f.x + (dx || i), f.y + (dy || i)) }
  else if (p === 'cross') { if (Math.abs(dx) + Math.abs(dy) > 5) return null; add(s.x, s.y); for (const a of [-1, 1]) for (const b of [-1, 1]) add(s.x + a, s.y + b); return o.filter(([x, y]) => x !== f.x || y !== f.y) }
  else if (p === 'dig') { if (!f.under || Math.abs(dx) + Math.abs(dy) > 2) return null; add(s.x, s.y); f.move = [s.x, s.y]; return o }
  else if (p === 'charge') { if (dx && dy) return null; line(Math.sign(dx), Math.sign(dy), 12); if (!o.some(([x, y]) => x === s.x && y === s.y)) return null; f.go = [Math.sign(dx), Math.sign(dy)] }
  else if (p === 'call') { if (f.n >= 3 || ++f.wait % 3 || s.foes.length > 8) { f.wait ??= 0; return null } f.n++; for (const [a, b] of Object.values(DIR)) if (!solid(s, f.x + a, f.y + b) && !foeAt(s, f.x + a, f.y + b) && !(f.x + a === s.x && f.y + b === s.y)) { f.kid = [f.x + a, f.y + b]; return [] } return null }
  else return safe(s, bossAim(s, f))
  return o
}
/** what the land itself throws: shown one step before, hits everybody, so foes can be lured into it */
const ENV = {
  rubble: (s) => { const o = [[s.x, s.y]]; for (let i = 0; i < 5; i++) o.push([int(s, s.w), int(s, s.h)]); return o }, row: (s) => { const y = s.y; return Array.from({ length: s.w }, (_, x) => [x, y]) }, column: (s) => { const o = []; for (const x of [s.x, (s.x + 3) % s.w]) for (let y = 0; y < s.h; y++) o.push([x, y]); return o },
  cloud: (s) => { const x = Math.min(s.w - 2, s.x), y = Math.min(s.h - 2, s.y); return [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]] }, cross: (s) => { const o = [[s.x, s.y]]; for (let i = 1; i < s.w; i++) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) o.push([s.x + a * i, s.y + b * i]); return o }, ring: (s) => { const o = []; for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) if (Math.max(Math.abs(a), Math.abs(b)) === 2) o.push([s.x + a, s.y + b]); return o },
}
function land(s) {
  const k = law(s, 'env', null); if (!k) return
  if (s.env) { const A = s.env.a; s.env = null; emit(s, 'env', { a: A, t: k }); for (const q of s.foes) if (q.hp > 0 && A.some(([x, y]) => x === q.x && y === q.y)) hurt(s, q, 2, 'env'); if (A.some(([x, y]) => x === s.x && y === s.y)) harm(s, 1, null, 'env'); return }
  if (++s.envN % law(s, 'every', 6) === 0) { s.env = { a: ENV[k](s).filter(([x, y], i, l) => inside(s, x, y) && !s.walls.includes(K(x, y)) && l.findIndex(([a, b]) => a === x && b === y) === i) }; emit(s, 'envaim') }
}
function foes(s) {
  land(s); if (s.over) return; for (const f of s.foes) if (f.hp > 0 && f.burn) { f.burn = 0; hurt(s, f, 1, 'burn') }
  // first every blow shown before falls, then the others think
  for (const f of s.foes) if (f.k === 'ghost' && f.hp > 0) { const shy = sees(s, f.x, f.y); if (shy && !f.shy) emit(s, 'shy', { x: f.x, y: f.y, id: f.id }); if (shy && f.aim) { f.aim = null; s.stared = (s.stared || 0) + 1 } f.shy = shy }
  for (const f of s.foes) { if (f.hp <= 0 || !f.aim) continue; const A = LINES.has(f.k) ? covered(s, f, f.aim) : f.aim; f.aim = null; f.rest = f.form && f.n % 2 ? 0 : 1; if (f.k === 'caller') { const [x, y] = f.kid || []; if (x != null && !solid(s, x, y) && !foeAt(s, x, y) && !(x === s.x && y === s.y)) { s.foes.push(spawn(s, 'slime', x, y)); emit(s, 'call', { x, y }) } f.kid = null; continue } emit(s, 'blow', { x: f.x, y: f.y, id: f.id, who: f.k, a: A }); if (f.k === 'bomb') { f.hp = 0; s.kills++; fill(s, 1); emit(s, 'kill', { x: f.x, y: f.y, who: 'bomb', id: f.id, g: 0 }); burst(s, f); if (!s.open && s.foes.every((q) => q.hp <= 0)) { s.open = true; emit(s, 'open', { x: s.stairs.x, y: s.stairs.y }) } if (s.over) return; continue } if (A.some(([x, y]) => x === s.x && y === s.y)) harm(s, f.dmg, f, f.k); for (const q of s.foes) if (q !== f && q.hp > 0 && A.some(([x, y]) => x === q.x && y === q.y)) hurt(s, q, f.dmg, 'foe'); if (s.over) return; if (f.k === 'digger' && f.hp > 0) { f.under = false; f.rest = 2; emit(s, 'surface', { x: f.move?.[0] ?? f.x, y: f.move?.[1] ?? f.y, id: f.id }) } if (f.k === 'charge' && f.hp > 0) { let x = f.x, y = f.y; for (const [a, b] of A) { if (foeAt(s, a, b) || (a === s.x && b === s.y)) break; x = a; y = b } f.x = x; f.y = y; f.rest = 2 } if (f.move && f.hp > 0) { const [x, y] = f.move; if (!(x === s.x && y === s.y) && !foeAt(s, x, y) && !solid(s, x, y)) { f.x = x; f.y = y } f.move = null } if (f.form && f.hp > 0 && landOf(s.floor, s) === 'shadow') { const p = [int(s, s.w), 1 + int(s, s.h - 2)]; if (!solid(s, ...p) && !foeAt(s, ...p) && Math.abs(p[0] - s.x) + Math.abs(p[1] - s.y) > 1) { emit(s, 'vanish', { x: f.x, y: f.y }); f.x = p[0]; f.y = p[1] } } }
  if (s.sleep > 0) { s.sleep--; return }
  const D = reach(s, s.x, s.y)
  for (const f of s.foes) {
    if (f.hp <= 0 || f.aim) continue; f.ice = 0; if (f.rest > 0) { f.rest--; continue } if (f.k === 'ghost' && f.shy) continue; f.face = Math.abs(s.x - f.x) > Math.abs(s.y - f.y) ? [Math.sign(s.x - f.x), 0] : [0, Math.sign(s.y - f.y)]; if ((f.aim = aimOf(s, f))) { emit(s, 'aim', { x: f.x, y: f.y, id: f.id }); continue } if (f.k === 'boss') continue
    if (f.k === 'digger' && !f.under) { f.under = true; emit(s, 'dive', { x: f.x, y: f.y, id: f.id }); continue }
    if (f.k === 'ghost') { for (let n = 0; n < 2; n++) { const l = Object.values(DIR).map(([a, b]) => [f.x + a, f.y + b]).filter(([x, y]) => inside(s, x, y) && !foeAt(s, x, y) && !(x === s.x && y === s.y)).sort((a, b) => Math.hypot(a[0] - s.x, a[1] - s.y) - Math.hypot(b[0] - s.x, b[1] - s.y)); if (l.length && Math.abs(f.x - s.x) + Math.abs(f.y - s.y) > 1) [f.x, f.y] = l[0] } continue }
    for (let n = KIND[f.k].fast ? 2 : 1; n > 0; n--) { if (Math.abs(f.x - s.x) + Math.abs(f.y - s.y) === 1) break; const l = Object.values(DIR).map(([a, b]) => [f.x + a, f.y + b]).filter(([x, y]) => !solid(s, x, y) && !foeAt(s, x, y) && !(x === s.x && y === s.y) && !s.warps.some((w) => w.x === x && w.y === y)); if (!l.length) break; const want = f.k === 'archer' || f.k === 'mage' || f.k === 'caller' ? 3 : 0; l.sort((a, b) => Math.abs(D[K(...a)] - want) - Math.abs(D[K(...b)] - want)); const c = KIND[f.k].fast && rnd(s) < 0.3 ? pick(s, l) : l[0]; if (want && Math.abs(D[K(...c)] - want) >= Math.abs(D[K(f.x, f.y)] - want)) break; f.x = c[0]; f.y = c[1] }
  }
  if (s.belts.length) for (const f of s.foes) if (f.hp > 0 && !f.aim && f.k !== 'boss' && !f.under) carry(s, f)
}
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); emit(s, 'boon', { b: k }); if (s.nest) { s.nest = false; offerNow(s, BOONS); return } s.offer = null; s.phase = 'fork'; if (s.back) { s.phase = 'hero'; s.back = null; s.ways = null; return } if (s.goal && s.map && s.floor === s.goal - 1) { s.phase = 'hero'; floor(s); return } const l = ['vault', 'spring', 'nest', 'altar', 'shop']; while (l.length > 2) l.splice(int(s, l.length), 1); s.ways = ['hall', ...l] }
function gain(s, k) { s.boons[k] = has(s, k) + 1; if (k === 'heart') { s.max++; heal(s, 2) } if (k === 'cblade') { s.max = Math.max(1, s.max - 1); s.hp = Math.min(s.hp, s.max) } }
export function chooseWay(s, i) { if (s.phase !== 'fork' || !s.ways?.[i]) return; s.way = s.ways[i]; s.ways = null; emit(s, 'way', { w: s.way }); floor(s) }
/** at a camp (every third floor): home with everything */
export const camp = (s) => s.floor % 3 === 0
export function leave(s) { if (s.phase !== 'pick') return; s.home = true; s.kept = s.loot; s.over = true; s.phase = 'end'; emit(s, 'home') }
export function step(s, dt = DT) {
  if (s.over || s.phase === 'pick' || s.phase === 'fork') return; s.t += dt; s.pt += dt
  if (s.phase === 'foe' && s.pt > 0.13) { foes(s); s.foes = s.foes.filter((f) => f.hp > 0); s.phase = 'hero'; s.pt = 0 }
  if (s.phase === 'down' && s.pt > 0.55) { if (s.goal && s.floor >= s.goal) { s.won = s.home = s.over = true; s.kept = s.loot; s.phase = 'end'; emit(s, 'won'); return } offerNow(s, BOONS) }
}
/** does a crate stand here that would strike a foe when pushed this way (also shown on the screen) */
export function kickable(s, x, y, dx, dy) { if (!s.items.some((q) => q.k === 'crate' && q.x === x && q.y === y)) return null; for (let a = x + dx, b = y + dy; ; a += dx, b += dy) { const f = foeAt(s, a, b); if (f && !f.under) return f; if (f || solid(s, a, b) || s.items.some((q) => q.x === a && q.y === b) || s.warps.some((q) => q.x === a && q.y === b) || (a === s.stairs.x && b === s.stairs.y)) return null } }
/** a careful walker for tests: looks one step ahead */
export function bot(s, skill = 1) {
  if (s.phase === 'fork') { chooseWay(s, s.hp < s.max * 0.6 && s.ways.includes('spring') ? s.ways.indexOf('spring') : 0); return } if (s.phase !== 'hero') return; const danger = (x, y) => s.env?.a.some(([a, b]) => a === x && b === y) || s.foes.some((f) => f.hp > 0 && aimNow(s, f)?.some(([a, b]) => a === x && b === y)) || s.items.some((q) => q.k === 'spike' && q.x === x && q.y === y), D = reach(s, s.x, s.y); for (const i of [0, 1]) { if (s.power < needOf(s, i) || rnd(s) > skill * 0.6) continue; const k = skillsOf(s)[i], B = SKILL[k].dir ? Object.keys(DIR) : ['up']; let b = null; for (const d of B) { const n = cellsOf(s, k, d).filter(([x, y]) => foeAt(s, x, y)).reduce((a, [x, y]) => a + (foeAt(s, x, y).k === 'boss' ? 2 : 1), 0); if (n > (b?.[0] || 0)) b = [n, d] } if (b && (b[0] > 1 || s.foes.length < 3)) { if (SKILL[k].dir) { s.arm = i; if (act(s, b[1])) return; s.arm = null } else if (arm(s, i)) return } }
  const belt = (x, y) => { const w = s.warps.findIndex((q) => q.x === x && q.y === y); if (w >= 0) { const o = s.warps[1 - w]; return foeAt(s, o.x, o.y) ? [x, y] : [o.x, o.y] } const b = s.belts.find((z) => z.x === x && z.y === y); return b && !solid(s, x + b.d[0], y) && !foeAt(s, x + b.d[0], y) ? [x + b.d[0], y] : [x, y] }, up = s.foes.filter((f) => !f.under), goal = s.open ? [s.stairs] : up.length ? up : s.foes, G = goal.map((g) => reach(s, g.x, g.y, true, true)); let best = null; const from = []; if (!s.open) for (const q of s.items) if (q.k === 'crate') for (const [a, b] of Object.values(DIR)) if (kickable(s, q.x, q.y, a, b) && D[K(q.x - a, q.y - b)] >= 0 && inside(s, q.x - a, q.y - b) && D[K(q.x - a, q.y - b)] <= 3) from.push([q.x - a, q.y - b])
  for (const d of [...Object.keys(DIR), 'wait']) { const [dx, dy] = DIR[d] || [0, 0], x = s.x + dx, y = s.y + dy; if (kickable(s, x, y, dx, dy) && !danger(s.x, s.y) && rnd(s) < skill) { const v = 8; if (!best || v > best[0]) best = [v, d]; continue } if (inside(s, x, y) && s.items.some((q) => q.k === 'crate' && q.x === x && q.y === y)) { const v = -0.2 - Math.min(...G.map((g) => (g[K(x, y)] < 0 ? 99 : g[K(x, y)]))) - (danger(s.x, s.y) ? 12 : 0); if (!best || v > best[0]) best = [v, d]; continue } if (solid(s, x, y)) continue; const f = foeAt(s, x, y), [sx, sy] = f ? [s.x, s.y] : belt(x, y); if (f?.under) continue; let v = -Math.min(...G.map((g) => (g[K(sx, sy)] < 0 ? 99 : g[K(sx, sy)]))); if (f) { const n = 1 + has(s, 'blade'); v += 3 + (f.hp <= n ? 6 : 0) } if (rnd(s) < skill && danger(sx, sy) && !(f && f.hp <= 1 + has(s, 'blade') && f.aim)) v -= 12; if (!f && from.length) v += (4 - Math.min(4, ...from.map(([a, b]) => Math.abs(a - sx) + Math.abs(b - sy)))) * 1.2 * skill; v += rnd(s) * 0.5; if (!best || v > best[0]) best = [v, d] } void D; act(s, best[1])
}
