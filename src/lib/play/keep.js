/**
 * ป้อมกันเมือง, the stages (owner 25 Dec 2026: "like Kingdom Rush"). He chooses the kind of a tower and its place, every tower splits into
 * two at its fourth step and learns a skill, a camp sends soldiers who hold the enemy on the road, he himself walks among them as the hero. Eight roads, some with two entrances. Every wave is shown before it comes; calling it early pays. The endless game with
 * random towers that melt stays in fort.js.
 * Round three (owner 26 Dec 2026): the gate can be shielded at the right moment (nothing gets in and the enemy is thrown back), some dig and
 * cannot be hit until they come up, two mage towers side by side join by a current that burns what walks through.
 * Round four (27 Dec 2026): three powder barrels stand beside the road. A tap lights the fuse, one burst can set off the next; new ones after every third wave.
 */
import { DT, seedOf, rnd, clamp, emit } from './kit.js'
import { outfit, offerNow } from './outfit.js'

export const W = 100, H = 142
/** the roads, in the order of the lands; the last point is the gate */
export const ROADS = {
  meadow: [[[-6, 20], [78, 20], [78, 52], [20, 52], [20, 88], [80, 88], [80, 118], [50, 118], [50, 134]]],
  forest: [[[24, -6], [24, 34], [76, 34], [76, 68], [18, 68], [18, 104], [62, 104], [62, 134]]],
  mine: [[[106, 18], [50, 18], [50, 46], [14, 46], [14, 80], [58, 80], [58, 58], [86, 58], [86, 110], [36, 110], [36, 134]]],
  swamp: [[[-6, 24], [40, 24], [40, 62], [72, 62], [72, 100], [50, 100], [50, 134]], [[106, 34], [72, 34], [72, 62], [72, 100], [50, 100], [50, 134]]],
  desert: [[[-6, 16], [30, 40], [70, 28], [84, 58], [46, 74], [14, 96], [46, 118], [80, 112], [80, 134]]],
  snow: [[[16, -6], [16, 44], [50, 60], [50, 100], [78, 116], [78, 134]], [[84, -6], [84, 44], [50, 60], [50, 100], [78, 116], [78, 134]]],
  volcano: [[[50, -6], [50, 26], [16, 40], [16, 76], [50, 92], [84, 76], [84, 44], [66, 44], [66, 62], [36, 62], [36, 112], [60, 134]]],
  shadow: [[[-6, 30], [44, 30], [44, 56], [14, 74], [14, 108], [50, 108], [50, 134]], [[106, 30], [62, 30], [62, 56], [86, 74], [86, 108], [50, 108], [50, 134]]],
}
const lanes = (l) => l.map((R) => { const seg = R.slice(1).map((p, i) => ({ a: R[i], b: p, l: Math.hypot(p[0] - R[i][0], p[1] - R[i][1]) })); return { R, seg, long: seg.reduce((a, q) => a + q.l, 0) } })
const LANES = Object.fromEntries(Object.entries(ROADS).map(([m, l]) => [m, lanes(l)]))
export function at(map, lane, d) { const L = LANES[map][lane] || LANES[map][0]; let q = Math.max(0, d); for (const e of L.seg) { if (q <= e.l) return [e.a[0] + ((e.b[0] - e.a[0]) * q) / e.l, e.a[1] + ((e.b[1] - e.a[1]) * q) / e.l]; q -= e.l } return L.R[L.R.length - 1] }
export const longOf = (map, lane) => (LANES[map][lane] || LANES[map][0]).long
/** the point of the roads nearest to a place, and how far it is */
export function near(map, x, y) { let b = null; LANES[map].forEach((L, li) => { let d0 = 0; for (const e of L.seg) { const vx = e.b[0] - e.a[0], vy = e.b[1] - e.a[1], u = clamp(((x - e.a[0]) * vx + (y - e.a[1]) * vy) / (e.l * e.l), 0, 1), px = e.a[0] + vx * u, py = e.a[1] + vy * u, d = Math.hypot(px - x, py - y); if (!b || d < b.d) b = { x: px, y: py, d, lane: li, at: d0 + u * e.l }; d0 += e.l } }); return b }
/** building places: next to the road, where they see most of it, never closer than a thumb */
export const SPOTS = Object.fromEntries(Object.keys(ROADS).map((m) => {
  const c = []; for (let y = 8; y <= 128; y += 3) for (let x = 8; x <= 92; x += 3) { const n = near(m, x, y); if (n.d < 8.6 || n.d > 12.5) continue; let v = 0; LANES[m].forEach((L, li) => { for (let d = 0; d < L.long; d += 4) { const [a, b] = at(m, li, d); if (Math.hypot(a - x, b - y) < 24) v += 1 / LANES[m].length + 0.3 } }); c.push({ x, y, v }) }
  c.sort((a, b) => b.v - a.v || a.y - b.y || a.x - b.x); const o = []; for (const p of c) if (o.length < 12 && o.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= 15.5)) o.push({ x: p.x, y: p.y }); return [m, o.sort((a, b) => a.y - b.y || a.x - b.x)]
}))

/** barrels of powder: close to the road, away from the building places, the gate and each other. How far the burst goes, how long the fuse burns */
export const KEG = { r: 15, fuse: 0.55, n: 3 }
export const KEGS = Object.fromEntries(Object.keys(ROADS).map((m) => {
  const c = []; for (let y = 14; y <= 118; y += 2) for (let x = 8; x <= 92; x += 2) { const n = near(m, x, y); if (n.d < 5.6 || n.d > 8 || n.at < 26 || longOf(m, n.lane) - n.at < 26 || SPOTS[m].some((q) => Math.hypot(q.x - x, q.y - y) < 11.5)) continue; let v = 0; LANES[m].forEach((L, li) => { for (let d = 0; d < L.long; d += 3) { const [a, b] = at(m, li, d); if (Math.hypot(a - x, b - y) < 15) v++ } }); c.push({ x, y, v, u: n.at / longOf(m, n.lane) }) }
  c.sort((a, b) => b.v - a.v || a.y - b.y || a.x - b.x); const o = []; for (const far of [34, 26, 18]) for (const p of c) if (o.length < KEG.n && o.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= far)) o.push({ x: p.x, y: p.y }); return [m, o]
}))

/** ph = body, stopped by armour · mg = magic, stopped by resistance · air: can it shoot at what flies */
export const KIND = {
  bow: { th: 'Archer Tower', c: '#fde68a', d: 'ยิงไว โดนตัวบินได้', cost: 70, dmg: 8, cd: 0.7, r: 26, ty: 'ph', air: 1, br: ['snipe', 'venom'] },
  camp: { th: 'Barracks', c: '#93c5fd', d: 'ทหาร 3 นายออกไปขวางถนน', cost: 70, dmg: 4, cd: 1, r: 24, hp: 46, ty: 'ph', br: ['guard', 'blade'] },
  bolt: { th: 'Mage Tower', c: '#c4b5fd', d: 'ทะลุเกราะ โดนตัวบินได้', cost: 100, dmg: 21, cd: 1.6, r: 24, ty: 'mg', air: 1, br: ['storm', 'rune'] },
  fire: { th: 'Cannon', c: '#fb923c', d: 'ระเบิดเป็นวง ยิงตัวบินไม่ได้', cost: 120, dmg: 22, cd: 2.4, r: 23, splash: 9, ty: 'ph', br: ['lava', 'quake'] },
  ice: { th: 'Ice Tower', c: '#7dd3fc', d: 'ทำให้ทั้งกลุ่มช้าลง', cost: 80, dmg: 6, cd: 1.5, r: 21, splash: 11, slow: 0.35, ty: 'mg', air: 1, br: ['frost', 'hail'] },
}
/** the fourth step: two ways, each with a skill he can buy twice */
export const BRANCH = {
  snipe: { of: 'bow', th: 'Sniper Tower', d: 'ยิงไกลมาก นัดเดียวหนัก', sk: 'ยิงหัว', sd: 'ทุก 5 นัด แรง 4 เท่า', e: '🎯' }, venom: { of: 'bow', th: 'Poison Tower', d: 'ยิง 3 ดอกพร้อมกัน ติดพิษ', sk: 'พิษแรง', sd: 'พิษเจ็บขึ้นเท่าตัว', e: '☠️' },
  guard: { of: 'camp', th: 'Knight Keep', d: 'ทหารหนา ฟื้นตัวเอง', sk: 'โล่ใหญ่', sd: 'ลดดาเมจที่โดนครึ่งหนึ่ง', e: '🛡️' }, blade: { of: 'camp', th: 'Blade Camp', d: 'ทหารตีแรงและไว', sk: 'ฟันหมุน', sd: 'ฟันโดนทุกตัวรอบ ๆ', e: '⚔️' },
  storm: { of: 'bolt', th: 'Storm Tower', d: 'ฟ้าแล่นต่อ 4 ตัว', sk: 'ฟ้าแรง', sd: 'แล่นต่อเพิ่ม 3 ตัว', e: '⚡' }, rune: { of: 'bolt', th: 'Dark Rune Tower', d: 'นัดหนัก ทำลายเกราะถาวร', sk: 'คำสาป', sd: 'ตัวที่โดนเจ็บจากทุกอย่าง +25%', e: '🔮' },
  lava: { of: 'fire', th: 'Lava Furnace', d: 'ทิ้งพื้นไฟไว้บนถนน', sk: 'ลาวาเดือด', sd: 'พื้นไฟอยู่นานและกว้างขึ้น', e: '🔥' }, quake: { of: 'fire', th: 'Giant Mortar', d: 'ยิงไกล ระเบิดกว้าง ศัตรูมึน', sk: 'แรงสะเทือน', sd: 'มึนนานขึ้นเท่าตัว', e: '💥' },
  frost: { of: 'ice', th: 'Frost Tower', d: 'แช่แข็งทั้งกลุ่ม', sk: 'น้ำแข็งแตก', sd: 'ตัวที่แข็งโดนตีเจ็บขึ้น 50%', e: '🧊' }, hail: { of: 'ice', th: 'Blizzard Tower', d: 'หิมะตกรอบหอไม่หยุด', sk: 'ลมหนาว', sd: 'ช้าลงถึงครึ่งหนึ่ง', e: '❄️' },
}
export const POW = [0, 1, 1.75, 2.9, 4.6], PAY = [0, 1, 1.25, 1.9, 2.9], SKILL_PAY = [2, 2.8]
/** v = steps a second · arm/res: part of the blow that is stopped · bite = what the gate loses */
export const FOES = {
  small: { th: 'ตัวเล็ก', hp: 38, v: 9.5, coin: 5, bite: 1, r: 3.6, dmg: 3 }, fast: { th: 'วิ่งไว', hp: 27, v: 17, coin: 5, bite: 1, r: 3.2, dmg: 2 }, tank: { th: 'เกราะหนา', hp: 150, v: 6.5, coin: 15, bite: 2, r: 5, dmg: 9, arm: 0.55 },
  fly: { th: 'ตัวบิน', hp: 46, v: 11, coin: 8, bite: 1, r: 3.6, dmg: 0, air: 1 }, mage: { th: 'กันเวท', hp: 85, v: 8, coin: 11, bite: 1, r: 4, dmg: 7, res: 0.7 }, heal: { th: 'หมอผี', hp: 80, v: 7.5, coin: 13, bite: 1, r: 4, dmg: 3, res: 0.3 },
  dig: { th: 'มุดดิน', hp: 72, v: 8.5, coin: 10, bite: 1, r: 4, dmg: 5 },
  split: { th: 'แตกร่าง', hp: 90, v: 8, coin: 6, bite: 1, r: 4.6, dmg: 5 }, boss: { th: 'หัวหน้า', hp: 1500, v: 4.6, coin: 120, bite: 8, r: 8, dmg: 30, arm: 0.25 },
}
/** who comes, in this order; the boss with a trick of its own at the end */
export const ARMY = {
  meadow: { l: ['small', 'small', 'fast', 'small', 'tank'], boss: 'split', th: 'ราชาสไลม์แตกตัวเป็นฝูง' }, forest: { l: ['small', 'fast', 'fly', 'small', 'tank', 'fly'], boss: 'jam', th: 'เอนท์ใช้รากรัดป้อม' },
  mine: { l: ['small', 'tank', 'dig', 'fly', 'tank', 'mage'], boss: 'shield', th: 'มังกรผลึกกางโล่กันอาวุธ' }, swamp: { l: ['split', 'small', 'fly', 'heal', 'split', 'tank'], boss: 'mend', th: 'เจ้าหนองฟื้นพลังตัวเอง' },
  desert: { l: ['fast', 'small', 'dig', 'fast', 'tank', 'fly', 'mage'], boss: 'rush', th: 'สฟิงซ์วาร์ปไปข้างหน้า' }, snow: { l: ['small', 'tank', 'mage', 'fly', 'heal', 'tank'], boss: 'freeze', th: 'มังกรน้ำแข็งแช่แข็งป้อม' },
  volcano: { l: ['small', 'split', 'fly', 'heal', 'tank', 'fast', 'mage'], boss: 'burn', th: 'มังกรแดงเผาทหารทั้งแถว' }, shadow: { l: ['fast', 'mage', 'fly', 'split', 'heal', 'tank'], boss: 'shade', th: 'จอมมารเงาหายตัวและเรียกฝูง' },
}
const N0 = { small: 7, fast: 7, tank: 2.4, fly: 5, mage: 3.4, heal: 2.4, split: 4, dig: 3.6 }, ORDER = Object.keys(ROADS)
/** everything that comes in wave w (1…n): [[kind, how many, road]], always the same for a land, so it can be shown and learnt */
export function waveOf(map, w, n) {
  const A = ARMY[map], l = A.l, two = ROADS[map].length > 1, grow = 0.72 + w * 0.13, a = l[(w - 1) % l.length], b = l[(w * 2 + 1) % l.length], o = [[a, Math.max(1, Math.round(N0[a] * grow)), two ? w % 2 : 0]]
  if (w > 2) o.push([b, Math.max(1, Math.round(N0[b] * grow * (w > 6 ? 0.75 : 0.5))), two ? (w + 1) % 2 : 0]); if (w > 5 && w % 2) o.push(['small', Math.round(3 * grow), two ? w % 2 : 0]); if (w === n) o.push(['boss', 1, 0]); return o
}
export const TOP = 4
export const BOONS = {
  bow: { th: 'Iron Arrows', d: 'หอธนูแรงขึ้น 25%', e: '🏹', max: 3 }, camp: { th: 'Soldier Armor', d: 'ทหารและฮีโร่อึดขึ้น 30%', e: '🛡️', max: 3 }, bolt: { th: 'Mage Crystal', d: 'หอเวทแรงขึ้น 25%', e: 'sk_storm', max: 3 }, fire: { th: 'Fine Powder', d: 'ปืนใหญ่แรงขึ้น 25% วงกว้างขึ้น', e: '💥', max: 3 }, ice: { th: 'North Wind', d: 'หอน้ำแข็งช้านานขึ้นและแรงขึ้น 40%', e: '🧊', max: 3 },
  coin: { th: 'City Bank', d: 'เหรียญจากศัตรู +15%', e: '🪙', max: 4 }, wall: { th: 'Gate Repair', d: 'ประตูเมือง +4', e: '🏰' }, star: { th: 'Rapid Meteor', d: 'ดาวตกพร้อมไวขึ้น 25% และแรงขึ้น 35%', e: '☄️', max: 3 }, reach: { th: 'High Tower', d: 'ทุกป้อมมองไกลขึ้น 8%', e: '🔍', max: 3 }, hero: { th: 'Fighter Heart', d: 'ฮีโร่ตีแรงขึ้น 40% สกิลพร้อมไวขึ้น', e: '👑', max: 3 }, twin: { th: 'City Engineer', d: 'อัปเกรดป้อมถูกลง 10%', e: '🔨', max: 3 },
  pin: { th: 'Flame Spear', d: 'ธนูจุดไฟ ตัวที่โดนไหม้ต่อ', e: '🌋', max: 1, mix: ['bow', 'fire'] }, hail: { th: 'Blizzard', d: 'หอเวทฟาดตัวที่ช้าอยู่ แรงขึ้น 60%', e: 'em_storm', max: 1, mix: ['bolt', 'ice'] }, rally: { th: 'Hero Army', d: 'ทหารตีแรงขึ้นเท่าตัว', e: '⚔️', max: 1, mix: ['camp', 'hero'] }, shower: { th: 'Meteor Shower', d: 'ดาวตกตกซ้ำอีก 2 ลูก', e: 'mat_star', max: 1, mix: ['star', 'reach'] },
}
const law = (s, k, d = 0) => s.law?.[k] ?? d, has = (s, k) => s.boons[k] || 0
/** opt.waves: hold that many · opt.hard 0…: tougher enemies · opt.guards: his raised monsters; the hero is he himself, the first of them lends him its power */
export function init(seed, opt = {}) {
  const map = ROADS[opt.map] ? opt.map : 'meadow', hard = Math.max(0, opt.hard || 0)
  const s = { keep: 1, road: map, goal: opt.waves || 10, hard, rs: seedOf(seed), t: 0, ev: [], wave: 0, gap: 0, gate: 20, max: 20, coin: Math.round(210 + hard * 14 + (opt.waves < 8 ? 60 : 0)), bought: 0, tows: [], foes: [], men: [], shots: [], fires: [], queue: [], cdM: 0, cdR: 0, cdG: 0, kegs: KEGS[map].map((q) => ({ ...q, at: 0, on: true })), booms: 0, wardT: -9, warded: 0, arc: 0, score: 0, kills: 0, early: 0, boons: {}, offer: null, phase: 'play', over: false, id: 1 }
  outfit(s, opt, BOONS, gain); s.city = opt.city || null; if (s.city) { s.gate += s.city.max - 20; s.coin += s.city.coin || 0; s.P *= 1 + (s.city.tower || 0) } s.gate += s.kit.life * 2; s.max = s.gate; if (s.city) { s.spare = s.gate - s.city.max; s.gate -= s.city.max - s.city.hp; s.from = s.gate } const g = opt.guards?.[0], G = LANES[map][0], [hx, hy] = at(map, 0, G.long * 0.6), p = g?.pow || 1
  s.men.push(s.hero = { id: s.id++, hero: 1, pow: p, x: hx, y: hy, rx: hx, ry: hy, max: Math.round(150 * (0.7 + p * 0.3) * (1 + 0.3 * has(s, 'camp'))), hp: 0, dmg: 11 * (0.7 + p * 0.3), cd: 0, r: 11, sk: 8, foe: 0, down: 0 }); s.hero.hp = s.hero.max; s.hero = s.hero.id; return s
}
export const heroOf = (s) => s.men.find((m) => m.hero)
function gain(s, k) { s.boons[k] = has(s, k) + 1; if (k === 'wall') { s.gate += 4; if (s.from != null) s.gate = Math.min(s.gate, s.max); s.max = Math.max(s.max, s.gate) } if (k === 'camp') for (const m of s.men || []) { m.max = Math.round(m.max * 1.3); m.hp = Math.round(m.hp * 1.3) } }
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); s.offer = null; s.phase = 'play'; emit(s, 'boon', { b: k }) }

/* ---------- what he does ---------- */
export const spotsOf = (s) => SPOTS[s.road]
export const costOf = (s, k) => Math.round(KIND[k].cost * (1 - law(s, 'cheap')))
/** the price of the next step of a tower: a level, a branch, a skill; 0 = nothing left */
export const nextCost = (s, t) => (t.l < 4 ? Math.round((KIND[t.k].cost * PAY[t.l + 1] * (1 - 0.1 * has(s, 'twin'))) / 5) * 5 : (t.sk || 0) < 2 ? Math.round((KIND[t.k].cost * SKILL_PAY[t.sk || 0] * (1 - 0.1 * has(s, 'twin'))) / 5) * 5 : 0)
export function build(s, spot, k) {
  const c = costOf(s, k), P = spotsOf(s)[spot]; if (s.over || !P || !KIND[k] || s.coin < c || s.tows.some((t) => t.spot === spot)) return null; s.coin -= c; s.bought++
  const t = { id: s.id++, k, l: 1, br: null, sk: 0, spot, x: P.x, y: P.y, cd: 0.4, born: s.t, paid: c, n: 0, jam: 0 }; if (k === 'camp') { const n = near(s.road, P.x, P.y); t.rx = n.x; t.ry = n.y } s.tows.push(t); if (k === 'camp') recruit(s, t); emit(s, 'call', { x: P.x, y: P.y, t: k }); return t
}
export function upgrade(s, id, br = null) {
  const t = s.tows.find((q) => q.id === id), c = t && nextCost(s, t); if (!c || s.over || s.coin < c || (t.l === 3 && !KIND[t.k].br.includes(br))) return false; s.coin -= c; t.paid += c
  if (t.l < 4) { t.l++; if (t.l === 4) t.br = br } else t.sk++; t.born = s.t; if (t.k === 'camp') recruit(s, t); emit(s, 'merge', { x: t.x, y: t.y, l: t.l, t: t.k, br: t.br, sk: t.sk }); return true
}
export const sellFor = (t) => Math.round(t.paid * 0.65)
export function sell(s, id) { const t = s.tows.find((q) => q.id === id); if (!t || s.over) return false; s.coin += sellFor(t); s.tows = s.tows.filter((q) => q !== t); s.men = s.men.filter((m) => m.camp !== id); emit(s, 'sold', { x: t.x, y: t.y, g: sellFor(t) }); return true }
/** where the soldiers of a camp stand: anywhere on the road the camp can see */
export function rally(s, id, x, y) { const t = s.tows.find((q) => q.id === id), n = near(s.road, x, y); if (!t || t.k !== 'camp' || Math.hypot(n.x - t.x, n.y - t.y) > reachOf(s, t) + 2) return false; t.rx = n.x; t.ry = n.y; post(s, t); emit(s, 'rally', { x: n.x, y: n.y }); return true }
export function go(s, x, y) { const h = heroOf(s); if (!h || s.over) return false; h.rx = clamp(x, 4, W - 4); h.ry = clamp(y, 4, H - 6); h.foe = 0; emit(s, 'go', { x: h.rx, y: h.ry }); return true }
export const CD = { M: 26, R: 16, H: 18, G: 12 }, WARD = 0.8, THROWS = 3 // the same one is thrown back three times, then it breaks through
/** how long until the first of them reaches the gate, as they walk now */
export function arrival(s) { let b = 99; for (const f of s.foes) if (f.hp > 0 && !f.by && !(f.stun > 0)) b = Math.min(b, (longOf(s.road, f.lane) - f.d) / Math.max(0.5, f.v * (f.slow > 0 ? 1 - f.sl : 1))); return b }
/** the shield of the gate: up for a moment. Whoever arrives in it is thrown back and does nothing; a good moment makes it ready again sooner */
export function ward(s) { if (s.over || s.phase !== 'play' || s.cdG > 0) return false; s.cdG = CD.G * (1 - (s.city?.ward || 0)); s.wards = (s.wards || 0) + 1; s.wardT = s.t + WARD; s.wardN = 0; emit(s, 'ward', {}); return true }
/** mage towers that stand side by side */
export const LINK = 27
export function linksOf(s) { const l = s.tows.filter((t) => t.k === 'bolt' && !(t.jam > s.t)), o = []; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (Math.hypot(l[i].x - l[j].x, l[i].y - l[j].y) <= LINK) o.push([l[i], l[j]]); return o }
function current(s, dt) { s.arc -= dt; if (s.arc > 0) return; s.arc = 0.4; for (const [a, b] of linksOf(s)) { const px = b.x - a.x, py = b.y - a.y, L = px * px + py * py, n = (dmgOf(s, a) + dmgOf(s, b)) * 0.1; for (const f of [...s.foes]) { if (f.hp <= 0 || f.hide > s.t) continue; const u = clamp(((f.x - a.x) * px + (f.y - a.y) * py) / L, 0, 1); if (Math.hypot(a.x + px * u - f.x, a.y + py * u - f.y) < 2.4 + f.r * 0.6) { hit(s, f, n, 'mg', '#c4b5fd'); emit(s, 'arc', { x: f.x, y: f.y }) } } } }
export function meteor(s, x, y) { if (s.over || s.phase !== 'play' || s.cdM > 0) return false; s.cdM = (CD.M * (1 - (s.city?.call || 0))) / (1 + 0.25 * has(s, 'star')); const n = (70 + s.wave * 16) * hpMul(s) * (1 + 0.35 * has(s, 'star')); for (let i = 0; i < 1 + 2 * has(s, 'shower'); i++) s.shots.push({ k: 'meteor', x: x + (i ? (rnd(s) - 0.5) * 16 : 0), y: y + (i ? (rnd(s) - 0.5) * 16 : 0), t: -i * 0.22, d: 0.45, n: i ? n * 0.6 : n }); emit(s, 'cast', { x, y }); return true }
/** a tap on a barrel: the fuse burns, then everybody near is hit, whatever armour he wears; a barrel in the burst goes up too */
export function light(s, i, quick = false) { const q = s.kegs[i]; if (s.over || s.phase !== 'play' || !q?.on || q.at) return false; q.at = s.t + (quick ? 0.16 : KEG.fuse); if (!quick) emit(s, 'fuse', { x: q.x, y: q.y }); return true }
/** how many stand in the reach of a barrel now */
export const crowd = (s, q) => s.foes.filter((f) => f.hp > 0 && !(f.hide > s.t) && Math.hypot(f.x - q.x, f.y - q.y) < KEG.r).length
function kegs(s) { s.kegs.forEach((q) => { if (!q.on || !q.at || q.at > s.t) return; q.on = false; q.at = 0; s.booms++; const n = s.kills; emit(s, 'keg', { x: q.x, y: q.y, r: KEG.r }); boom(s, q.x, q.y, KEG.r, (30 + s.wave * 6) * hpMul(s), '', '#fdba74', (f) => { f.stun = Math.max(f.stun, f.t === 'boss' ? 0.2 : 0.7) }); if (s.kills - n > 1) emit(s, 'many', { x: q.x, y: q.y, n: s.kills - n }); s.kegs.forEach((o, j) => { if (o.on && !o.at && Math.hypot(o.x - q.x, o.y - q.y) < KEG.r + 8) light(s, j, true) }) }) }
/** two farmers with forks: they hold the road for a while */
export function help(s, x, y) { if (s.over || s.phase !== 'play' || s.cdR > 0) return false; const n = near(s.road, x, y); s.cdR = CD.R * (1 - (s.city?.call || 0)); for (let i = 0; i < 2; i++) s.men.push({ id: s.id++, temp: s.t + 14, x: n.x + i * 4 - 2, y: n.y, rx: n.x + i * 4 - 2, ry: n.y, hp: 40 + s.wave * 5, max: 40 + s.wave * 5, dmg: 4 + s.wave * 0.5, cd: 0, r: 9, foe: 0, down: 0, i }); emit(s, 'help', { x: n.x, y: n.y }); return true }
/** the hero strikes the ground */
export function stomp(s) { const h = heroOf(s); if (!h || h.down > 0 || h.sk > 0 || s.over || s.phase !== 'play') return false; h.sk = CD.H / (1 + 0.2 * has(s, 'hero')); h.act = s.t; for (const f of s.foes) if (!f.air && Math.hypot(f.x - h.x, f.y - h.y) < 15) { hit(s, f, h.dmg * (3.2 + s.wave * 0.35) * (1 + 0.4 * has(s, 'hero')), 'mg', '#fde047'); f.stun = Math.max(f.stun, f.t === 'boss' ? 0.6 : 1.6) } emit(s, 'stomp', { x: h.x, y: h.y }); return true }
/** what the city lost in this night: the shield he brought goes first (Siege) */
export const cityLoss = (s) => (s.city ? Math.max(0, Math.min(s.city.hp, s.from - Math.max(0, s.gate) - s.spare)) : 0)
/** the next wave now: every second he does not wait is a coin */
export function early(s) { if (s.over || s.phase !== 'play' || s.wave >= s.goal || s.queue.length) return false; const c = s.wave ? Math.round(Math.min(s.gap, 20)) : 0; if (c) { s.coin += c; s.early++ } s.gap = 0; emit(s, 'early', { c }); send(s); return true }
export const upNext = (s) => (s.wave < s.goal ? waveOf(s.road, s.wave + 1, s.goal) : null)

/* ---------- how it goes ---------- */
/** measured with bots: a long road with one entrance gives more time than a short one with two */
const ROAD_HP = { meadow: 1.55, forest: 1.5, mine: 1.35, swamp: 1.12, desert: 1.18, snow: 0.72, volcano: 1.25, shadow: 0.7 }
/** the barrels of round four, given back to the enemy */
const TOUGH = 1.09, hpMul = (s) => TOUGH * ROAD_HP[s.road] * (1 + s.hard * 0.2) * (1 + Math.max(0, s.wave - 1) * 0.085)
export const reachOf = (s, t) => KIND[t.k].r * (1 + (t.l - 1) * 0.05) * (t.br === 'snipe' || t.br === 'quake' ? 1.5 : 1) * (1 + 0.08 * has(s, 'reach')) * law(s, 'sight', 1)
export const dmgOf = (s, t) => KIND[t.k].dmg * POW[t.l] * s.P * (1 + { bow: 0.25, bolt: 0.25, fire: 0.25, ice: 0.4 }[t.k] * has(s, t.k) || 1) * (s.law?.weak === t.k ? 1.35 : s.law?.firm === t.k ? 0.7 : 1)
const statOf = (s, t) => { const k = KIND.camp, b = t.br; return { max: Math.round(k.hp * [0, 1, 1.7, 2.7, b === 'guard' ? 6 : 3.8][t.l] * (1 + 0.3 * has(s, 'camp')) * (1 + s.kit.pow)), dmg: k.dmg * [0, 1, 1.8, 3, b === 'blade' ? 7 : 4][t.l] * s.P * (1 + has(s, 'rally')) } }
/** what a tower does per blow, for the card he reads before he pays: the same numbers the fight uses */
export function numsOf(s, t) {
  if (t.k === 'camp') { const c = statOf(s, t); return { hp: c.max, dmg: Math.round(c.dmg), every: t.br === 'blade' ? 0.7 : 1, n: 3 } }
  const K = KIND[t.k], n = dmgOf(s, t), one = { snipe: 2.6, venom: 0.55, storm: 0.8, rune: 1.35, hail: 0.42 }[t.br] || 1
  return { dmg: Math.round(n * one), every: Math.round((t.br === 'hail' ? 0.5 : K.cd * (t.br === 'snipe' ? 2.2 : t.br === 'quake' ? 1.3 : 1)) * 10) / 10, reach: Math.round(reachOf(s, t)), n: t.br === 'venom' ? 3 : t.br === 'storm' ? 4 + 3 * (t.sk || 0) : 1 }
}
/** what a tower is good at and what beats it (from FOES: armour 55%, resistance 70%, flyers) */
export const GOOD = { bow: ['ตัวบินและตัวกันเวท', 'เกราะหนา'], camp: ['ขวางตัวเดินดินให้ป้อมอื่นยิง', 'ตัวบิน (ข้ามไปได้)'], bolt: ['เกราะหนาและตัวบิน', 'ตัวกันเวท'], fire: ['ฝูงที่เดินมาเป็นกลุ่ม', 'ตัวบิน (ยิงไม่ถึง)'], ice: ['ตัววิ่งไวและกลุ่มใหญ่', 'แรงน้อย ใช้คู่ป้อมอื่น'] }
/** what the skill of a branch does at its first and second step */
export const SKILL_AT = { snipe: ['ทุก 5 นัด แรง 4 เท่า', 'ทุก 5 นัด แรง 6 เท่า'], venom: ['พิษเจ็บ 2 เท่า', 'พิษเจ็บ 3 เท่า'], guard: ['ทหารเจ็บเหลือ 55%', 'ทหารเจ็บเหลือ 30%'], blade: ['ฟันโดนทุกตัวรอบ ๆ', 'วงฟันกว้างขึ้นอีก'], storm: ['แล่นต่อ 7 ตัว', 'แล่นต่อ 10 ตัว'], rune: ['ศัตรูเจ็บขึ้น 25% นาน 4 วินาที', 'ศัตรูเจ็บขึ้น 25% นาน 6 วินาที'], lava: ['พื้นไฟอยู่ 4.5 วินาที', 'พื้นไฟอยู่ 6 วินาที กว้างสุด'], quake: ['มึนนานขึ้น 60%', 'มึนนานขึ้น 120%'], frost: ['ตัวที่แข็งเจ็บขึ้น 50%', 'ตัวที่แข็งเจ็บขึ้น 100%'], hail: ['ช้าลง 43%', 'ช้าลง 51%'] }
function recruit(s, t) { const st = statOf(s, t); for (let i = 0; i < 3; i++) { let m = s.men.find((q) => q.camp === t.id && q.i === i); if (!m) s.men.push((m = { id: s.id++, camp: t.id, i, x: t.x, y: t.y, cd: 0, r: 9, foe: 0, down: 0, hp: 0 })); Object.assign(m, st, { hp: m.down > 0 ? 0 : st.max, br: t.br, sk: t.sk, l: t.l }) } post(s, t) }
function post(s, t) { for (const m of s.men) if (m.camp === t.id) { m.rx = t.rx + [0, -3.4, 3.4][m.i]; m.ry = t.ry + [-2.4, 1.8, 1.8][m.i]; m.foe = 0 } }
function send(s) {
  s.wave++; const l = waveOf(s.road, s.wave, s.goal); let base = 0.3; for (const [k, n0, lane] of l) { const more = (k === 'boss' ? 1 : (law(s, 'more') === k ? 1.3 : 1) * law(s, 'mob', 1) * (s.wave === s.goal ? law(s, 'last', 1) : 1)), n = k === 'boss' && law(s, 'twin') ? 2 : Math.round(n0 * more), gap = { small: 0.85, fast: 0.6, tank: 2.1, fly: 0.9, mage: 1.6, heal: 1.8, split: 1.5, dig: 1.5, boss: 9 }[k]; for (let i = 0; i < n; i++) s.queue.push({ t: k, lane: ROADS[s.road].length > 1 && s.wave === s.goal && k !== 'boss' ? i % 2 : lane, at: s.t + base + i * gap }); base += k === 'boss' ? 0 : 1.6 }
  s.gap = s.wave < s.goal ? 26 : 0; emit(s, 'wave', { n: s.wave, boss: s.wave === s.goal, land: s.road }); s.coin += s.wave > 1 ? 12 : 0
}
function enter(s, q) { const F = FOES[q.t], m = hpMul(s) * (q.t === 'boss' ? (s.goal < 8 ? 0.5 : 0.8) : 1), hp = Math.round(F.hp * m * (q.hp || 1)), [x, y] = at(s.road, q.lane, q.d || 0); const f = { id: s.id++, t: q.t, lane: q.lane, d: q.d || 0, x, y, hp, max: hp, v: F.v * law(s, 'fast', 1), arm: F.arm || 0, res: F.res || 0, air: F.air || 0, r: F.r * (q.hp ? 0.75 : 1), bite: F.bite, coin: q.free ? 2 : F.coin, dmg: F.dmg * (1 + s.hard * 0.12), slow: 0, sl: 0, dot: 0, dn: 0, stun: 0, by: 0, cd: 0, flash: 0, off: ((s.id * 7) % 5) - 2, curse: 0, trick: 6 }; if (law(s, 'firmall')) f.arm = Math.min(0.8, f.arm + law(s, 'firmall')); s.foes.push(f); return f }
function hit(s, f, n, ty, c) {
  if (f.hp <= 0 || f.hide > s.t) return 0; let v = n * (1 - (ty === 'ph' ? f.arm : ty === 'mg' ? f.res : 0)); if (f.shield > s.t && ty === 'ph') v *= 0.1; if (f.curse > s.t) v *= 1.25; if (f.stun > 0 && f.crisp) v *= 1 + 0.5 * f.crisp; f.hp -= v; f.flash = 0.09; emit(s, 'hit', { x: f.x, y: f.y, n: Math.max(1, Math.round(v)), c, id: f.id, block: v < n * 0.5 }); if (f.hp <= 0) fall(s, f); return v
}
function fall(s, f) {
  f.hp = 0; if (f.gone) return; f.gone = true; s.kills++; const g = Math.max(1, Math.round(f.coin * (1 + 0.15 * has(s, 'coin')))); s.coin += g; s.score += Math.round(10 * s.wave * (f.t === 'boss' ? 12 : f.t === 'tank' ? 3 : 1)); emit(s, 'kill', { x: f.x, y: f.y, t: f.t, g })
  if (f.t === 'split') for (let i = 0; i < 2; i++) enter(s, { t: 'small', lane: f.lane, d: Math.max(0, f.d - i * 3), hp: 0.7, free: 1 })
}
const boom = (s, x, y, r, n, ty, c, fn) => { for (const f of [...s.foes]) if (f.hp > 0 && !(ty === 'ph' && f.air && fn !== 'air') && Math.hypot(f.x - x, f.y - y) < r + f.r * 0.5) { hit(s, f, n, ty, c); if (typeof fn === 'function') fn(f) } }
export const fits = (s) => (k) => (KIND[k] ? s.tows.some((t) => t.k === k) || k === 'camp' : k !== 'hero' || !!s.hero)
const slowDown = (s, f, sl, sec) => { if (f.t === 'boss') sl *= 0.5; f.sl = Math.max(f.slow > 0 ? f.sl : 0, sl); f.slow = Math.max(f.slow, sec) }

export function step(s, dt = DT) {
  if (s.over || s.phase === 'pick') return
  s.t += dt; s.cdM = Math.max(0, s.cdM - dt); s.cdR = Math.max(0, s.cdR - dt); s.cdG = Math.max(0, s.cdG - dt)
  if (s.wave >= s.goal && !s.queue.length && !s.foes.length) { s.won = true; s.over = true; emit(s, 'won'); return }
  if (s.wave) { // the first wave waits until he calls it
    const calm = !s.queue.length && !s.foes.length; if (calm && s.wave % 3 === 0 && s.wave < s.goal && s.given !== s.wave) { s.given = s.wave; for (const q of s.kegs) if (!q.on) { q.on = true; q.at = 0; emit(s, 'newkeg', { x: q.x, y: q.y }) } offerNow(s, BOONS, fits(s)); return }
    if (s.wave < s.goal && !s.queue.length) { s.gap -= dt; if (s.gap <= 0) send(s) }
  }
  for (const q of s.queue) if (s.t >= q.at) { q.in = true; enter(s, q) } if (s.queue.some((q) => q.in)) s.queue = s.queue.filter((q) => !q.in)
  foes(s, dt); men(s, dt); towers(s, dt); current(s, dt); shots(s, dt); kegs(s)
  if (law(s, 'quake') && (s.qk = (s.qk || 0) + dt) > law(s, 'quake')) { s.qk = 0; const l = s.tows.filter((t) => t.jam < s.t); if (l.length) { const t = l[Math.floor(rnd(s) * l.length)]; t.jam = s.t + 3; emit(s, 'boom', { x: t.x, y: t.y, r: 8 }); emit(s, 'jam', { x: t.x, y: t.y, th: 'หินถล่มใส่ป้อม' }) } }
  s.foes = s.foes.filter((f) => !f.gone); s.men = s.men.filter((m) => !(m.temp && (m.temp < s.t || m.down > 0)))
}
function foes(s, dt) {
  const man = new Map(s.men.map((m) => [m.id, m]))
  for (const f of [...s.foes]) {
    if (f.hp <= 0) { fall(s, f); continue } f.flash = Math.max(0, f.flash - dt); f.slow = Math.max(0, f.slow - dt); f.stun = Math.max(0, f.stun - dt)
    if (f.dot > 0) { f.hp -= f.dn * dt * (f.t === 'boss' ? 0.6 : 1); f.dot -= dt; if (f.hp <= 0) { fall(s, f); continue } } else if (law(s, 'mend') && f.hp < f.max) f.hp = Math.min(f.max, f.hp + f.max * law(s, 'mend') * dt)
    if (f.t === 'heal') { f.pulse = (f.pulse || 0) + dt; if (f.pulse > 2.6) { f.pulse = 0; let any = false; for (const q of s.foes) if (q !== f && q.hp > 0 && q.hp < q.max && Math.hypot(q.x - f.x, q.y - f.y) < 16) { q.hp = Math.min(q.max, q.hp + 20 * hpMul(s)); any = true } if (any) emit(s, 'mend', { x: f.x, y: f.y }) } }
    if (f.t === 'boss') trick(s, f, dt); if (f.t === 'dig') { const un = !f.by && f.d > 8 && f.d < longOf(s.road, f.lane) - 18 && f.d % 44 > 23; if (un) f.hide = s.t + 0.05; if (un !== !!f.un) { f.un = un; if (!un) f.hide = 0; emit(s, un ? 'dive' : 'surface', { x: f.x, y: f.y }) } }
    if (f.stun > 0) continue; const m = f.by && man.get(f.by); if (f.by && (!m || m.down > 0 || m.foe !== f.id)) f.by = 0
    if (f.by) { if (Math.hypot(m.x - f.x, m.y - f.y) < f.r + 5) { f.cd -= dt; if (f.cd <= 0) { f.cd = 1.1; f.hitAt = s.t; hurt(s, m, f.dmg) } } continue }
    f.d += f.v * (1 - s.kit.calm) * (f.slow > 0 ? 1 - f.sl : 1) * dt; const [x, y] = at(s.road, f.lane, f.d); f.x = x + (f.air ? 0 : f.off * 0.7); f.y = y + (f.air ? 0 : f.off * 0.5)
    if (f.d >= longOf(s.road, f.lane) && s.wardT > s.t && (f.thrown || 0) < THROWS) { f.thrown = (f.thrown || 0) + 1; f.d -= f.t === 'boss' ? 16 : 34; f.stun = Math.max(f.stun, f.t === 'boss' ? 0.2 : 0.7); s.warded++; if (!s.wardN++) s.cdG = Math.min(s.cdG, CD.G * 0.6); const [bx, by] = at(s.road, f.lane, f.d); emit(s, 'thrown', { x: f.x, y: f.y, tx: bx, ty: by }); f.x = bx; f.y = by; hit(s, f, Math.max(12 * hpMul(s), f.max * (f.t === 'boss' ? 0.07 : 0.2)), '', '#a5f3fc'); continue }
    if (f.d >= longOf(s.road, f.lane) && s.cdG <= 0 && (f.at ??= s.t) > s.t - 0.13) { f.d = longOf(s.road, f.lane); continue } // a breath late still counts
    if (f.d >= longOf(s.road, f.lane)) { f.gone = true; s.gate = Math.max(0, s.gate - f.bite); emit(s, 'leak', { x: f.x, y: f.y, n: f.bite }); if (s.gate <= 0) { s.over = true; emit(s, 'over') } }
  }
}
function hurt(s, m, n) { if (m.down > 0) return; m.hp -= n * (m.br === 'guard' ? 0.8 - 0.25 * (m.sk || 0) : 1); if (m.hp <= 0) { m.hp = 0; m.down = m.hero ? 14 : 9; m.foe = 0; emit(s, 'down', { x: m.x, y: m.y, hero: m.hero }) } }
/** what a boss can do besides walking */
function trick(s, f, dt) {
  const A = ARMY[s.road].boss, P = (k, d = {}) => emit(s, 'trick', { x: f.x, y: f.y, b: k, ...d }); f.trick -= dt; if (A === 'split') { const q = f.hp / f.max, n = q < 0.33 ? 2 : q < 0.66 ? 1 : 0; if (n > (f.cut || 0)) { f.cut = n; for (let i = 0; i < 5; i++) enter(s, { t: 'small', lane: f.lane, d: Math.max(0, f.d - 2 - i * 2.4), free: 1 }); P(A) } return }
  if (f.trick > 0) return; f.trick = { jam: 8, shield: 9, mend: 7, rush: 8, freeze: 9, burn: 7, shade: 9 }[A]
  const by = [...s.tows].filter((t) => t.jam < s.t).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))
  if (A === 'jam') { if (by[0]) { by[0].jam = s.t + 4.5; P(A, { tx: by[0].x, ty: by[0].y }) } } else if (A === 'freeze') { for (const t of by.slice(0, 2)) { t.jam = s.t + 4; emit(s, 'jam', { x: t.x, y: t.y, th: 'ป้อมแข็ง' }) } P(A) } else if (A === 'shield') { f.shield = s.t + 4; P(A) } else if (A === 'mend') { f.hp = Math.min(f.max, f.hp + f.max * 0.08 * 0.86 ** (f.mends = (f.mends || 0) + 1)); P(A) } // every time a little less, so a fight in front of the gate ends
  else if (A === 'rush') { if (!f.by) { f.d = Math.min(longOf(s.road, f.lane) - 24, f.d + 14); P(A) } else f.trick = 2 } else if (A === 'burn') { for (const m of s.men) if (Math.hypot(m.x - f.x, m.y - f.y) < 18) hurt(s, m, 46 + s.hard * 8); P(A) } else if (A === 'shade') { f.hide = s.t + 2.5; for (let i = 0; i < 3; i++) enter(s, { t: 'fast', lane: f.lane, d: Math.max(0, f.d - i * 3), free: 1 }); P(A) }
}
function men(s, dt) {
  for (const m of s.men) {
    if (m.down > 0) { m.down -= dt; if (m.down <= 0 && !m.temp) { m.down = 0; m.hp = m.max; if (m.camp) { const t = s.tows.find((q) => q.id === m.camp); if (t) { m.x = t.x; m.y = t.y } } emit(s, 'rise', { x: m.x, y: m.y, hero: m.hero }) } continue }
    if (m.hero) m.sk = Math.max(0, m.sk - dt); m.cd -= dt; let f = m.foe && s.foes.find((q) => q.id === m.foe && q.hp > 0 && !(q.hide > s.t))
    if (f && Math.hypot(f.x - m.rx, f.y - m.ry) > m.r + 8) f = null
    if (!f) { m.foe = 0; let b = null; for (const q of s.foes) { if (q.hp <= 0 || q.air || q.hide > s.t || q.d < 4) continue; const d = Math.hypot(q.x - m.rx, q.y - m.ry); if (d < m.r && (!b || (q.by ? 50 : 0) + d < b.v)) b = { q, v: (q.by ? 50 : 0) + d } } if (b) { f = b.q; m.foe = f.id; if (!f.by) f.by = m.id } }
    const v = (m.hero ? 26 : 19) * dt; if (f) {
      if (!f.by) f.by = m.id; const side = m.hero ? 1 : [0, -1, 1][m.i || 0], tx = f.x + (f.r + 2.4) * (side || (m.x < f.x ? -1 : 1)), ty = f.y + (side ? 1 : 0), d = Math.hypot(tx - m.x, ty - m.y); if (d > 1.2) { m.x += ((tx - m.x) / d) * Math.min(v, d); m.y += ((ty - m.y) / d) * Math.min(v, d); m.walk = s.t }
      if (d < 4 && m.cd <= 0) { m.cd = m.hero ? 0.85 : m.br === 'blade' ? 0.7 : 1; m.hitAt = s.t; const n = m.dmg * (m.hero ? (1 + s.wave * 0.09) * (1 + 0.4 * has(s, 'hero')) * s.P : 1); if (m.br === 'blade' && m.sk) boom(s, m.x, m.y, 7 + m.sk * 2, n * 0.7, 'ph', '#93c5fd'); else hit(s, f, n, 'ph', m.hero ? '#fde047' : '#bfdbfe'); emit(s, 'clash', { x: (m.x + f.x) / 2, y: (m.y + f.y) / 2 }) }
    } else { const d = Math.hypot(m.rx - m.x, m.ry - m.y); if (d > 0.6) { m.x += ((m.rx - m.x) / d) * Math.min(v, d); m.y += ((m.ry - m.y) / d) * Math.min(v, d); m.walk = s.t } if (m.hp < m.max) m.hp = Math.min(m.max, m.hp + m.max * (m.br === 'guard' ? 0.12 : 0.06) * dt) }
  }
}
function towers(s, dt) {
  for (const t of s.tows) {
    if (t.k === 'camp' || t.jam > s.t) continue; const K = KIND[t.k], R = reachOf(s, t), sees = (f) => f.hp > 0 && !(f.hide > s.t) && (K.air || !f.air) && Math.hypot(f.x - t.x, f.y - t.y) < R + f.r
    if (t.br === 'hail') { t.cd -= dt; if (t.cd <= 0) { t.cd = 0.5; let any = false; for (const f of s.foes) if (sees(f)) { any = true; hit(s, f, dmgOf(s, t) * 0.42, 'mg', K.c); slowDown(s, f, 0.35 + 0.08 * t.sk, 0.8 + 0.2 * has(s, 'ice')) } if (any) t.shot = s.t } continue }
    t.cd -= dt; if (t.cd > 0) continue; let f = null; for (const q of s.foes) if (sees(q) && (!f || score(s, t, q) > score(s, t, f))) f = q; if (!f) { t.cd = 0.06; continue } t.cd = K.cd * (t.br === 'snipe' ? 2.2 : t.br === 'quake' ? 1.3 : 1); t.shot = s.t; t.n++; const n = dmgOf(s, t)
    if (t.br === 'storm') { const l = [f], m = 4 + 3 * t.sk; while (l.length < m) { const a = l[l.length - 1], b = s.foes.filter((q) => q.hp > 0 && !l.includes(q) && Math.hypot(q.x - a.x, q.y - a.y) < 18).sort((x, y) => Math.hypot(x.x - a.x, x.y - a.y) - Math.hypot(y.x - a.x, y.y - a.y))[0]; if (!b) break; l.push(b) } emit(s, 'zap', { p: [[t.x, t.y - 8], ...l.map((q) => [q.x, q.y])] }); l.forEach((q, i) => hit(s, q, n * 0.8 * 0.9 ** i * chill(s, q), 'mg', K.c)) } else {
      const l = [f]; if (t.br === 'venom') for (const q of s.foes) if (l.length < 3 && q !== f && sees(q)) l.push(q)
      l.forEach((q) => s.shots.push({ k: t.k, br: t.br, sk: t.sk, x: t.x, y: t.y - 7, f: q.id, tx: q.x, ty: q.y, t: 0, d: Math.max(0.08, Math.hypot(q.x - t.x, q.y - t.y) / (t.k === 'bow' ? 150 : t.k === 'fire' ? 60 : 95)), n: t.br === 'snipe' ? n * 2.6 * (t.sk && t.n % 5 === 0 ? 2 + 2 * t.sk : 1) : t.br === 'venom' ? n * 0.55 : t.br === 'rune' ? n * 1.35 : n, l: t.l, crit: t.br === 'snipe' && t.sk && t.n % 5 === 0 })); emit(s, 'shoot', { k2: t.k })
    }
  }
}
const chill = (s, f) => (has(s, 'hail') && f.slow > 0 ? 1.6 : 1)
/** the one furthest on the road; ice prefers who is still quick, magic prefers armour */
const score = (s, t, f) => longOf(s.road, f.lane) * -1 + f.d + (t.k === 'ice' && f.slow > 0 ? -30 : 0) + (t.k === 'bolt' ? f.arm * 26 - f.res * 26 : t.k === 'bow' ? (f.air ? 22 : 0) - f.arm * 14 : 0)
function shots(s, dt) {
  for (const b of s.shots) {
    b.t += dt; if (b.t < b.d) continue; b.done = true
    if (b.k === 'meteor') { emit(s, 'boom', { x: b.x, y: b.y, r: 15, big: true }); boom(s, b.x, b.y, 15, b.n, 'mg', '#fdba74', (f) => { f.stun = Math.max(f.stun, f.t === 'boss' ? 0 : 0.5) }); continue }
    const f = s.foes.find((q) => q.id === b.f && q.hp > 0), K = KIND[b.k], x = f ? f.x : b.tx, y = f ? f.y : b.ty
    if (b.k === 'fire') { const r = K.splash * (1 + 0.1 * has(s, 'fire')) * (b.br === 'quake' ? 1.45 : 1); emit(s, 'boom', { x, y, r }); boom(s, x, y, r, b.n, 'ph', K.c, (q) => { if (b.br === 'quake') q.stun = Math.max(q.stun, (q.t === 'boss' ? 0.15 : 0.45) * (1 + b.sk * 0.6)) }); if (b.br === 'lava') s.fires.push({ x, y, r: 7 + b.sk * 1.5, n: b.n * 0.22, till: s.t + 3 + b.sk * 1.5 }) }
    else if (b.k === 'ice') { const r = K.splash; emit(s, 'nova', { x, y, r }); for (const q of [...s.foes]) if (q.hp > 0 && Math.hypot(q.x - x, q.y - y) < r + q.r * 0.5) { hit(s, q, b.n, 'mg', K.c); if (b.br === 'frost' && q.t !== 'boss') { q.stun = Math.max(q.stun, 0.55); q.crisp = b.sk || 0 } slowDown(s, q, K.slow + b.l * 0.03, 1.6 * (1 + 0.2 * has(s, 'ice'))) } }
    else if (f) { hit(s, f, b.n * (b.k === 'bolt' ? chill(s, f) : 1), K.ty, b.crit ? '#f43f5e' : K.c); if (b.crit) emit(s, 'crit', { x: f.x, y: f.y }); if (b.br === 'venom') { f.dn = Math.max(f.dot > 0 ? f.dn : 0, b.n * 0.8 * (1 + b.sk)); f.dot = 3 } if (has(s, 'pin') && b.k === 'bow') { f.dn = Math.max(f.dot > 0 ? f.dn : 0, b.n * 0.6); f.dot = Math.max(f.dot, 2) } if (b.br === 'rune') { f.arm = Math.max(0, f.arm - 0.12); if (b.sk) f.curse = s.t + 2 + b.sk * 2 } }
  }
  for (const q of s.fires) { q.cd = (q.cd || 0) - dt; if (q.cd <= 0) { q.cd = 0.4; boom(s, q.x, q.y, q.r, q.n * 0.4 / 0.22 * 0.22, 'mg', '#fb923c') } } s.fires = s.fires.filter((q) => q.till > s.t)
  if (s.shots.some((b) => b.done)) s.shots = s.shots.filter((b) => !b.done)
}
/** a plain governor for tests: builds by a fixed taste, better players act more often, use the spells and call early */
export function bot(s, skill = 1) {
  if (s.phase === 'play' && s.cdG <= 0 && s.foes.length && arrival(s) < 0.45 && rnd(s) < 0.02 + skill * 0.12) ward(s)
  if (s.phase === 'play' && s.foes.length > 1) s.kegs.forEach((q, i) => { if (q.on && !q.at) { const n = crowd(s, q); if (n > 2 + (skill > 0.7 ? 1 : 0) && rnd(s) < 0.03 * skill) light(s, i) } })
  if (s.phase !== 'play' || rnd(s) > 0.05) return; const P = spotsOf(s), free = P.map((_, i) => i).filter((i) => !s.tows.some((t) => t.spot === i)); s.rank ??= P.map((p, i) => { let v = 0; LANES[s.road].forEach((_, li) => { for (let d = 0; d < longOf(s.road, li); d += 5) { const [x, y] = at(s.road, li, d); if (Math.hypot(x - p.x, y - p.y) < 24) v++ } }); return [v, i] }).sort((a, b) => b[0] - a[0]).map((q) => q[1])
  if (rnd(s) < 0.25 + skill * 0.75) {
    const want = ['bow', 'camp', 'bolt', 'bow', 'fire', 'ice', 'bolt', 'fire', 'camp', 'bow', 'bolt', 'ice'], n = s.tows.length, weak = s.tows.filter((t) => t.l < 4).sort((a, b) => a.l - b.l)[0], up = [...s.tows].sort((a, b) => nextCost(s, a) - nextCost(s, b)).find((t) => nextCost(s, t) > 0)
    if (n < 4 || (free.length && n < 5 + s.wave * 0.7 && (!weak || weak.l > 1 || n < 6))) { const k = rnd(s) < 0.35 + skill * 0.65 ? want[n % want.length] : ['bow', 'camp', 'fire', 'ice', 'bolt'][Math.floor(rnd(s) * 5)], i = rnd(s) < 0.4 + skill * 0.6 ? s.rank.find((q) => free.includes(q)) : free[Math.floor(rnd(s) * free.length)]; if (i != null && build(s, i, k)) return } else if (up && s.coin >= nextCost(s, up)) { upgrade(s, up.id, KIND[up.k].br[s.id % 2]); return }
  }
  if (!s.wave) { if (s.tows.length >= 2 && s.coin < 70) early(s); return } const lead = [...s.foes].sort((a, b) => b.d / longOf(s.road, b.lane) - a.d / longOf(s.road, a.lane))[0], u = lead ? lead.d / longOf(s.road, lead.lane) : 0
  if (lead && rnd(s) < skill) { if (s.cdM <= 0 && (u > 0.55 || s.foes.length > 5)) { const [x, y] = at(s.road, lead.lane, lead.d + lead.v * 0.4); meteor(s, x, y) } if (s.cdR <= 0 && u > 0.5 && !lead.air) help(s, lead.x, lead.y); const h = heroOf(s); if (h && !lead.air && u > 0.35 && Math.hypot(h.rx - lead.x, h.ry - lead.y) > 16 && !h.foe) { const [x, y] = at(s.road, lead.lane, lead.d + 10); go(s, x, y) } if (h?.sk <= 0 && s.foes.filter((f) => !f.air && Math.hypot(f.x - h.x, f.y - h.y) < 13).length > 1) stomp(s) }
  if (!s.foes.length && !s.queue.length && s.wave < s.goal && rnd(s) < skill * 0.3) early(s)
}
export { ORDER }
