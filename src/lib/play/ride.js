/**
 * ซิ่งลงเขา — a sled full of crates runs downhill, bandits behind it. Tap: jump. Hold in the air: turn over backwards. A landing along
 * the slope after a turn gives a burst of speed; a bad one costs a crate, so do rocks, chasms and bandits. A gift at every village.
 * Rails to slide on, walls to kick off, springs, mud and ice belong to the lands; tricks in a row make one chain and fill the wings.
 * On the last stretch of a stage a beast hunts him: every clean trick throws a firework at it.
 * Metres, y points down. The hill is made piece by piece from the seed.
 */
import { DT, clamp, seedOf, rnd, between, int, emit } from './kit.js'
import { outfit, offerNow } from './outfit.js'

export const G = 27, TOWN = 450, CALM = 5
export const BOONS = {
  crate: { th: 'Extra Crate', d: 'ได้ลังเพิ่ม 1 ใบ', e: '📦' }, spring: { th: 'Sled Springs', d: 'กระโดดสูงขึ้น 14%', e: 'sk_streak3', max: 3 }, spin: { th: 'Quick Flip', d: 'หมุนตัวเร็วขึ้น 18%', e: '🌀', max: 3 },
  wax: { th: 'Slick Wax', d: 'เลื่อนฝืดน้อยลง วิ่งเร็วขึ้น', e: '🧊', max: 3 }, magnet: { th: 'Coin Magnet', d: 'ดูดเหรียญจากไกลขึ้น', e: '🪙', max: 3 }, wing: { th: 'Air Jump', d: 'แตะซ้ำกลางอากาศได้อีก 1 ครั้ง', e: '🦅', max: 2 },
  dog: { th: 'Guard Dog', d: 'โจรวิ่งช้าลง', e: 'em_glowpaw', max: 3 }, vest: { th: 'Tight Ropes', d: 'พลาดครั้งแรกของทุกช่วง ลังไม่หล่น', e: '🪢', max: 1 }, flame: { th: 'Tail Fire', d: 'แรงส่งหลังลงพื้นแรงขึ้น 30%', e: '🔥', max: 3 }, bounty: { th: 'Show Bounty', d: 'คะแนนตีลังกาเพิ่ม 50%', e: '⭐' },
  comet: { th: 'Comet Run', d: 'แรงส่งอยู่นานขึ้นเกือบ 2 เท่า ชนหินแตกได้ตลอดช่วงนั้น', e: '☄️', max: 1, mix: ['flame', 'wax'] }, glide: { th: 'Glide Wings', d: 'กลางอากาศร่วงช้าลง มีเวลาตีลังกาเพิ่ม', e: '🦅', max: 1, mix: ['spring', 'wing'] }, burst: { th: 'Star Rain', d: 'ลงพื้นสวยหลังตีลังกา ดูดเหรียญรอบ ๆ ทั้งหมด', e: '🌟', max: 1, mix: ['magnet', 'bounty'] }, iron: { th: 'Iron Crate', d: 'เชือกมัดซ่อมตัวเองทุก 20 วินาที', e: '🛡️', max: 1, mix: ['vest', 'crate'] },
}
/** the two roads after a village */
export const WAYS = { high: { th: 'Highway', d: 'เรียบกว่า พักมือได้', e: 'em_meadow' }, wild: { th: 'Cliff Shortcut', d: 'หลุมและหินถี่ แต่คะแนน ×1.6 และได้ลังเพิ่ม 1 ใบเมื่อถึงหมู่บ้าน', e: 'em_mine' } }
/** what a land has that others have not: rail, wall, pad (a spring), mud, ice */
export const PARTS = { meadow: ['rail', 'pad'], forest: ['rail', 'rail', 'wall'], mine: ['rail', 'wall', 'rail'], swamp: ['pad', 'mud', 'pad'], desert: ['mud', 'rail', 'wall'], snow: ['ice', 'rail', 'ice'], volcano: ['pad', 'wall', 'pad'], shadow: ['rail', 'wall', 'pad'] }
export const HUNTER = { meadow: 'boar', forest: 'ent', mine: 'crystal_wyrm', swamp: 'croc', desert: 'sandworm', snow: 'mammoth', volcano: 'red_dragon', shadow: 'shadow_lord' }
const LANDS = ['meadow', 'forest', 'desert', 'snow', 'volcano', 'shadow']
export const landOf = (x, s) => s?.map || LANDS[Math.floor(x / TOWN) % LANDS.length]
const law = (s, k, d = 0) => s.law?.[k] ?? d
const has = (s, k) => s.boons[k] || 0

/** opt.towns: stop at that village (an activity); without it the hill never ends */
export function init(seed, opt = {}) {
  const s = { goal: opt.towns || 0, up: (opt.hard || 0) * 420, rs: seedOf(seed), t: 0, ev: [], h: [], hx: 0, x: 8, y: 0, v: 17, vx: 17, vy: 0, a: 0, w: 0, air: false, turn: 0, at: 0, jumps: 0, hold: false, crates: 3, lost: 0, score: 0, coins: [], rocks: [], gaps: [], deco: [], rails: [], walls: [], pads: [], mats: [], bombs: [], rail: null, wall: null, wing: 0, glide: 0, boss: null, links: 0, town: TOWN, thief: -32, safe: 0, boost: 0, combo: 0, best: 0, flips: 0, tricks: 0, vested: false, boons: {}, offer: null, phase: 'play', over: false, id: 1, gen: 0, base: 0 }
  outfit(s, opt, BOONS, gain); s.crates = Math.max(1, s.crates + s.kit.life); piece(s, 'flat', 40); while (s.h.length < 260) next(s); s.y = hill(s, s.x); return s
}
/** heights are kept one per metre, from metre s.hx on */
export const hill = (s, x) => { const q = clamp(x - s.hx, 0, s.h.length - 1.001), i = Math.floor(q); return s.h[i] + (s.h[i + 1] - s.h[i]) * (q - i) }
export const slope = (s, x) => Math.atan2(hill(s, x + 0.6) - hill(s, x - 0.6), 1.2)
export const gapAt = (s, x) => s.gaps.find((g) => x > g.a && x < g.b)
function piece(s, k, L, A = 0) {
  const x0 = s.hx + s.h.length, y0 = s.h.length ? s.h[s.h.length - 1] : 0, fall = 0.2
  for (let i = 1; i <= L; i++) { const u = i / L; let y = y0 + fall * i; if (k === 'hill') y -= A * 0.5 * (1 - Math.cos(u * Math.PI * 2)); if (k === 'drop') y += A * (1 - Math.cos(u * Math.PI)) * 0.5; if (k === 'ramp') y -= u < 0.62 ? A * (u / 0.62) ** 2 : A * Math.max(0, 1 - (u - 0.62) / 0.06); s.h.push(y) } return x0
}
function coins(s, x0, n, up, arc) { for (let i = 0; i < n; i++) s.coins.push({ x: x0 + i * 2.6, dy: up + (arc ? Math.sin(((i + 0.5) / n) * Math.PI) * arc : 0), id: s.id++ }) }
/** a point on a rail */
export const railY = (r, x) => r.ya + ((r.yb - r.ya) * (x - r.a)) / (r.b - r.a)
function part(s, k) {
  if (k === 'rail') { const L = 22 + int(s, 16), x = piece(s, 'flat', 7 + L), a = x + 7, b = a + L - 1; piece(s, 'flat', 14); s.rails.push({ a, b, ya: hill(s, a) - 2.2, yb: hill(s, b) - 3.4, id: s.id++ }); s.rocks.push({ x: a + L * 0.4, r: 1.2, id: s.id++, k: 0 }); if (L > 28) s.rocks.push({ x: a + L * 0.75, r: 1.2, id: s.id++, k: 1 }); const R = s.rails[s.rails.length - 1]; for (let i = 0; i < L / 3 - 1; i++) { const cx = a + 2 + i * 3; s.coins.push({ x: cx, dy: hill(s, cx) - railY(R, cx) + 1.3, id: s.id++ }) } return }
  if (k === 'wall') { const x = piece(s, 'flat', 16) + 15, y = s.h[s.h.length - 1], T = 7 + rnd(s) * 1.6; s.h.push(y - T); s.walls.push({ x: x + 1, top: y - T, id: s.id++ }); piece(s, 'flat', 14); coins(s, x + 3, 5, 2, 1.6); return }
  if (k === 'pad') { const x = piece(s, 'flat', 12) + 6; s.pads.push({ x, id: s.id++ }); coins(s, x + 6, 9, 5, 5); piece(s, 'drop', 30, 7); return }
  const L = 20 + int(s, 12), x = piece(s, 'flat', L + 6); s.mats.push({ a: x + 3, b: x + 3 + L, k, id: s.id++ }); if (k === 'mud') coins(s, x + 5, 6, 3.2, 2); else s.rocks.push({ x: x + L * 0.7, r: 1.1, id: s.id++, k: 0 })
}
function next(s) {
  const far = s.hx + s.h.length, wild = s.way === 'wild', hard = Math.min(1, (far + s.up) / 2600 + (wild ? 0.25 : 0)); let r = rnd(s); s.gen++; const g0 = 0.1 * (law(s, 'gap', 1) - 1 + (wild ? 1 : 0)), r0 = 0.12 * (law(s, 'rock', 1) - 1 + (wild ? 1 : 0)); if (far > 80 && s.gen - (s.pg || 0) > 1 && rnd(s) < 0.34 + hard * 0.1) { s.pg = s.gen; const l = PARTS[landOf(far, s)]; part(s, l[int(s, l.length)]); return } if (far > 160 && r < g0) r = 0.72; else if (far > 60 && r < g0 + r0) r = 0.95
  if (r < 0.34) { const L = int(s, 14) + 26, A = between(s, 3.2, 6.5), x = piece(s, 'hill', L, A); if (rnd(s) < 0.6) coins(s, x + L * 0.42, 6, 1.6, 3) }
  else if (r < 0.52 - hard * 0.1) { const L = int(s, 12) + 24, x = piece(s, 'drop', L, between(s, 6, 13)); if (rnd(s) < 0.5) coins(s, x + 4, 5, 1.2, 0) }
  else if (r < 0.7 - hard * 0.1) { const A = between(s, 3.4, 5.4), x = piece(s, 'ramp', 26, A); coins(s, x + 17, 9, 2.5, 6); piece(s, 'flat', 12) }
  else if (r < 0.8 - hard * 0.02 && far > 160) { const L = 7 + Math.round(hard * 7) + int(s, 4) + law(s, 'wide'); piece(s, 'flat', 8); const x = piece(s, 'ramp', 12, 1.6), a = x + 8, b = a + L; piece(s, 'flat', L + 10); s.gaps.push({ a, b }); coins(s, a - 1, Math.ceil(L / 2.4), 3, 2) }
  else { const x = piece(s, 'flat', 16 + int(s, 12)); if (far > 60) { s.rocks.push({ x: x + 8, r: 1.15 + rnd(s) * 0.5, id: s.id++, k: int(s, 3), v: law(s, 'roll') }); if (rnd(s) < hard * 0.8) s.rocks.push({ x: x + 8 + between(s, 2.2, 2.8 + hard * 2), r: 1, id: s.id++, k: int(s, 3) }); coins(s, x + 5, 4, 3.4, 1.4) } }
  if (rnd(s) < 0.8) s.deco.push({ x: far + between(s, 0, 18), k: int(s, 4), z: between(s, 0.8, 1.25), back: rnd(s) < 0.6, id: s.id++ })
}
const jumpV = (s) => 13.4 * (1 + 0.14 * has(s, 'spring')) * law(s, 'jump', 1)
export function press(s) {
  if (s.phase !== 'play' || s.over) return; s.hold = true
  if (s.wall) { const w = s.wall; s.wall = null; s.kick = w.id; s.climb = w.top; s.boost = Math.max(s.boost, 0.9); s.air = true; s.vx = Math.max(15, s.vx || 15); s.vy = -Math.max(jumpV(s), Math.sqrt(2 * G * (Math.max(0, s.y - w.top) + 2.4))); s.turn = 0; s.at = 0; s.jumps = 0; link(s, 'kick', 30); emit(s, 'kick', { x: s.x, y: s.y }); return }
  if (s.rail) { s.rail = null; s.air = true; s.vx = Math.max(12, s.v * Math.cos(s.a)); s.vy = Math.min(4, s.v * Math.sin(s.a)) - jumpV(s) * 0.95; s.turn = 0; s.at = 0; s.jumps = 0; emit(s, 'jump', { x: s.x, y: s.y }); return }
  if (!s.air) { s.air = true; const a = slope(s, s.x); s.vx = Math.max(12, s.v * Math.cos(a)); s.vy = Math.min(s.v * Math.sin(a), 6) - jumpV(s); s.turn = 0; s.at = 0; s.jumps = 0; emit(s, 'jump', { x: s.x, y: s.y }) }
  else if (s.jumps < has(s, 'wing')) { s.jumps++; s.vy = -jumpV(s) * 0.85; emit(s, 'jump', { x: s.x, y: s.y, air: true }) }
}
/** one more thing in the chain: rails, kicks and springs keep it alive between two turns */
function link(s, k, pts) { s.combo = s.t - (s.last ?? -9) < CALM ? s.combo + 1 : 1; s.last = s.t; s.links++; s.chain = Math.max(s.chain || 0, s.combo); const n = Math.round(pts * (1 + Math.min(12, s.combo) * 0.25) * s.P); s.score += n; s.wing = Math.min(100, s.wing + 9); emit(s, 'link', { x: s.x, y: s.y, w: k, pts: n, combo: s.combo }) }
/** full wings: glide for a while; hold = climb */
export function fly(s) { if (s.phase !== 'play' || s.over || s.wing < 100) return false; s.wing = 0; s.glide = 4.2 + has(s, 'glide') * 1.5; s.rail = s.wall = null; if (!s.air) { s.air = true; s.vx = Math.max(16, s.v); s.at = 0; s.turn = 0; s.jumps = 0 } s.vx = Math.max(s.vx, 24); s.vy = -13; s.w = 0; s.wings = (s.wings || 0) + 1; emit(s, 'wing', { x: s.x, y: s.y }); return true }
export const release = (s) => { s.hold = false }
function lose(s, why) {
  if (s.safe > 0) return; s.combo = 0; s.safe = 1.7
  if (has(s, 'vest') && !s.vested) { s.vested = true; emit(s, 'held', { x: s.x, y: s.y }); return }
  s.crates--; s.lost++; emit(s, 'lose', { x: s.x, y: s.y, why }); if (s.crates <= 0) { s.over = true; emit(s, 'over') }
}
function land(s, a) {
  const d = Math.abs(Math.atan2(Math.sin(s.a - a), Math.cos(s.a - a))), n = Math.floor((Math.abs(s.turn) + 0.9) / 6.283); s.air = false; const along = s.vx * Math.cos(a) + s.vy * Math.sin(a)
  if (d > 1.15) { s.v = Math.max(9, along * 0.45); s.a = a; s.w = 0; emit(s, 'crash', { x: s.x, y: s.y }); lose(s, 'fall'); return }
  s.v = Math.max(10, along); s.a = a; s.w = 0; const clean = d < 0.42
  if (n) { s.combo = s.t - (s.last ?? -9) < CALM ? s.combo + 1 : 1; s.last = s.t; s.flips += n; s.best = Math.max(s.best, n); const pts = Math.round(60 * n * n * (1 + Math.min(12, s.combo) * 0.25) * (clean ? 1.5 : 1) * (1 + 0.5 * has(s, 'bounty')) * s.P * (s.way === 'wild' ? 1.6 : 1)); s.score += pts; s.boost = Math.min(has(s, 'comet') ? 5.8 : 3.2, s.boost + (0.7 + n * 0.5) * (clean ? 1.25 : 0.8) * (has(s, 'comet') ? 1.8 : 1) * law(s, 'after', 1)); s.chain = Math.max(s.chain || 0, s.combo); s.wing = Math.min(100, s.wing + 22 * n + (clean ? 8 : 0)); if (clean) { s.cleans = (s.cleans || 0) + 1; strike(s, n) } if (clean && has(s, 'burst')) for (const c of s.coins) if (!c.got && Math.abs(c.x - s.x) < 45) { c.got = true; s.score += 10; s.tricks++; emit(s, 'coin', { x: c.x, y: hill(s, c.x) - c.dy }) }; s.v += (4 + n * 3.4) * (clean ? 1 : 0.5) * (1 + 0.3 * has(s, 'flame')); emit(s, 'trick', { x: s.x, y: s.y, n, clean, pts, combo: s.combo }) }
  else emit(s, 'land', { x: s.x, y: s.y, v: s.vy, clean, at: s.at })
}
/** the beast behind him: a clean trick throws a firework at it */
function strike(s, n) { const b = s.boss; if (!b || b.hp <= 0) return; b.hp -= n; b.hit = s.t; emit(s, 'zap', { x: s.x, y: s.y, left: Math.max(0, b.hp) }); if (b.hp <= 0) { b.gone = s.t; s.score += 300; s.felled = (s.felled || 0) + 1; s.crates = Math.max(s.crates, Math.min(5, s.crates + 1)); s.thief = s.x - 58; emit(s, 'fell', { x: s.thief, y: s.y }) } }
function hunt(s, dt) {
  const last = s.goal ? s.goal > 2 && s.seen === s.goal - 1 : (s.seen || 0) % 4 === 3; if (last && !s.boss) { s.boss = { hp: 3 + Math.min(3, Math.floor((s.x + s.up) / 1500)), cd: 5, at: s.t }; s.boss.max = s.boss.hp; s.thief = s.x - 46; emit(s, 'hunt', { m: HUNTER[landOf(s.x, s)] }) } if (!last && s.boss) s.boss = null
  const b = s.boss; if (b && b.hp > 0) { b.cd -= dt; if (b.cd <= 0) { b.cd = Math.max(2.8, 5 - (s.x + s.up) * 0.0006); b.act = s.t; const x = s.x + Math.max(22, s.vx * 1.6); if (!gapAt(s, x) && !s.walls.some((w) => Math.abs(w.x - x) < 5)) s.bombs.push({ x, t: 1.6, id: s.id++ }) } }
  for (const q of s.bombs) { q.t -= dt; if (q.t <= 0) { q.done = true; const y = hill(s, q.x); emit(s, 'boom', { x: q.x, y }); if (Math.abs(q.x - s.x) < 3 && s.y > y - 3 && !(s.glide > 0)) lose(s, 'bomb') } } s.bombs = s.bombs.filter((q) => !q.done)
}
export const thiefV = (s) => (s.boss && s.boss.hp <= 0 ? 0 : 1) * (17 + (s.x + s.up) * 0.0042 + Math.max(0, s.x - 2200) * 0.0036) * (1 - 0.07 * has(s, 'dog')) * (1 - s.kit.calm) * law(s, 'thief', 1)
function gain(s, k) { s.boons[k] = has(s, k) + 1; if (k === 'crate') s.crates++ }
export function chooseWay(s, i) { if (s.phase !== 'fork' || !s.ways?.[i]) return; s.way = s.ways[i]; s.ways = null; s.phase = 'play'; s.safe = Math.max(s.safe, 1.2); s.thief = Math.min(s.thief, s.x - 34); emit(s, 'way', { w: s.way }) }
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); s.offer = null; s.phase = 'fork'; s.ways = ['high', 'wild']; s.vested = false; s.safe = Math.max(s.safe, 1.2); s.thief = Math.min(s.thief, s.x - 34); emit(s, 'boon', { b: k }) }
/** a spring of the land under the sled */
function pad(s, x9) { const p = s.pads.find((q) => !q.used && x9 <= q.x && s.x > q.x && s.y > hill(s, q.x) - 1.6); if (!p) return false; p.used = true; s.air = true; s.vx = Math.max(17, s.v || s.vx); s.vy = -20 * (1 + 0.05 * has(s, 'spring')); s.y = hill(s, s.x) - 0.3; s.turn = 0; s.at = 0; s.jumps = 0; link(s, 'pad', 20); emit(s, 'pad', { x: s.x, y: s.y, id: p.id }); return true }
/** a wall in the way: he hangs on it until he kicks off */
function bump(s, x9) { const w = s.walls.find((q) => q.id !== s.kick && x9 <= q.x - 0.9 && s.x > q.x - 1 && s.y > q.top + 0.25); if (!w) return false; s.x = w.x - 1; s.wall = w; s.air = false; s.glide = 0; s.vx = Math.max(15, s.vx); s.turn = 0; s.w = 0; emit(s, 'wall', { x: s.x, y: s.y }); return true }
export function step(s, dt = DT) {
  if (s.over || s.phase === 'pick') return
  if (s.phase === 'fork') return
  s.t += dt; if (has(s, 'iron') && s.vested && (s.mend = (s.mend || 0) + dt) > 20) { s.mend = 0; s.vested = false } s.safe = Math.max(0, s.safe - dt); s.boost = Math.max(0, s.boost - dt); s.at += dt
  s.glide = Math.max(0, s.glide - dt); hunt(s, dt); if (s.over) return
  const x9 = s.x, mat = s.mats.find((m) => s.x > m.a && s.x < m.b)
  if (s.wall) { s.v = 12; s.y = Math.min(hill(s, s.x - 0.3), s.y + 3.2 * dt); s.a += (-0.45 - s.a) * Math.min(1, dt * 12) }
  else if (s.rail) { const r = s.rail, a = Math.atan2(r.yb - r.ya, r.b - r.a); s.v += ((s.boost > 0 ? 33 : 25) - s.v) * Math.min(1, dt * 1.6); s.x += s.v * Math.cos(a) * dt; s.a += (a - s.a) * Math.min(1, dt * 18); s.last = s.t; s.ground = (s.ground || 0) + s.v * dt; if (s.ground > 6) { s.ground = 0; s.score += Math.round((4 + s.combo * 2) * s.P); emit(s, 'grind', { x: s.x, y: s.y }) } if (s.x >= r.b) { s.rail = null; s.air = true; s.vx = s.v * Math.cos(a); s.vy = s.v * Math.sin(a) - 3; s.turn = 0; s.at = 0; s.jumps = 0; s.w = 0 } else s.y = railY(r, s.x) }
  else if (!s.air) {
    const a = slope(s, s.x), top = (mat && !s.boost ? { mud: 0.62, ice: 1.25 }[mat.k] : 1) * Math.min(30, 20 + s.x * 0.0028) * (1 + s.kit.pow * 0.35) + law(s, 'top') + 1.5 * has(s, 'wax') + (s.boost > 0 ? 11 : 0); s.v += (G * Math.sin(a) * 0.45 + 6 - 8.4 * (s.v / top) ** 2) * dt; s.v = clamp(s.v, 7, 52)
    const nx = s.x + s.v * Math.cos(a) * dt, vy = s.v * Math.sin(a), ny = s.y + vy * dt + G * dt * dt * 0.5, h = hill(s, nx), gap = gapAt(s, nx); s.a += Math.atan2(Math.sin(a - s.a), Math.cos(a - s.a)) * Math.min(1, dt * 18); s.vx = s.v * Math.cos(a); s.x = nx; if (pad(s, x9) || bump(s, x9)) { /* up or against the wall */ } else
    if (gap || h > ny + 0.05) { s.air = true; s.vy = vy + G * dt; s.y = ny; s.turn = 0; s.at = 0; s.jumps = 0; s.w = 0; if (!gap) emit(s, 'fly', { x: s.x, y: s.y }) } else s.y = h
  } else if (s.glide > 0) { s.vy += ((s.hold ? -7 : 3.4) - s.vy) * Math.min(1, dt * 4); s.x += s.vx * dt; s.y += s.vy * dt; s.a += (0.06 * s.vy - s.a) * Math.min(1, dt * 6); s.w = 0; s.turn = 0; s.last = s.t; const h = hill(s, s.x); if (s.y > h - 1.2) { s.y = h - 1.2; s.vy = Math.min(0, s.vy) } if (s.y < h - 17) s.y = h - 17; bump(s, x9)
  } else {
    const y9 = s.y; s.vy += G * dt * (has(s, 'glide') && s.vy > 0 ? 0.72 : 1) * law(s, 'float', 1); if (s.climb != null && (s.y < s.climb - 0.4 || s.vy > 0)) s.climb = null; if (s.climb == null) s.x += s.vx * dt; s.y += s.vy * dt; const spin = 7.8 * (1 + 0.18 * has(s, 'spin'))
    if (s.hold && s.at > 0.1) s.w += (-spin - s.w) * Math.min(1, dt * 14); else { s.w += (0 - s.w) * Math.min(1, dt * 9); const a = slope(s, s.x + s.vx * 0.25), d = Math.atan2(Math.sin(a - s.a), Math.cos(a - s.a)); if (Math.abs(d) < 1.25) s.a += d * Math.min(1, dt * 4.2) }
    s.a += s.w * dt; s.turn += s.w * dt; const gap = gapAt(s, s.x), h = hill(s, s.x), rl = s.vy > 0 && s.rails.find((r) => s.x > r.a && s.x < r.b && y9 <= railY(r, x9) + 0.5 && s.y >= railY(r, s.x) - 0.1 && y9 > railY(r, x9) - 6)
    if (rl && Math.abs(Math.atan2(Math.sin(s.a), Math.cos(s.a))) < 1.3) { if (Math.floor((Math.abs(s.turn) + 0.9) / 6.283)) { land(s, 0); if (s.over) return } s.air = false; s.rail = rl; s.y = railY(rl, s.x); s.v = Math.max(16, s.vx); s.w = 0; s.ground = 0; link(s, 'rail', 25) } else if (bump(s, x9)) { /* he hangs on it */ } else if (pad(s, x9)) { /* up again */ }
    else if (gap) { if (s.y > h + 9) { emit(s, 'crash', { x: s.x, y: s.y, gap: true }); s.x = gap.b + 2; s.y = hill(s, s.x); s.air = false; s.v = 13; s.a = slope(s, s.x); s.safe = 0; lose(s, 'gap') } else if (s.x > gap.b - 0.8 && s.y > hill(s, gap.b) + 0.4 && s.y < hill(s, gap.b) + 4) { s.x = gap.b + 0.5; s.y = hill(s, s.x); land(s, slope(s, s.x)) } }
    else if (s.y >= h) { s.y = h; land(s, slope(s, s.x)) }
  }
  s.dist = Math.floor(s.x - 8)
  for (const r of s.rocks) if (r.v && !r.hit && r.x - s.x < 70 && !s.walls.some((w) => r.x - r.v * dt < w.x + 1 && r.x > w.x)) r.x -= r.v * dt // lava rocks roll towards him
  for (const r of s.rocks) if (!r.hit && !(s.glide > 0) && Math.abs(r.x - s.x) < r.r + 0.7 && s.y > hill(s, r.x) - r.r * 1.5) { r.hit = true; const fire = s.boost > 0; emit(s, 'rock', { x: r.x, y: hill(s, r.x), fire, id: r.id }); if (fire) s.score += 40; else { s.v *= 0.55; s.vx *= 0.7; lose(s, 'rock') } }
  const reach = 1.9 + 2.4 * has(s, 'magnet'); for (const c of s.coins) if (!c.got && Math.abs(c.x - s.x) < reach && Math.abs(hill(s, c.x) - c.dy - (s.y - 1.2)) < reach) { c.got = true; s.score += Math.round(10 * law(s, 'coin', 1)); s.tricks++; emit(s, 'coin', { x: c.x, y: hill(s, c.x) - c.dy }) }
  s.thief = Math.max(s.x - 58, s.thief + thiefV(s) * (s.wall ? 0.25 : mat?.k === 'mud' ? 0.72 : 1) * dt); if (s.x - s.thief < 1.6) { emit(s, 'steal', { x: s.x, y: s.y }); s.safe = 0; lose(s, 'thief'); s.thief = s.x - 36; s.v += 7 }
  if (s.x > s.town && !s.air && !s.over) { s.town += TOWN; s.score += 100; s.seen = (s.seen || 0) + 1; if (s.way === 'wild') { s.crates = Math.max(s.crates, Math.min(5, s.crates + 1)); s.wild = (s.wild || 0) + 1 } if (s.goal && s.seen >= s.goal) { s.won = true; s.over = true; emit(s, 'won'); return } offerNow(s, BOONS); s.hold = false; emit(s, 'town', { land: landOf(s.x + 5, s) }) }
  if (s.x - s.hx > 130) { const n = 60; s.h.splice(0, n); s.hx += n; const o = (l) => l.filter((q) => (q.x ?? q.b) > s.hx); s.coins = o(s.coins).filter((c) => !c.got); s.rocks = o(s.rocks); s.gaps = o(s.gaps); s.rails = o(s.rails); s.walls = o(s.walls); s.pads = o(s.pads); s.mats = o(s.mats); s.deco = o(s.deco) } while (s.hx + s.h.length - s.x < 170) next(s)
}
/** a plain driver for tests: jumps rocks and chasms, turns over when there is time */
export function bot(s, skill = 1) {
  if (s.phase === 'fork') { chooseWay(s, rnd(s) < skill * 0.5 ? 1 : 0); return } if (s.phase !== 'play') return; if (s.wing >= 100 && rnd(s) < skill * 0.02) fly(s); if (s.glide > 0) { s.hold = s.y > hill(s, s.x) - 6; return } if (s.wall) { if (rnd(s) < 0.04 + skill * 0.16) press(s); return } if (s.rail) { if (s.rail.b - s.x < 1.5 && rnd(s) < skill * 0.5) press(s); else release(s); return } if (!s.air) { const rl = s.rails.find((q) => q.a > s.x && q.a - s.x < 5), w = s.walls.find((q) => q.x > s.x && q.x - s.x < 7), bm = s.bombs.find((q) => q.t < 0.4 && Math.abs(q.x - s.x) < 5); if ((rl || w || bm) && rnd(s) < skill * 0.3) { press(s); return } const look = s.v * 0.36, r = s.rocks.find((q) => !q.hit && q.x > s.x && q.x - s.x < look), g = s.gaps.find((q) => q.a > s.x && q.a - s.x < 2.5); if ((r || g) && rnd(s) < skill) press(s); else release(s); return }
  if (s.rails.some((r) => r.a < s.x + 6 && r.b > s.x) && Math.abs(s.turn) < 0.3) { s.hold = false; return } let y = s.y, vy = s.vy, x = s.x, t = 0; while (t < 4 && (gapAt(s, x) || y < hill(s, x))) { t += 0.05; vy += G * 0.05; y += vy * 0.05; x += s.vx * 0.05 } const spin = 7.8 * (1 + 0.18 * has(s, 'spin')), part = (((s.turn % 6.283) + 6.283) % 6.283) || 6.283, need = part / spin; if (Math.abs(s.turn) < 0.3 ? t > 6.283 / spin + 0.25 && skill > 0.5 : need > 0.12 && need < t + 0.3) s.hold = true; else s.hold = false
}
