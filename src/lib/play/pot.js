/**
 * หม้อปรุงยา — drop herbs into the pot; two alike melt into a bigger one. Customers want a certain size: serve it (that makes room)
 * or keep it to grow. Someone who waited too long throws a burnt lump into the pot. A full stirring bar shakes everything up.
 * Every fifth customer a gift out of three. The run ends when something stays above the brim.
 */
import { DT, clamp, seedOf, rnd, between, int, emit } from './kit.js'
import { outfit, offerNow } from './outfit.js'

export const W = 100, H = 158, L = 5, R = 95, FLOOR = 152, BRIM0 = 56, DROP = 33, SLOTS = 3, HOLD = 2.4
/** radius of every step, smallest first */
export const RAD = [4.5, 5.9, 7.7, 9.8, 12.1, 14.8, 17.8, 21.2, 25, 29.5]
export const NAMES = ['กานพลู', 'กระวาน', 'กระเทียม', 'อัญชัน', 'ขมิ้น', 'ลาเวนเดอร์', 'มะกรูด', 'ดาหลา', 'โป๊ยกั๊ก', 'ดอกเจ็ดสี']
export const BOONS = {
  brim: { th: 'หม้อก้นลึก', d: 'ขอบหม้อสูงขึ้น ใส่ได้อีก', e: '🏺', max: 3 }, calm: { th: 'น้ำชาต้อนรับ', d: 'ลูกค้ารอได้นานขึ้น 5 หยด', e: '🍵', max: 3 }, tip: { th: 'ทิปหนัก', d: 'ได้คะแนนจากลูกค้า +40%', e: '💰', max: 5 },
  small: { th: 'คัดของดี', d: 'เม็ดเล็กสุดไม่ออกมาอีก', e: '🌿', max: 2 }, rain: { th: 'หยดสายรุ้ง', d: 'ทุก 10 หยด ได้ลูกที่รวมกับอะไรก็ได้', e: '🌟', max: 2 }, spoon: { th: 'ทัพพีใหญ่', d: 'แถบคนหม้อเต็มไวขึ้น 40% และได้ฟรี 1 ครั้ง', e: '🌀', max: 3 },
  clean: { th: 'หม้อสะอาด', d: 'เสิร์ฟแล้ว ลูกเล็กสุดหายไปด้วย 1 ลูก', e: '🫧', max: 2 }, burst: { th: 'ปุดแรง', d: 'รวมร่างแล้วเป่าก้อนไหม้รอบ ๆ ทิ้ง', e: '💥', max: 1 },
  prism: { th: 'คนหม้อสายรุ้ง', d: 'คนหม้อแล้วได้ลูกสายรุ้ง 1 ลูกทันที', e: 'ev_harmony', max: 1, mix: ['rain', 'spoon'] }, feast: { th: 'งานเลี้ยง', d: 'เสิร์ฟหนึ่งคน คนที่เหลือใจเย็นขึ้น 3 หยด', e: 'pr_bunting', max: 1, mix: ['tip', 'calm'] }, geyser: { th: 'น้ำพุเดือด', d: 'เสิร์ฟแล้วก้อนไหม้หายหมดทั้งหม้อ', e: 'em_splash', max: 1, mix: ['clean', 'burst'] },
}
const law = (s, k, d = 0) => s.law?.[k] ?? d
const has = (s, k) => s.boons[k] || 0
/** the water boils away: the line sinks with every rush, a deeper pot lifts it again */
export const brimOf = (s) => BRIM0 - 3 * s.kit.life + law(s, 'brim') - 5 * has(s, 'brim') + rushOf(s) * 3.6
const fresh = (s) => { const lo = Math.min(2, has(s, 'small')), q = rnd(s) + Math.min(0.2, rushOf(s) * 0.02); return lo + (q < 0.36 ? 0 : q < 0.66 ? 1 : q < 0.88 ? 2 : 3) }
/** how busy the shop is: one step for every six served. Less patience, bigger wishes, and lumps that boil up by themselves */
export const rushOf = (s) => Math.floor(s.served / 6) + s.up
const lumpEvery = (s) => law(s, 'lump') || (rushOf(s) < 2 ? 0 : Math.max(5, 20 - rushOf(s) * 1.6 | 0))
/** opt.serve: that many customers and the day is done (an activity) */
export function init(seed, opt = {}) {
  const s = { goal: opt.serve || 0, up: opt.hard || 0, rs: seedOf(seed), t: 0, ev: [], balls: [], x: 50, cur: 0, next: 1, wait: 0, drops: 0, served: 0, lost: 0, orders: [], score: 0, stir: 0, stirs: 1, swirl: 0, chain: 0, chainT: 0, bestChain: 0, top: 0, hot: 0, boons: {}, offer: null, phase: 'play', over: false, id: 1, who: 0, brews: 0 }
  outfit(s, opt, BOONS, gain); recipe(s); s.cur = fresh(s); s.next = fresh(s); for (let i = 0; i < SLOTS; i++) s.orders.push(null); s.orders[0] = order(s); s.orders[1] = order(s); return s
}
const patience = (s, k) => Math.max(7, Math.round(11 + 2 ** k * 0.5) - rushOf(s) + law(s, 'patience')) + 5 * has(s, 'calm') + Math.round(s.kit.calm * 40)
/** a recipe: three sizes to melt in this order; done, the pot thanks him with a free stir and points */
function recipe(s) { const n = Math.min(4, 3 + Math.floor(s.brews / 2)), lo = 2 + Math.min(2, Math.floor(s.brews / 2)); s.rec = { l: Array.from({ length: n }, () => lo + int(s, 3)), i: 0 }; for (let i = 1; i < n; i++) if (s.rec.l[i] === s.rec.l[i - 1]) s.rec.l[i] = lo + ((s.rec.l[i] - lo + 1) % 3) }
function order(s) { const hi = clamp(3 + law(s, 'big') + Math.floor(s.served / 4), 3, 7), lo = clamp(hi - 3, 2, 4), l = lo + int(s, hi - lo + 1), used = s.orders.filter(Boolean).map((o) => o.l); let k = l; for (let i = 0; i < 6 && used.includes(k); i++) k = lo + int(s, hi - lo + 1); s.who = (s.who + 1 + int(s, 3)) % 8; return { id: s.id++, who: s.who, l: k, left: patience(s, k), max: patience(s, k), at: s.t } }
export const aim = (s, x) => { const r = RAD[Math.max(0, s.cur)] || 7; s.x = clamp(x, L + r + 0.2, R - r - 0.2) }
export function drop(s) {
  if (s.phase !== 'play' || s.over || s.wait > 0) return false
  aim(s, s.x); s.balls.push(ball(s, s.cur, s.x + (rnd(s) - 0.5) * 0.05, DROP)); s.drops++; s.wait = 0.42 + law(s, 'slow'); if (law(s, 'boil') && s.drops % law(s, 'boil') === 0) { s.swirl = 0.7; emit(s, 'boilup') } emit(s, 'drop', { x: s.x, l: s.cur }); s.cur = s.next; const n = has(s, 'rain'); s.next = n && (s.drops + 2) % (n > 1 ? 6 : 10) === 0 ? 99 : fresh(s)
  s.orders.forEach((o, i) => { if (!o) { if (s.gap?.[i] > 0) s.gap[i]--; else { s.orders[i] = order(s); emit(s, 'come', { i }) } return } o.left--; if (o.left <= 0) { s.orders[i] = null; (s.gap ??= {})[i] = 2; s.lost++; emit(s, 'angry', { i, who: o.who }); s.balls.push(Object.assign(ball(s, -1, between(s, 25, 75), 20), { hp: 2 })) } })
  if (lumpEvery(s) && s.drops % lumpEvery(s) === 0) { s.balls.push(Object.assign(ball(s, -1, between(s, 15, 85), 20), { hp: 2 })); emit(s, 'lump') }
  return true
}
const ball = (s, l, x, y) => { const r = l === -1 ? 6 : l === 99 ? 7 : RAD[l]; return { id: s.id++, l, x, y, vx: 0, vy: 40, a: 0, r, q: r, g: 1, age: 0 } }
/** which order a ball can answer */
export const wantOf = (s, b) => s.orders.findIndex((o) => o && o.l === b.l)
/** give a ball to whoever asked for it */
export function serve(s, id) {
  if (s.phase !== 'play') return false
  const b = s.balls.find((q) => q.id === id), i = b ? wantOf(s, b) : -1; if (i < 0) return false
  const o = s.orders[i], fast = o.left / o.max; s.balls = s.balls.filter((q) => q !== b); s.orders[i] = null; (s.gap ??= {})[i] = 3; s.served++; const pay = Math.round(60 * (b.l + 1) * (1 + 0.5 * fast) * (1 + 0.4 * has(s, 'tip')) * s.P); s.score += pay; charge(s, 24); emit(s, 'serve', { i, x: b.x, y: b.y, l: b.l, pay, who: o.who })
  if (s.goal && s.served >= s.goal) { s.won = true; s.over = true; emit(s, 'won'); return true }
  if (has(s, 'feast')) for (const q of s.orders) if (q) q.left = Math.min(q.max, q.left + 3); if (has(s, 'geyser')) { for (const q of s.balls) if (q.l === -1) emit(s, 'crack', { x: q.x, y: q.y }); s.balls = s.balls.filter((q) => q.l !== -1) }
  if (has(s, 'clean')) for (const q of s.balls.filter((z) => z.l >= 0 && z.l < 90).sort((a, c) => a.l - c.l).slice(0, has(s, 'clean'))) { emit(s, 'gone', { x: q.x, y: q.y, l: q.l }); s.balls = s.balls.filter((z) => z !== q) }
  if (s.served % 5 === 0 && Object.keys(BOONS).some((k) => has(s, k) < BOONS[k].max)) { s.phase = 'gift'; s.pt = s.t } if (s.served % 6 === 0) emit(s, 'rush', { n: rushOf(s) }); return true
}
const charge = (s, n) => { s.stir += n * (1 + 0.4 * has(s, 'spoon')) * s.P; if (s.stir >= 100) { s.stir -= 100; if (s.stirs < 3) { s.stirs++; emit(s, 'ready') } } }
export function stir(s) { if (s.phase !== 'play' || s.stirs <= 0 || s.swirl > 0) return false; s.stirs--; s.swirl = 1.25; s.stirred = (s.stirred || 0) + 1; if (has(s, 'prism')) s.next = 99; emit(s, 'stir'); return true }
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); s.offer = null; s.phase = 'play'; emit(s, 'boon', { b: k }) }
function gain(s, k) { s.boons[k] = has(s, k) + 1; if (k === 'spoon') s.stirs = Math.min(3, s.stirs + 1); if (k === 'small') { const lo = Math.min(2, has(s, 'small')); if (s.cur < lo) s.cur = lo; if (s.next < lo) s.next = lo } }
const alike = (a, b) => a.l !== -1 && b.l !== -1 && (a.l === b.l ? a.l !== 99 && a.l < RAD.length - 1 : (a.l === 99 && b.l < RAD.length - 1) || (b.l === 99 && a.l < RAD.length - 1))
function melt(s, a, b) {
  const l = a.l === 99 ? b.l : a.l, n = ball(s, l + 1, (a.x + b.x) / 2, (a.y + b.y) / 2); n.vx = (a.vx + b.vx) / 2; n.vy = Math.min(0, (a.vy + b.vy) / 2) - 12; n.g = 0.62; n.q = n.r * 0.62; n.px = n.x; n.py = n.y; n.a = a.a; a.dead = b.dead = true; s.balls.push(n)
  s.chain = s.chainT > 0 ? s.chain + 1 : 1; s.chainT = 1.1; s.bestChain = Math.max(s.bestChain, s.chain); s.top = Math.max(s.top, l + 1); s.score += Math.round(((l + 1) * (l + 2)) / 2) * 4 * s.chain; charge(s, 1.5 + s.chain); emit(s, 'melt', { x: n.x, y: n.y, l: l + 1, chain: s.chain, r: RAD[l + 1] })
  if (s.rec && s.rec.l[s.rec.i] === l + 1) { s.rec.i++; if (s.rec.i >= s.rec.l.length) { const pts = Math.round((250 + s.brews * 150) * s.P); s.brews++; s.score += pts; s.stirs = Math.min(3, s.stirs + 1); emit(s, 'brew', { x: n.x, y: n.y, pts, n: s.brews }); recipe(s) } else emit(s, 'recipe', { i: s.rec.i }) }
  for (const q of s.balls) if (q.l === -1 && !q.dead && Math.hypot(q.x - n.x, q.y - n.y) < RAD[l + 1] + q.r + (has(s, 'burst') ? 8 : 1.6)) { q.hp -= has(s, 'burst') ? 2 : 1; if (q.hp <= 0) { q.dead = true; s.score += 50; emit(s, 'crack', { x: q.x, y: q.y }) } }
}
export function step(s, dt = DT) {
  if (s.over) return
  if (s.phase === 'pick') return
  s.t += dt; s.wait = Math.max(0, s.wait - dt); s.chainT = Math.max(0, s.chainT - dt); s.swirl = Math.max(0, s.swirl - dt)
  const N = 4, h = dt / N, B = s.balls
  for (const b of B) { b.age += dt; if (b.g < 1) { b.g = Math.min(1, b.g + dt * 4.5) } b.q = b.r * b.g }
  for (let k = 0; k < N; k++) {
    for (const b of B) {
      if (s.swirl > 0) { const cx = b.x - 50, cy = b.y - 108; b.vx += (-cy * 9 + Math.sin(s.t * 23 + b.id) * 260) * h; b.vy += (cx * 9 - 250 + Math.cos(s.t * 19 + b.id * 2) * 260) * h }
      b.vy += 265 * h; const v = Math.hypot(b.vx, b.vy); if (v > 190) { b.vx *= 190 / v; b.vy *= 190 / v } b.px = b.x; b.py = b.y; b.x += b.vx * h; b.y += b.vy * h
    }
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < B.length; i++) { const a = B[i]; if (a.dead) continue
        for (let j = i + 1; j < B.length; j++) { const b = B[j]; if (b.dead) continue; const D = a.q + b.q, dx = b.x - a.x, dy = b.y - a.y; if (dx > D || dx < -D || dy > D || dy < -D) continue; const d = Math.hypot(dx, dy) || 0.001; if (d >= D) continue
          if (it === 0 && a.age > 0.05 && b.age > 0.05 && alike(a, b)) { melt(s, a, b); break }
          const ma = a.q * a.q, mb = b.q * b.q, o = (D - d) / d, ka = (o * mb) / (ma + mb), kb = (o * ma) / (ma + mb); a.x -= dx * ka; a.y -= dy * ka; b.x += dx * kb; b.y += dy * kb; a.c = b.c = 1 } }
      for (const b of B) { if (b.x < L + b.q) { b.x = L + b.q; b.c = 1 } if (b.x > R - b.q) { b.x = R - b.q; b.c = 1 } if (b.y > FLOOR - b.q) { b.y = FLOOR - b.q; b.c = 1; b.f = 1 } }
    }
    for (const b of B) { let vx = (b.x - b.px) / h, vy = (b.y - b.py) / h; if (b.c) { const hit = b.vy - vy; if (hit > 70 && b.age > 0.05 && !b.lit) { b.lit = 1; emit(s, 'land', { x: b.x, y: b.y + b.q, l: b.l, v: hit }) } const f = s.swirl > 0 ? 0.998 : 0.988; vx *= f; vy *= vy < 0 && s.swirl <= 0 ? 0.9 : f; if (Math.abs(vx) + Math.abs(vy) < 0.8) { vx *= 0.8; vy *= 0.8 } } b.vx = vx; b.vy = vy; b.a += (vx / Math.max(3, b.q)) * h * 0.8; b.c = 0 }
  }
  if (B.some((b) => b.dead)) s.balls = s.balls.filter((b) => !b.dead)
  const y = brimOf(s), up = s.balls.some((b) => b.age > 1.1 && b.y - b.q < y && Math.abs(b.vy) < 40); s.hot = up && s.swirl <= 0 ? s.hot + dt : Math.max(0, s.hot - dt * 2.5); if (s.hot >= HOLD) { s.over = true; emit(s, 'over') }
  if (s.phase === 'gift' && s.t - s.pt > 0.75) { offerNow(s, BOONS) }
}
