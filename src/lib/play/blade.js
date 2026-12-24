/**
 * ตีดาบแล้วฟัน — hammer the glowing steel as often as you dare: every strike makes it sharper and more likely to crack. Then cut what is
 * thrown at you: a number shows how hard a thing is, only a sharper blade goes through. Too hard, or a bomb: the blade chips.
 * Every job asks for a number of cuts. A gift after each. The run ends with the blade.
 */
import { DT, clamp, seedOf, rnd, between, int, pick, emit } from './kit.js'
import { outfit, offerNow } from './outfit.js'

export const W = 100, H = 160, HEAT = 9
export const THINGS = [
  { k: 'dc_bamboo', h: 1, r: 9 }, { k: 'dc_haybale', h: 1, r: 9 }, { k: 'pr_vegbasket', h: 1, r: 8.5 }, { k: 'dw_n_stump', h: 2, r: 9.5 }, { k: 'dw_jar', h: 2, r: 8.5 }, { k: 'dw_crate', h: 3, r: 9.5 }, { k: 'sg_wall3', h: 3, r: 10 },
  { k: 'tk_column', h: 4, r: 10 }, { k: 'dw_icerock', h: 5, r: 10 }, { k: 'dw_boulder', h: 6, r: 10 }, { k: 'dw_crystal', h: 7, r: 9.5 }, { k: 'dw_tiderock', h: 8, r: 10 }, { k: 'camp_anvil', h: 10, r: 10.5 }, { k: 'item_gold', h: 12, r: 9 },
]
export const BOONS = {
  zone: { th: 'มือนิ่ง', d: 'ช่องทองบนทั่งกว้างขึ้น 25%', e: '🎯', max: 3 }, cool: { th: 'เหล็กเนื้อดี', d: 'โอกาสร้าวลดลง 30%', e: '🧊', max: 3 }, life: { th: 'ต่อดาบ', d: 'ใบดาบ +1', e: '❤' }, edge: { th: 'หินลับมีด', d: 'คมเริ่มต้น +1 ทุกงาน', e: 'sk_slash', max: 5 },
  long: { th: 'ดาบยาว', d: 'รอยฟันกว้างขึ้น', e: '⚔️', max: 3 }, slow: { th: 'ใจเย็น', d: 'ของที่โยนมาช้าลง 9%', e: '⏳', max: 3 }, gold: { th: 'ค่าจ้างงาม', d: 'คะแนนทุกอย่าง +25%', e: '💰' }, polish: { th: 'น้ำมันทาดาบ', d: 'คมหายช้าลงหลังจบงาน', e: '💧', max: 3 },
  guard: { th: 'ถุงมือหนา', d: 'ระเบิดลูกแรกของทุกงาน ไม่เป็นไร', e: '🧤', max: 1 }, swift: { th: 'ฟันรวบ', d: 'ฟันหลายชิ้นในครั้งเดียว โบนัสเพิ่ม 2 เท่า', e: '🌀', max: 3 },
  moon: { th: 'คลื่นดาบ', d: 'ฟันได้ 3 ชิ้นในครั้งเดียว คลื่นตัดของที่ตัดได้ทั้งจอ', e: 'pl_moon', max: 1, mix: ['long', 'swift'] }, ember: { th: 'คมอมตะ', d: 'คมไม่ตกต่ำกว่าที่งานต้องการลบ 1', e: 'mat_star', max: 1, mix: ['edge', 'polish'] }, hand: { th: 'มือเทพ', d: 'ตีเข้าจังหวะพอดี เหล็กไม่มีวันร้าว', e: 'ev_blade', max: 1, mix: ['zone', 'cool'] },
}
const law = (s, k, d = 0) => s.law?.[k] ?? d
const has = (s, k) => s.boons[k] || 0
/** opt.jobs: that many jobs (an activity) · opt.hard: harder things from the start */
export function init(seed, opt = {}) { const s = { goal: opt.jobs || 0, up: opt.jobs ? 3 + (opt.hard || 0) * 2 : 0, rs: seedOf(seed), t: 0, ev: [], job: 0, life: 5, max: 5, sharp: 1, score: 0, cuts: 0, best: 0, strikes: 0, things: [], queue: [], done: 0, quota: 0, swipe: 0, boons: {}, offer: null, phase: 'play', part: 'forge', pt: 0, over: false, id: 1 }; outfit(s, opt, BOONS, gain); s.life = s.max = Math.max(2, s.max + s.kit.life); if (opt.up != null) s.up = opt.up; forge(s); return s }
function forge(s) { s.job++; s.part = 'forge'; s.pt = 0; s.heat = HEAT + law(s, 'heat'); s.n = 0; s.m = 0; s.dir = 1; s.zone = between(s, 0.3, 0.7); s.shield = has(s, 'guard'); s.want = wantOf(s); s.sharp = Math.max(1, s.sharp, has(s, 'ember') ? s.want - 1 : 0) + has(s, 'edge'); emit(s, 'forge', { n: s.job }) }
/** how sharp the blade should be to do this job in comfort */
export const wantOf = (s) => Math.min(11, 1 + Math.floor((s.job + s.up) * 0.75))
export const zoneW = (s) => 0.24 * (1 + 0.25 * has(s, 'zone')) * 0.93 ** s.n
export const riskOf = (s) => Math.min(0.9, Math.max(0, s.n - 1) ** 1.6 * 0.028) * 0.7 ** has(s, 'cool')
export const speedOf = (s) => law(s, 'swing', 0) + 0.8 + s.n * 0.11 + Math.min(0.5, s.job * 0.03)
export function strike(s) {
  if (s.phase !== 'play' || s.part !== 'forge' || s.pt < 0.22 || s.heat <= 0) return null
  const w = zoneW(s), d = Math.abs(s.m - s.zone), q = d < w * 0.2 ? 2 : d < w * 0.5 ? 1 : 0, risk = riskOf(s) * (q === 2 ? 0.5 : q ? 1 : 1.6) + (q ? 0 : 0.04); s.n++; s.strikes++; s.heat--; s.pt = 0
  if (!(q === 2 && has(s, 'hand')) && rnd(s) < risk) { s.sharp = Math.max(1, s.sharp - 1); emit(s, 'crack', { x: s.zone }); chip(s, 'crack'); s.zone = between(s, 0.22, 0.78); if (!s.over && (!s.goal || s.heat <= 0)) { s.part = 'quench'; s.pt = 0 } return 'crack' } // one job only (an activity): a crack hurts but the hammering goes on
  const g = Math.round((q === 2 ? 1 : q ? 0.6 : 0.2) * s.P * 10) / 10; if (q === 2) s.gold = (s.gold || 0) + 1; s.sharp = Math.round((s.sharp + g) * 10) / 10; emit(s, 'strike', { q, g }); s.zone = between(s, 0.22, 0.78); if (s.heat <= 0) { s.part = 'quench'; s.pt = 0; emit(s, 'cold') } return q
}
export function quench(s) { if (s.phase !== 'play' || s.part !== 'forge' || s.n < 1) return false; s.part = 'quench'; s.pt = 0; emit(s, 'quench'); return true }
function chip(s, why) { s.life--; s.combo = 0; emit(s, 'chip', { why }); if (s.life <= 0) { s.life = 0; s.over = true; emit(s, 'over') } }
function toss(s) {
  s.part = 'cut'; s.pt = 0; s.done = 0; s.things = []; s.queue = []; s.combo = 0; const n = 9 + Math.min(12, s.job), top = Math.max(2, s.want + 1.5); let t = 0.5, cut = 0, i = 0
  while (i < n) { const g = Math.min(n - i, 1 + int(s, Math.min(4, 1 + Math.floor(s.job / 2)))), mid = between(s, 25, 75); for (let j = 0; j < g; j++) { const l = THINGS.filter((q) => q.h <= top), soft = l.filter((q) => q.h <= s.want), T = pick(s, rnd(s) < 0.78 ? soft : l), x = clamp(mid + (j - (g - 1) / 2) * 19, 12, 88); if (T.h <= s.want) cut++; s.queue.push({ ...T, at: t + j * 0.09, x, vx: (50 - x) * between(s, 0.05, 0.4) + law(s, 'wind') * (rnd(s) < 0.5 ? -1 : 1), vy: -between(s, 134, 158) }); i++ } if (rnd(s) < Math.min(0.42, 0.05 + s.job * 0.04) + law(s, 'bomb')) s.queue.push({ k: 'bomb', h: 99, r: 7.5, at: t + between(s, 0, 0.3), x: between(s, 15, 85), vx: between(s, -8, 8), vy: -between(s, 130, 152) }); t += between(s, 0.75, 1.25) * Math.max(0.62, 1 - s.job * 0.025) + g * 0.12 }
  if (s.job % 4 === 0) s.queue.push({ k: 'giant', art: pick(s, ['dw_boulder', 'dw_oak', 'tk_column', 'dw_icerock']), h: 0, r: 25, hits: 9 + s.job, at: t + 1.2, x: 50, vx: 0, vy: -128 }); s.quota = Math.max(3, Math.round(cut * 0.6)); s.cuttable = cut; emit(s, 'toss', { q: s.quota })
}
const near = (a, b, c, d, x, y) => { const p = c - a, q = d - b, l = p * p + q * q || 1e-6, u = clamp(((x - a) * p + (y - b) * q) / l, 0, 1); return Math.hypot(a + p * u - x, b + q * u - y) }
export const lift = (s) => { s.swipe++; if (s.multi > 1) { const pts = Math.round(s.multi * s.multi * 12 * (1 + has(s, 'swift'))); s.score += pts; emit(s, 'multi', { n: s.multi, pts, x: s.lx, y: s.ly }) } s.multi = 0 }
/** the finger went from a to b while down */
export function slash(s, x0, y0, x1, y1) {
  if (s.phase !== 'play' || s.part !== 'cut' || s.over) return; if (Math.hypot(x1 - x0, y1 - y0) < 1) return; const a = Math.atan2(y1 - y0, x1 - x0), pad = 1 + 2.2 * has(s, 'long')
  for (const q of s.things) {
    if (q.cut || near(x0, y0, x1, y1, q.x, q.y) > q.r * 0.82 + pad) continue
    if (q.k === 'giant') { if (q.last === s.swipe && s.t - q.lt < 0.09) continue; q.last = s.swipe; q.lt = s.t; q.hits--; q.vy = Math.min(q.vy, -14); s.score += 15; emit(s, 'whack', { x: q.x, y: q.y, a, left: q.hits }); if (q.hits <= 0) { q.cut = true; q.a = a; s.score += 60 * s.job; emit(s, 'fell', { x: q.x, y: q.y, a, pts: 60 * s.job, art: q.art, r: q.r }) } continue }
    if (q.k === 'bomb') { q.cut = true; emit(s, 'bomb', { x: q.x, y: q.y }); if (s.shield > 0) { s.shield--; emit(s, 'held', { x: q.x, y: q.y }) } else chip(s, 'bomb'); continue }
    if (q.h > s.sharp + 0.001) { if (q.clang) continue; q.clang = true; q.vy = -40; q.vx += Math.cos(a) * 30; emit(s, 'clang', { x: q.x, y: q.y, h: q.h }); chip(s, 'hard'); if (s.over) return; continue }
    q.cut = true; s.cuts++; s.done++; s.combo++; s.best = Math.max(s.best, s.combo); s.multi = (s.multi || 0) + 1; s.lx = q.x; s.ly = q.y; const pts = Math.round(q.h * 10 * (1 + Math.min(2, s.combo * 0.04)) * (1 + 0.25 * has(s, 'gold'))); s.score += pts; if (s.multi === 3 && has(s, 'moon')) { emit(s, 'moon'); for (const z of s.things) if (!z.cut && z !== q && z.k !== 'bomb' && z.k !== 'giant' && z.h <= s.sharp && z.y < H) { z.cut = true; s.cuts++; s.done++; s.score += z.h * 10; emit(s, 'cut', { x: z.x, y: z.y, a, art: z.k, r: z.r, pts: z.h * 10, combo: s.combo, multi: 1, rot: z.rot, h: z.h }); if (s.done === s.quota) emit(s, 'quota') } } emit(s, 'cut', { x: q.x, y: q.y, a, art: q.k, r: q.r, pts, combo: s.combo, multi: s.multi, rot: q.rot, h: q.h }); if (s.done === s.quota) emit(s, 'quota')
  }
}
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); s.offer = null; s.phase = 'play'; emit(s, 'boon', { b: k }); forge(s) }
function gain(s, k) { s.boons[k] = has(s, k) + 1; if (k === 'life') { s.life++; s.max = Math.max(s.max, s.life) } }
export function step(s, dt = DT) {
  if (s.over || s.phase === 'pick') return; s.t += dt; s.pt += dt
  if (s.part === 'forge') { if (s.pt > 0.12) { s.m += s.dir * speedOf(s) * dt; if (s.m > 1) { s.m = 1; s.dir = -1 } if (s.m < 0) { s.m = 0; s.dir = 1 } } return }
  if (s.part === 'quench') { if (s.pt > 0.95) toss(s); return }
  const slow = (1 - 0.09 * has(s, 'slow')) * (1 - s.kit.calm) * law(s, 'pace', 1), h = dt * slow; for (const q of s.queue) if (s.pt >= q.at) { q.in = true; s.things.push({ ...q, id: s.id++, y: H + 8, rot: between(s, -0.5, 0.5), w: between(s, -2.4, 2.4) }) } if (s.queue.some((q) => q.in)) s.queue = s.queue.filter((q) => !q.in)
  for (const q of s.things) { q.vy += 92 * h * (q.k === 'giant' ? 0.75 : 1); q.x += q.vx * h; q.y += q.vy * h; q.rot += q.w * h * (q.k === 'giant' ? 0.2 : 1); if (q.y > H + 16 && q.vy > 0) { q.gone = true; if (!q.cut && q.h <= s.sharp && q.k !== 'bomb' && q.k !== 'giant') { s.combo = 0; emit(s, 'lost', { x: q.x }) } } } if (s.things.some((q) => q.gone || q.cut)) s.things = s.things.filter((q) => !q.gone && !q.cut)
  if (!s.queue.length && !s.things.length && s.pt > 1) {
    if (s.goal && s.job >= s.goal) { s.done >= s.quota ? (s.won = true) : chip(s, 'short'); s.over = true; emit(s, s.won ? 'won' : 'over'); return }
    if (s.done < s.quota) { emit(s, 'short', { n: s.quota - s.done }); chip(s, 'short'); if (s.over) return } else { s.score += 50 * s.job; emit(s, 'paid', { n: 50 * s.job }) }
    s.sharp = Math.round(Math.max(1, s.sharp * (0.62 + 0.09 * has(s, 'polish'))) * 10) / 10; offerNow(s, BOONS)
  }
}
/** tests: hammers until sharp enough or the risk is too high, then cuts what it can */
export function bot(s, skill = 0.8) {
  if (s.phase !== 'play') return; if (s.part === 'forge') { if ((s.sharp >= s.want + 0.5 && riskOf(s) > 0.02) || riskOf(s) > 0.1 + skill * 0.08) { if (quench(s)) return } if (Math.abs(s.m - s.zone) < zoneW(s) * (0.2 + (1 - skill) * 0.7) && rnd(s) < 0.6) strike(s); return }
  if (s.part === 'cut' && rnd(s) < 0.12 + skill * 0.1) { const q = s.things.find((z) => z.y < 125 && z.vy > -70 && z.k !== 'bomb' && (z.h <= s.sharp || rnd(s) > skill + 0.18)); if (q) { slash(s, q.x - 12, q.y - 4, q.x + 12, q.y + 4); if (rnd(s) < 0.6) lift(s) } }
}
