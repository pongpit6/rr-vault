/**
 * หม้อปรุงยา — drop herbs into the pot; two alike melt into a bigger one. Customers want a certain size: serve it (that makes room)
 * or keep it to grow. Someone who waited too long throws a burnt lump into the pot. A full stirring bar shakes everything up.
 * Every fifth customer a gift out of three. Some herbs have a nature: air ones rise, gum sticks where it touches, chilli bursts, ice
 * waits and then grows by itself. One drop can be put aside. The pot can be tilted by its handles (28 Dec 2026): everything slides to that side for a moment, so two
 * that lie apart can meet. Every land has a pot of its own shape, and its last customer is a hard one. The run ends when something stays above the brim.
 */
import { DT, clamp, seedOf, rnd, between, int, emit } from './kit.js'
import { outfit, offerNow } from './outfit.js'

export const W = 100, H = 158, L = 5, R = 95, FLOOR = 152, BRIM0 = 56, DROP = 33, SLOTS = 3, HOLD = 2.4
/** radius of every step, smallest first */
export const RAD = [4.5, 5.9, 7.7, 9.8, 12.1, 14.8, 17.8, 21.2, 25, 29.5]
export const NAMES = ['กานพลู', 'กระวาน', 'กระเทียม', 'อัญชัน', 'ขมิ้น', 'ลาเวนเดอร์', 'มะกรูด', 'ดาหลา', 'โป๊ยกั๊ก', 'ดอกเจ็ดสี']
export const BOONS = {
  brim: { th: 'Deep Pot', d: 'ขอบหม้อสูงขึ้น ใส่ได้อีก', e: '🏺', max: 3 }, calm: { th: 'Welcome Tea', d: 'ลูกค้ารอได้นานขึ้น 5 หยด', e: '🍵', max: 3 }, tip: { th: 'Big Tips', d: 'ได้คะแนนจากลูกค้า +40%', e: '💰', max: 5 },
  small: { th: 'Fine Pick', d: 'เม็ดเล็กสุดไม่ออกมาอีก', e: '🌿', max: 2 }, rain: { th: 'Rainbow Drop', d: 'ทุก 10 หยด ได้ลูกที่รวมกับอะไรก็ได้', e: '🌟', max: 2 }, spoon: { th: 'Big Ladle', d: 'แถบคนหม้อเต็มไวขึ้น 40% และได้ฟรี 1 ครั้ง', e: '🌀', max: 3 },
  clean: { th: 'Clean Pot', d: 'เสิร์ฟแล้ว ลูกเล็กสุดหายไปด้วย 1 ลูก', e: '🫧', max: 2 }, burst: { th: 'Big Bubble', d: 'รวมร่างแล้วเป่าก้อนไหม้รอบ ๆ ทิ้ง', e: '💥', max: 1 },
  prism: { th: 'Rainbow Stir', d: 'คนหม้อแล้วได้ลูกสายรุ้ง 1 ลูกทันที', e: 'ev_harmony', max: 1, mix: ['rain', 'spoon'] }, feast: { th: 'Feast', d: 'เสิร์ฟหนึ่งคน คนที่เหลือใจเย็นขึ้น 3 หยด', e: 'pr_bunting', max: 1, mix: ['tip', 'calm'] }, geyser: { th: 'Geyser', d: 'เสิร์ฟแล้วก้อนไหม้หายหมดทั้งหม้อ', e: 'em_splash', max: 1, mix: ['clean', 'burst'] },
}
/** what a drop can be besides its size */
export const NAT = {
  air: { th: 'ใบลม', d: 'ลอยขึ้นไปหาลูกข้างบน', c: '#bae6fd' }, gum: { th: 'ยางเหนียว', d: 'แตะอะไรก็ติดอยู่ตรงนั้น 4 หยด', c: '#fcd34d' },
  hot: { th: 'พริกไฟ', d: 'รวมแล้วระเบิด ลูกเล็กรอบ ๆ หายไป', c: '#f87171' }, ice: { th: 'น้ำค้างแข็ง', d: 'รอ 3 หยด แล้วโตเอง 1 ขั้น', c: '#a5f3fc' },
}
export const NATS = { meadow: ['air'], forest: ['gum'], mine: ['hot'], swamp: ['air', 'gum'], desert: ['hot', 'air'], snow: ['ice'], volcano: ['hot', 'ice'], shadow: ['air', 'gum', 'hot', 'ice'] }
/** iron inside the pot: convex pieces, corners clockwise. Every land has a pot of its own */
export const POTS = {
  forest: { th: 'หม้อก้นกลม', l: [[[5, 118], [30, 152], [5, 152]], [[95, 118], [95, 152], [70, 152]]] }, mine: { th: 'หม้อเสากลาง', l: [[[46, 124], [50, 120], [54, 124], [54, 152], [46, 152]]] }, swamp: { th: 'หม้อกรวย', l: [[[5, 126], [44, 152], [5, 152]], [[95, 126], [95, 152], [56, 152]]] },
  desert: { th: 'ไหปากแคบ', l: [[[5, -60], [15, -60], [15, 66], [5, 82]], [[85, -60], [95, -60], [95, 82], [85, 66]]] }, snow: { th: 'หม้อมีชั้น', l: [[[5, 128], [30, 128], [30, 152], [5, 152]]] }, volcano: { th: 'หม้อก้นนูน', l: [[[22, 152], [50, 130], [78, 152]]] }, shadow: { th: 'หม้อเอียง', l: [[[5, 122], [80, 152], [5, 152]]] },
}
/** the hard customer at the end of a stage, and what he does to the pot while he waits */
export const GUEST = { meadow: ['raccoon', 'แรคคูนนักชิม', 'lump'], forest: ['monkey', 'ลิงจอมเลือก', 'steal'], mine: ['kobold', 'โคโบลด์ปากหนัก', 'lump'], swamp: ['frog', 'กบเจ้าสำราญ', 'shake'], desert: ['jackal', 'จิ้งจอกทรายหัวหมอ', 'steal'], snow: ['penguin', 'เพนกวินชอบเย็น', 'frost'], volcano: ['imp', 'ปีศาจน้อยใจร้อน', 'lump'], shadow: ['ghost', 'ผีหิวโซ', 'any'] }
export const TRICK = { lump: 'โยนก้อนไหม้ลงหม้อ', steal: 'แย่งหยดถัดไปไปกิน', shake: 'กระทืบพื้น หม้อสั่น', frost: 'เป่าลมหนาว ลูกใหญ่แข็ง' }
const law = (s, k, d = 0) => s.law?.[k] ?? d
const has = (s, k) => s.boons[k] || 0
/** the water boils away: the line sinks with every rush, a deeper pot lifts it again */
export const brimOf = (s) => BRIM0 - 3 * s.kit.life + law(s, 'brim') - 5 * has(s, 'brim') + rushOf(s) * 3.6
const fresh = (s) => { const lo = Math.min(2, has(s, 'small')), q = rnd(s) + Math.min(0.2, rushOf(s) * 0.02); return lo + (q < 0.36 ? 0 : q < 0.66 ? 1 : q < 0.88 ? 2 : 3) }
/** the nature of the next drop: about one in four, only the kinds of this land. Without a land they come one after another */
const nature = (s) => { const l = s.map ? NATS[s.map] || [] : ['air', 'ice', 'hot', 'gum'].slice(0, Math.floor(s.served / 6)); return l.length && s.drops > 3 && rnd(s) < 0.26 ? l[int(s, l.length)] : null }
/** how busy the shop is: one step for every six served. Less patience, bigger wishes, and lumps that boil up by themselves */
export const rushOf = (s) => Math.floor(s.served / 6) + s.up
const lumpEvery = (s) => law(s, 'lump') || (rushOf(s) < 2 ? 0 : Math.max(5, 20 - rushOf(s) * 1.6 | 0))
/** opt.serve: that many customers and the day is done (an activity) */
export function init(seed, opt = {}) {
  const s = { goal: opt.serve || 0, up: opt.hard || 0, rs: seedOf(seed), t: 0, ev: [], balls: [], x: 50, cur: 0, next: 1, curN: null, nextN: null, keep: null, kept: false, guest: null, thaws: 0, bursts: 0, wait: 0, drops: 0, served: 0, lost: 0, orders: [], score: 0, stir: 0, tilts: 1, tilt: null, stirs: 1, swirl: 0, chain: 0, chainT: 0, bestChain: 0, top: 0, hot: 0, boons: {}, offer: null, phase: 'play', over: false, id: 1, who: 0, brews: 0 }
  outfit(s, opt, BOONS, gain); s.pot = POTS[s.map]?.l || []; s.mouth = s.map === 'desert' ? [15, 85] : [L, R]; recipe(s); s.cur = fresh(s); s.next = fresh(s); for (let i = 0; i < SLOTS; i++) s.orders.push(null); s.orders[0] = order(s); s.orders[1] = order(s); return s
}
const patience = (s, k) => Math.max(7, Math.round(11 + 2 ** k * 0.5) - rushOf(s) + law(s, 'patience')) + 5 * has(s, 'calm') + Math.round(s.kit.calm * 40)
/** a recipe: three sizes to melt in this order; done, the pot thanks him with a free stir and points */
function recipe(s) { const n = Math.min(4, 3 + Math.floor(s.brews / 2)), lo = 2 + Math.min(2, Math.floor(s.brews / 2)); s.rec = { l: Array.from({ length: n }, () => lo + int(s, 3)), i: 0 }; for (let i = 1; i < n; i++) if (s.rec.l[i] === s.rec.l[i - 1]) s.rec.l[i] = lo + ((s.rec.l[i] - lo + 1) % 3) }
function order(s) { const hi = clamp(3 + law(s, 'big') + Math.floor(s.served / 4), 3, 7), lo = clamp(hi - 3, 2, 4), l = lo + int(s, hi - lo + 1), used = s.orders.filter(Boolean).map((o) => o.l); let k = l; for (let i = 0; i < 6 && used.includes(k); i++) k = lo + int(s, hi - lo + 1); s.who = (s.who + 1 + int(s, 3)) % 8; return { id: s.id++, who: s.who, l: k, left: patience(s, k), max: patience(s, k), at: s.t } }
export const aim = (s, x) => { const r = RAD[Math.max(0, s.cur)] || 7; s.x = clamp(x, s.mouth[0] + r + 0.2, s.mouth[1] - r - 0.2) }
/** the handles: how many tilts at most, drops for a new one, seconds it stays, how far (radians) and how hard things slide */
export const TILT = { max: 2, every: 6, t: 1.15, a: 0.4, pull: 1.9 }
/** how far the pot leans right now: over quickly, held, softly back */
export const leanOf = (s) => { const q = s.tilt; if (!q) return 0; const u = q.t / TILT.t; return q.d * TILT.a * (u < 0.2 ? Math.sin((u / 0.2) * 1.571) : u > 0.72 ? Math.cos(((u - 0.72) / 0.28) * 1.571) : 1) }
export function tilt(s, d) { if (s.phase !== 'play' || s.over || s.tilt || s.tilts < 1 || s.swirl > 0) return false; s.tilts--; s.tilted = (s.tilted || 0) + 1; s.tilt = { d, t: 0 }; for (const b of s.balls) b.fix = 0; emit(s, 'tilt', { d }); return true }
/** put the drop aside, or take the one that lies there: once per drop */
export function hold(s) { if (s.phase !== 'play' || s.over || s.kept) return false; const k = s.keep; s.keep = { l: s.cur, n: s.curN }; if (k) { s.cur = k.l; s.curN = k.n } else { s.cur = s.next; s.curN = s.nextN; s.next = fresh(s); s.nextN = nature(s) } s.kept = true; aim(s, s.x); emit(s, 'keep'); return true }
export function drop(s) {
  if (s.phase !== 'play' || s.over || s.wait > 0) return false
  aim(s, s.x); { const b = ball(s, s.cur, s.x + (rnd(s) - 0.5) * 0.05, DROP); if (s.cur !== 99) b.n = s.curN; if (b.n === 'ice') b.ice = s.drops + 4; s.balls.push(b) } s.drops++; if (s.drops % TILT.every === 0 && s.tilts < TILT.max) { s.tilts++; emit(s, 'handle') } s.kept = false; s.wait = 0.42 + law(s, 'slow'); if (law(s, 'boil') && s.drops % law(s, 'boil') === 0) { s.swirl = 0.7; emit(s, 'boilup') } emit(s, 'drop', { x: s.x, l: s.cur }); s.cur = s.next; s.curN = s.nextN; s.nextN = nature(s); const n = has(s, 'rain'); s.next = n && (s.drops + 2) % (n > 1 ? 6 : 10) === 0 ? 99 : fresh(s)
  s.orders.forEach((o, i) => { if (!o) { if (s.gap?.[i] > 0) s.gap[i]--; else if (s.guest) { if (i === 1) { s.orders[1] = wish(s); emit(s, 'come', { i }) } } else { s.orders[i] = order(s); emit(s, 'come', { i }) } return } o.left--; if (o.left <= 0) { s.orders[i] = null; (s.gap ??= {})[i] = 2; s.lost++; emit(s, 'angry', { i, who: o.who }); s.balls.push(Object.assign(ball(s, -1, between(s, 25, 75), 20), { hp: 2 })) } })
  for (const b of s.balls) { if (b.fix && s.drops >= b.fix) { b.fix = 0; b.n = null } if (b.ice && s.drops >= b.ice) thaw(s, b) } if (s.guest) tease(s)
  if (lumpEvery(s) && s.drops % lumpEvery(s) === 0) { s.balls.push(Object.assign(ball(s, -1, between(s, 25, 75), 20), { hp: 2 })); emit(s, 'lump') }
  return true
}
/** ice that waited long enough: one size bigger (ice blown over the pot by a guest only melts) */
function thaw(s, b) { b.ice = 0; const g = b.n === 'ice' && b.l >= 0 && b.l < RAD.length - 1; b.n = null; if (g) { b.l++; b.r = RAD[b.l]; b.g = 0.75; s.top = Math.max(s.top, b.l); s.thaws++; s.score += 15 * b.l } emit(s, 'thaw', { x: b.x, y: b.y, l: b.l, grew: g }) }
/** the hard customer: three wishes in a row, and a trick every few drops */
function invite(s) { const [m, th, trick] = GUEST[s.map] || GUEST[Object.keys(GUEST)[int(s, 8)]], hi = clamp(4 + Math.floor(s.up / 3), 4, 6); s.guest = { m, th, trick, l: [hi - 1, hi, hi + 1], i: 0, cd: 5 }; s.orders = [null, wish(s), null]; s.gap = {}; emit(s, 'guest', { th, m }) }
const wish = (s) => { const l = s.guest.l[s.guest.i], p = 20 + l * 2 + 5 * has(s, 'calm') + Math.round(s.kit.calm * 40) + law(s, 'patience'); return { id: s.id++, who: -1, l, left: p, max: p, at: s.t } }
function tease(s) {
  const q = s.guest; if (--q.cd > 0) return; q.cd = Math.max(4, 7 - Math.floor(s.up / 3)); let k = q.trick; if (k === 'any') k = ['lump', 'steal', 'shake', 'frost'][int(s, 4)]; q.act = s.t
  if (k === 'lump') s.balls.push(Object.assign(ball(s, -1, between(s, 25, 75), 22), { hp: 2 })); else if (k === 'steal') { s.next = Math.min(2, has(s, 'small')); s.nextN = null } else if (k === 'shake') s.swirl = 0.75; else for (const b of s.balls.filter((z) => z.l >= 3 && z.l < 90 && !z.ice).sort((a, b) => b.l - a.l).slice(0, 2)) b.ice = s.drops + 4
  emit(s, 'tease', { t: k })
}
const ball = (s, l, x, y) => { const r = l === -1 ? 6 : l === 99 ? 7 : RAD[l]; return { id: s.id++, l, x, y, vx: 0, vy: 40, a: 0, r, q: r, g: 1, age: 0 } }
/** which order a ball can answer */
export const wantOf = (s, b) => s.orders.findIndex((o) => o && o.l === b.l)
/** give a ball to whoever asked for it */
export function serve(s, id) {
  if (s.phase !== 'play' || s.over) return false
  const b = s.balls.find((q) => q.id === id), i = b ? wantOf(s, b) : -1; if (i < 0) return false
  const o = s.orders[i], fast = o.left / o.max, vip = s.guest; if (vip) vip.i++; const more = vip && vip.i < vip.l.length; s.balls = s.balls.filter((q) => q !== b); s.orders[i] = null; (s.gap ??= {})[i] = more ? 0 : 3; if (!more) s.served++; const pay = Math.round(60 * (b.l + 1) * (1 + 0.5 * fast) * (1 + 0.4 * has(s, 'tip')) * (vip ? 1.8 : 1) * s.P); s.score += pay; charge(s, 24); emit(s, 'serve', { i, x: b.x, y: b.y, l: b.l, pay, who: o.who, fast: fast > 0.55 }); if (more) { s.orders[1] = wish(s); return true } if (vip) { s.guest = null; s.guests = (s.guests || 0) + 1; s.gap = {}; emit(s, 'bye') }
  if (s.goal && s.served >= s.goal) { s.won = true; s.over = true; emit(s, 'won'); return true }
  if (has(s, 'feast')) for (const q of s.orders) if (q) q.left = Math.min(q.max, q.left + 3); if (has(s, 'geyser')) { for (const q of s.balls) if (q.l === -1) emit(s, 'crack', { x: q.x, y: q.y }); s.balls = s.balls.filter((q) => q.l !== -1) }
  if (has(s, 'clean')) for (const q of s.balls.filter((z) => z.l >= 0 && z.l < 90).sort((a, c) => a.l - c.l).slice(0, has(s, 'clean'))) { emit(s, 'gone', { x: q.x, y: q.y, l: q.l }); s.balls = s.balls.filter((z) => z !== q) }
  if (s.served % 5 === 0 && Object.keys(BOONS).some((k) => has(s, k) < BOONS[k].max)) { s.phase = 'gift'; s.pt = s.t } if (s.served % 6 === 0) emit(s, 'rush', { n: rushOf(s) }); if (!s.over && (s.goal ? s.map && s.served === s.goal - 1 : s.served % 14 === 13)) invite(s); return true
}
const charge = (s, n) => { s.stir += n * (1 + 0.4 * has(s, 'spoon')) * s.P; if (s.stir >= 100) { s.stir -= 100; if (s.stirs < 3) { s.stirs++; emit(s, 'ready') } } }
export function stir(s) { if (s.phase !== 'play' || s.over || s.stirs <= 0 || s.swirl > 0) return false; s.stirs--; s.swirl = 1.25; s.stirred = (s.stirred || 0) + 1; if (has(s, 'prism')) s.next = 99; emit(s, 'stir'); return true }
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); s.offer = null; s.phase = 'play'; emit(s, 'boon', { b: k }) }
function gain(s, k) { s.boons[k] = has(s, k) + 1; if (k === 'spoon') s.stirs = Math.min(3, s.stirs + 1); if (k === 'small') { const lo = Math.min(2, has(s, 'small')); if (s.cur < lo) s.cur = lo; if (s.next < lo) s.next = lo } }
const alike = (a, b) => !a.ice && !b.ice && a.l !== -1 && b.l !== -1 && (a.l === b.l ? a.l !== 99 && a.l < RAD.length - 1 : (a.l === 99 && b.l < RAD.length - 1) || (b.l === 99 && a.l < RAD.length - 1))
function melt(s, a, b) {
  const l = a.l === 99 ? b.l : a.l, n = ball(s, l + 1, (a.x + b.x) / 2, (a.y + b.y) / 2); n.vx = (a.vx + b.vx) / 2; n.vy = Math.min(0, (a.vy + b.vy) / 2) - 12; n.g = 0.62; n.q = n.r * 0.62; n.px = n.x; n.py = n.y; n.a = a.a; a.dead = b.dead = true; s.balls.push(n)
  s.chain = s.chainT > 0 ? s.chain + 1 : 1; s.chainT = 1.1; s.bestChain = Math.max(s.bestChain, s.chain); s.top = Math.max(s.top, l + 1); s.score += Math.round(((l + 1) * (l + 2)) / 2) * 4 * s.chain; charge(s, 1.5 + s.chain); emit(s, 'melt', { x: n.x, y: n.y, l: l + 1, chain: s.chain, r: RAD[l + 1] })
  if (a.n === 'hot' || b.n === 'hot') { s.bursts++; const z = n.r + 15; let k = 0; for (const q of s.balls) { if (q === n || q.dead) continue; const dx = q.x - n.x, dy = q.y - n.y, d = Math.hypot(dx, dy) || 1; if (d > z + q.r) continue; if (q.l === -1) q.hp = 0; else if (q.l <= 1 && k < 3) { k++; q.dead = true; s.score += 10; emit(s, 'gone', { x: q.x, y: q.y, l: q.l }); continue } q.vx += (dx / d) * 95; q.vy += (dy / d) * 95 - 30; q.fix = 0 } emit(s, 'burst', { x: n.x, y: n.y, r: z }) }
  if (s.rec && s.rec.l[s.rec.i] === l + 1) { s.rec.i++; if (s.rec.i >= s.rec.l.length) { const pts = Math.round((250 + s.brews * 150) * s.P); s.brews++; s.score += pts; s.stirs = Math.min(3, s.stirs + 1); emit(s, 'brew', { x: n.x, y: n.y, pts, n: s.brews }); recipe(s) } else emit(s, 'recipe', { i: s.rec.i }) }
  for (const q of s.balls) if (q.l === -1 && !q.dead && Math.hypot(q.x - n.x, q.y - n.y) < RAD[l + 1] + q.r + (has(s, 'burst') ? 8 : 1.6)) { q.hp -= has(s, 'burst') ? 2 : 1; if (q.hp <= 0) { q.dead = true; s.score += 50; emit(s, 'crack', { x: q.x, y: q.y }) } }
}
/** push a ball out of a convex piece of iron */
function iron(b, p) {
  let D = -1e9, nx = 0, ny = 0, k = 0; for (let i = 0; i < p.length; i++) { const A = p[i], B = p[(i + 1) % p.length], ex = B[0] - A[0], ey = B[1] - A[1], l = Math.hypot(ex, ey), d = ((b.x - A[0]) * ey - (b.y - A[1]) * ex) / l; if (d > D) { D = d; nx = ey / l; ny = -ex / l; k = i } } if (D >= b.q) return
  if (D > 0) { const A = p[k], B = p[(k + 1) % p.length], ex = B[0] - A[0], ey = B[1] - A[1], u = clamp(((b.x - A[0]) * ex + (b.y - A[1]) * ey) / (ex * ex + ey * ey), 0, 1), dx = b.x - A[0] - ex * u, dy = b.y - A[1] - ey * u, d = Math.hypot(dx, dy); if (d >= b.q) return; D = d; nx = dx / d; ny = dy / d } b.x += nx * (b.q - D); b.y += ny * (b.q - D); b.c = 1
}
export function step(s, dt = DT) {
  if (s.over) return
  if (s.phase === 'pick') return
  s.t += dt; s.wait = Math.max(0, s.wait - dt); s.chainT = Math.max(0, s.chainT - dt); s.swirl = Math.max(0, s.swirl - dt); if (s.tilt && (s.tilt.t += dt) >= TILT.t) s.tilt = null; const lean = leanOf(s), side = Math.sin(lean) * 265 * TILT.pull
  const N = 4, h = dt / N, B = s.balls, top = brimOf(s) + 7; if (s.swirl > 0) for (const b of B) b.fix = 0
  for (const b of B) { b.age += dt; if (b.g < 1) { b.g = Math.min(1, b.g + dt * 4.5) } b.q = b.r * b.g }
  for (let k = 0; k < N; k++) {
    for (const b of B) {
      if (s.swirl > 0) { const cx = b.x - 50, cy = b.y - 108; b.vx += (-cy * 9 + Math.sin(s.t * 23 + b.id) * 260) * h; b.vy += (cx * 9 - 250 + Math.cos(s.t * 19 + b.id * 2) * 260) * h }
      if (b.fix) { b.px = b.x; b.py = b.y; b.vx = b.vy = 0; continue } b.vy += (b.n === 'air' && b.age > 0.25 && s.swirl <= 0 ? (b.y - b.q > top ? -150 : 130 - b.vy * 6) : 265 * Math.cos(lean)) * h; if (lean) b.vx += side * h; const v = Math.hypot(b.vx, b.vy); if (v > 190) { b.vx *= 190 / v; b.vy *= 190 / v } b.px = b.x; b.py = b.y; b.x += b.vx * h; b.y += b.vy * h
    }
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < B.length; i++) { const a = B[i]; if (a.dead) continue
        for (let j = i + 1; j < B.length; j++) { const b = B[j]; if (b.dead) continue; const D = a.q + b.q, dx = b.x - a.x, dy = b.y - a.y; if (dx > D || dx < -D || dy > D || dy < -D) continue; const d = Math.hypot(dx, dy) || 0.001; if (d >= D) continue
          if (it === 0 && a.age > 0.05 && b.age > 0.05 && alike(a, b)) { melt(s, a, b); break }
          if (it === 0 && !s.tilt) { if (a.n === 'gum' && !a.fix && a.age > 0.1) a.fix = s.drops + 4; if (b.n === 'gum' && !b.fix && b.age > 0.1) b.fix = s.drops + 4 } const ma = a.fix ? 1e6 : a.q * a.q * (a.n === 'air' ? 0.35 : 1), mb = b.fix ? 1e6 : b.q * b.q * (b.n === 'air' ? 0.35 : 1), o = (D - d) / d, ka = (o * mb) / (ma + mb), kb = (o * ma) / (ma + mb); a.x -= dx * ka; a.y -= dy * ka; b.x += dx * kb; b.y += dy * kb; a.c = b.c = 1 } }
      for (const b of B) { if (b.fix) continue; for (const p of s.pot) iron(b, p); if (b.x < L + b.q) { b.x = L + b.q; b.c = 1 } if (b.x > R - b.q) { b.x = R - b.q; b.c = 1 } if (b.y > FLOOR - b.q) { b.y = FLOOR - b.q; b.c = 1; b.f = 1 } }
    }
    for (const b of B) { if (b.fix) continue; if (b.c && b.n === 'gum' && b.age > 0.1 && s.swirl <= 0 && !s.tilt) { b.fix = s.drops + 4; b.c = 0; emit(s, 'gum', { x: b.x, y: b.y }); continue } let vx = (b.x - b.px) / h, vy = (b.y - b.py) / h; if (b.c) { const hit = b.vy - vy; if (hit > 70 && b.age > 0.05 && !b.lit) { b.lit = 1; emit(s, 'land', { x: b.x, y: b.y + b.q, l: b.l, v: hit }) } const f = s.swirl > 0 ? 0.998 : 0.988; vx *= f; vy *= vy < 0 && s.swirl <= 0 ? 0.9 : f; if (Math.abs(vx) + Math.abs(vy) < 0.8) { vx *= 0.8; vy *= 0.8 } } b.vx = vx; b.vy = vy; b.a += (vx / Math.max(3, b.q)) * h * 0.8; b.c = 0 }
  }
  if (B.some((b) => b.dead)) s.balls = s.balls.filter((b) => !b.dead)
  const y = brimOf(s), up = s.balls.some((b) => b.age > 1.1 && b.y - b.q < y && Math.abs(b.vy) < 40); s.hot = up && s.swirl <= 0 && !s.tilt ? s.hot + dt : Math.max(0, s.hot - dt * 2.5); if (s.hot >= HOLD) { s.over = true; emit(s, 'over') }
  if (s.phase === 'gift' && s.t - s.pt > 0.75) { offerNow(s, BOONS) }
}
