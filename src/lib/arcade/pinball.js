/**
 * พินบอลผลึกเวท: a real ball on a real table. Left half of the screen = left flipper, right half = right flipper (or one thumb
 * for both). Bumpers are the map's monsters. Three seals wake the map's boss: the rune lanes, the crystal targets, the spinner.
 * Beating the boss drops two more balls. Small fixed steps, so the ball never slips through a wall. The table is 100 × 176.
 */
import { base, emit, clamp } from './kit.js'

export const W = 100, H = 176, R = 2.6, BALLS = 3, L = 4, RT = 88, MID = 46, FLEN = 14.6
const G = 96, REST = 0.46, UP = -0.5, SWING = 16, MAXV = 290, SUB = 8
export const PIV = [[28.4, 150], [63.6, 150]]
/** tables: same bones, other flesh. b = bumpers [x, y, r], t = target bank (x, first y, side), sp = spinner [x1, x2, y], w = extra walls */
export const TABLES = {
  meadow: { b: [[29, 62, 7], [63, 62, 7], [46, 80, 7]], t: { x: 6.5, y: 92, d: 1 }, sp: [76, 88, 78], w: [[76, 62, 76, 92], [88, 102, 81.5, 109]], hp: 10 },
  mine: { b: [[24, 70, 6.5], [46, 60, 7.5], [66, 72, 6.5], [46, 88, 6]], t: { x: 85.5, y: 96, d: -1 }, sp: [4, 16, 74], w: [[16, 58, 17, 88], [4, 100, 10.5, 107]], hp: 13 },
  volcano: { b: [[34, 58, 6.5], [58, 58, 6.5], [28, 78, 6.5], [64, 78, 6.5]], t: { x: 6.5, y: 94, d: 1 }, sp: [77, 88, 70], w: [[77, 56, 77, 84], [88, 100, 81.5, 107], [41, 97, 46, 93], [46, 93, 51, 97]], hp: 16 },
  forest: { b: [[27, 66, 6.5], [46, 58, 7], [65, 66, 6.5], [46, 78, 6]], t: { x: 85.5, y: 94, d: -1 }, sp: [4, 16, 80], w: [[16, 64, 16.5, 92], [4, 102, 10.5, 109]], hp: 11 },
  swamp: { b: [[34, 62, 7.5], [60, 70, 7.5], [40, 86, 6]], t: { x: 6.5, y: 94, d: 1 }, sp: [77, 88, 76], w: [[77, 62, 77, 90], [88, 101, 81.5, 108]], hp: 12 },
  desert: { b: [[25, 60, 6], [46, 66, 8], [67, 60, 6], [32, 82, 5.5], [60, 82, 5.5]], t: { x: 85.5, y: 95, d: -1 }, sp: [4, 15.5, 74], w: [[15.5, 58, 16.5, 86], [4, 101, 10.5, 108]], hp: 14 },
  snow: { b: [[30, 58, 6], [62, 58, 6], [30, 76, 6], [62, 76, 6], [46, 67, 5.5]], t: { x: 6.5, y: 93, d: 1 }, sp: [77, 88, 74], w: [[77, 60, 77, 88], [88, 101, 81.5, 108]], hp: 15 },
  shadow: { b: [[46, 56, 7], [28, 68, 6], [64, 68, 6], [38, 84, 5.5], [54, 84, 5.5]], t: { x: 85.5, y: 95, d: -1 }, sp: [4, 15.5, 76], w: [[15.5, 60, 16.5, 88], [4, 101, 10.5, 108]], hp: 18 },
}
export const RUNES = [30.5, 41, 51.5], POSTS = [25, 35.8, 46.3, 57]
/** the ceiling: half an ellipse over the table and the launch lane */
const CEIL = Array.from({ length: 29 }, (_, i) => { const a = Math.PI + (i / 28) * Math.PI; return [50.5 + Math.cos(a) * 46.5, 44 + Math.sin(a) * 40] })
/** fixed walls [x1, y1, x2, y2, bounce] */
const BONES = [
  ...CEIL.slice(1).map((p, i) => [...CEIL[i], ...p, 0.35]), [L, 44, L, 176, 0.45], [RT, 52, RT, 176, 0.45], [97, 44, 97, 176, 0.3],
  [10, 124, 10, 137, 0.4], [10, 137, 30, 149, 0.3], [82, 124, 82, 137, 0.4], [82, 137, 62, 149, 0.3],
  [17.5, 119, 17.5, 133, 0.4], [17.5, 133, 27, 139.4, 0.4], [74.5, 119, 74.5, 133, 0.4], [74.5, 133, 65, 139.4, 0.4],
  ...POSTS.map((x) => [x, 27, x, 35, 0.5]),
]
const SLINGS = [[17.5, 119, 27, 139.4], [74.5, 119, 65, 139.4]]

export const newBall = (o = {}) => ({ x: 92.5, y: 168, vx: 0, vy: 0, lane: true, still: 0, trail: [], ...o })
export function init(seed, { map = 'meadow', one = false, kit = {}, bosses = 0, hard = 0 } = {}) {
  const T0 = TABLES[map] || TABLES.meadow, T = { ...T0, hp: Math.round(T0.hp * (1 + hard)) }, B = kit.boons || {}
  const s = Object.assign(base(seed, 240), {
    map, one, T, balls: [newBall()], left: BALLS, saver: 0, charge: 0, flip: [{ a: REST, w: 0, on: false }, { a: REST, w: 0, on: false }],
    bump: T.b.map(() => 0), sling: [0, 0], runes: [0, 0, 0], tg: [1, 1, 1], tgT: 0, spin: 0, spinV: 0, spins: 0, seals: [0, 0, 0], boss: null, bossN: 0, mult: 1, kick: [1, 1], shakes: 0, shakeT: 0, tilt: 0, lanes: 0, jack: 0, slow: 0, drained: 0, hitsN: 0, wait: 0, walls: [...BONES, ...T.w.map((w) => [...w, 0.45])], goal: bosses, P: (1 + (kit.pow || 0)) * (B.gem ? 1.3 : 1), fire: !!B.fire, moon: B.moon ? 0.84 : 1, calm: kit.calm || 0, quest: null, quests: 0,
  })
  s.left += kit.life || 0; s.full = s.left; s.mult = Math.min(6, 1 + (kit.first || 0) + (kit.offer || 0)); task(s); return s
}
/** a job on the table, one after another: each gives points and a step of the multiplier */
export const TASKS = { bump: ['ชนปุ่มมอน', 12], spin: ['หมุนกังหัน', 8], target: ['ยิงแผ่นผลึก', 4], rune: ['ผ่านช่องรูน', 4], sling: ['เด้งหนังสติ๊ก', 6] }
function task(s) { const k = Object.keys(TASKS), t = k[(s.quests * 2 + (s.quests >> 2)) % k.length], n = Math.round(TASKS[t][1] * (1 + s.quests * 0.25)); s.quest = { k: t, n, i: 0, th: TASKS[t][0] } }
function work(s, k, x, y) { const q = s.quest; if (q?.k !== k || ++q.i < q.n) return; s.quests++; s.mult = Math.min(6, s.mult + 1); const n = 4000 + s.quests * 2000; add(s, n, x, y, 'quest'); emit(s, 'quest', { n: n * s.mult, th: q.th, x, y }); task(s) }
const add = (s, n, x, y, k) => { if (TASKS[k]) work(s, k, x, y); const v = Math.round(n * s.mult * s.P); s.score += v; emit(s, 'pts', { n: v, x, y, s: k }) }
const SEAL = ['อักษรรูน', 'ผลึก', 'กังหัน']
function seal(s, i, x, y) {
  if (s.boss || s.seals[i]) return
  s.seals[i] = 1; emit(s, 'seal', { i, th: SEAL[i], x, y }); add(s, 2500, x, y, 'seal')
  if (s.seals.every(Boolean)) { const hp = s.T.hp + s.bossN * 4; s.boss = { x: MID, y: 46, r: 9.5, hp, max: hp, t: 0, flash: 0, in: 1.2 }; emit(s, 'boss') }
}
/** push the ball out of a wall and turn it; sv = how fast the wall itself moves there */
function bounce(b, nx, ny, depth, e, svx = 0, svy = 0) {
  b.x += nx * depth; b.y += ny * depth
  const vn = (b.vx - svx) * nx + (b.vy - svy) * ny; if (vn >= 0) return 0
  const k = -vn < 7 ? 0.1 : e; b.vx -= (1 + k) * vn * nx; b.vy -= (1 + k) * vn * ny; return -vn
}
function seg(b, x1, y1, x2, y2, pad = 0) {
  const dx = x2 - x1, dy = y2 - y1, t = clamp(((b.x - x1) * dx + (b.y - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1), px = x1 + dx * t, py = y1 + dy * t, d = Math.hypot(b.x - px, b.y - py)
  return d < R + pad ? { nx: d ? (b.x - px) / d : 0, ny: d ? (b.y - py) / d : -1, depth: R + pad - d, px, py, t } : null
}
export const tipOf = (i, a) => [PIV[i][0] + (i ? -1 : 1) * Math.cos(a) * FLEN, PIV[i][1] + Math.sin(a) * FLEN]

function sub(s, b, dt) {
  b.vy += G * s.moon * dt; const v = Math.hypot(b.vx, b.vy); if (v > MAXV) { b.vx *= MAXV / v; b.vy *= MAXV / v }
  const ox = b.x, oy = b.y; b.x += b.vx * dt; b.y += b.vy * dt
  if (b.lane) { // on the way up the launch lane; the gate shuts behind it
    if (b.x < 86 && b.y < 60) { b.lane = false; emit(s, 'in') } else if (b.y > 168) { b.y = 168; b.vy = b.vy > 12 ? -b.vy * 0.2 : 0 }
    if (b.x < RT + R && b.y > 52) b.x = RT + R
  } else { const c = seg(b, RT, 52, 97, 34); if (c && c.ny < 0.2) bounce(b, c.nx, c.ny, c.depth, 0.3) }
  for (const w of s.walls) { const c = seg(b, w[0], w[1], w[2], w[3]); if (c) { const p = bounce(b, c.nx, c.ny, c.depth, w[4]); if (p > 60) emit(s, 'tok', { x: c.px, y: c.py, v: p }) } }
  if (b.lane) return
  // slingshots
  SLINGS.forEach((q, i) => { const c = seg(b, ...q); if (!c) return; const p = bounce(b, c.nx, c.ny, c.depth, 0.5); if (p > 22 && !s.sling[i]) { s.sling[i] = 0.18; b.vx += c.nx * 74; b.vy += c.ny * 74 - 10; add(s, 50, c.px, c.py, 'sling'); emit(s, 'sling', { i, x: c.px, y: c.py }) } })
  // bumpers: the monsters
  s.T.b.forEach(([x, y, r], i) => { const d = Math.hypot(b.x - x, b.y - y); if (d >= r + R) return; const nx = (b.x - x) / (d || 1), ny = (b.y - y) / (d || 1); bounce(b, nx, ny, r + R - d, 0.6); const sp = b.vx * nx + b.vy * ny, want = 108; if (sp < want) { b.vx += nx * (want - sp); b.vy += ny * (want - sp) } s.bump[i] = 0.22; s.hitsN++; add(s, 100, x, y - r, 'bump'); emit(s, 'bump', { i, x, y }) })
  // the woken boss
  const B = s.boss; if (B && B.in <= 0) { const d = Math.hypot(b.x - B.x, b.y - B.y); if (d < B.r + R) { const nx = (b.x - B.x) / (d || 1), ny = (b.y - B.y) / (d || 1); bounce(b, nx, ny, B.r + R - d, 0.6); b.vx += nx * 60; b.vy += ny * 60; if (B.flash <= 0) { B.hp -= s.fire ? 2 : 1; if (B.hp <= B.max / 2 && !B.rage) { B.rage = true; emit(s, 'bossrage', { x: B.x, y: B.y }) } B.flash = 0.18; add(s, 1000, B.x, B.y - B.r, 'boss'); emit(s, 'bosshit', { x: B.x, y: B.y }); if (B.hp <= 0) bossDown(s) } } }
  // crystal targets: three thin plates
  for (let i = 0; i < 3; i++) if (s.tg[i]) { const y = s.T.t.y + i * 8.2, c = seg(b, s.T.t.x, y, s.T.t.x, y + 6.6); if (c) { bounce(b, c.nx, c.ny, c.depth, 0.5); s.tg[i] = 0; add(s, 500, c.px + s.T.t.d * 6, c.py, 'target'); emit(s, 'target', { i, x: c.px, y: c.py }); if (!s.tg.some(Boolean)) { s.tgT = 2.2; add(s, 1500, c.px + s.T.t.d * 10, c.py, 'bank'); emit(s, 'bank'); seal(s, 1, c.px, c.py) } } }
  // rune lanes at the top and the spinner: crossed, not hit
  if (oy < 31 !== b.y < 31) RUNES.forEach((x, i) => { if (Math.abs(b.x - x) < 4.8) { if (!s.runes[i]) { s.runes[i] = 1; add(s, 300, x, 31, 'rune'); emit(s, 'rune', { i, x }) } if (s.runes.every(Boolean)) { s.runes = [0, 0, 0]; s.mult = Math.min(6, s.mult + 1); s.kick = [1, 1]; emit(s, 'mult', { n: s.mult }); add(s, 1000, MID, 31, 'runes'); seal(s, 0, MID, 31) } } })
  const [a1, a2, ay] = s.T.sp; if (oy < ay !== b.y < ay && b.x > a1 && b.x < a2) { s.spinV = Math.min(46, Math.abs(b.vy) * 0.22); emit(s, 'spin') }
  // flippers
  s.flip.forEach((f, i) => { const [tx, ty] = tipOf(i, f.a), c = seg(b, PIV[i][0], PIV[i][1], tx, ty, 1.5); if (!c) return; const rx = c.px - PIV[i][0], ry = c.py - PIV[i][1], w = (i ? -1 : 1) * f.w; const p = bounce(b, c.nx, c.ny, c.depth, f.w ? 0.35 : 0.28, -w * ry, w * rx); if (Math.abs(f.w) > 1 && p > 40) { s.lastFlip = i; emit(s, 'flipped', { x: c.px, y: c.py, i }) } })
  // the two outlanes each hold one friendly spring
  if (b.y > 163 && b.vy > 0) { const i = b.x < 10 ? 0 : b.x > 82 ? 1 : -1; if (i >= 0 && s.kick[i]) { s.kick[i] = 0; b.vy = -205; b.vx = i ? -4 : 4; b.y = 162; b.x = i ? 85 : 7; emit(s, 'kick', { i, x: b.x, y: b.y }) } }
}
function bossDown(s) {
  const B = s.boss; s.boss = null; s.bossN++; s.seals = [0, 0, 0]; s.jack = 20000 + s.bossN * 5000; add(s, s.jack, B.x, B.y, 'jackpot'); emit(s, 'bossdown', { x: B.x, y: B.y, n: s.jack * s.mult }); s.saver = 12; s.kick = [1, 1]; if (s.goal && s.bossN >= s.goal) { s.won = true; s.over = true; emit(s, 'end'); return }
  while (s.balls.length < 3) s.balls.push(newBall({ x: B.x + (s.balls.length - 1.5) * 9, y: B.y, vx: s.r.range(-40, 40), vy: -30, lane: false }))
}
export function step(s, inp, dt0) {
  if (s.over) return
  s.t += dt0; const h = inp.hold || {}, any = h.left || h.right || h.a || h.l || h.r
  // the last ball about to fall between the flippers: time holds its breath
  const danger = s.balls.length === 1 && !s.balls[0].lane && s.balls[0].y > 136 && s.balls[0].y < 158 && Math.abs(s.balls[0].x - MID) < 20 && s.balls[0].vy > 55 && !s.saver
  s.slow = clamp(s.slow + (danger ? dt0 * 6 : -dt0 * 4), 0, 1); const dt = dt0 * (1 - 0.45 * s.slow)
  s.saver = Math.max(0, s.saver - dt); s.tilt = Math.max(0, s.tilt - dt); s.shakeT = Math.max(0, s.shakeT - dt); if (!s.shakeT) s.shakes = 0
  for (const l of [s.bump, s.sling]) for (let i = 0; i < l.length; i++) l[i] = Math.max(0, l[i] - dt)
  if (s.tgT) { s.tgT = Math.max(0, s.tgT - dt); if (!s.tgT) { s.tg = [1, 1, 1]; emit(s, 'reset') } }
  if (s.boss) { const B = s.boss; B.t += dt; B.flash = Math.max(0, B.flash - dt); B.in = Math.max(0, B.in - dt); B.x = MID + Math.sin(B.t * (B.rage ? 1.5 : 0.9)) * (B.rage ? 19 : 15); B.y = 46 + Math.sin(B.t * 1.7) * 3 }
  if (s.spinV > 0.4) { s.spin += s.spinV * dt; while (s.spin >= 1) { s.spin--; s.spins++; add(s, 60, (s.T.sp[0] + s.T.sp[1]) / 2, s.T.sp[2] - 4, 'spin'); emit(s, 'tick'); if (s.spins >= 12) { s.spins = 0; seal(s, 2, (s.T.sp[0] + s.T.sp[1]) / 2, s.T.sp[2]) } } s.spinV *= 1 - 1.5 * dt } else s.spinV = 0
  // the plunger: hold to pull, let go to shoot
  const wait = s.balls.find((b) => b.lane && b.y > 160 && Math.abs(b.vy) < 5)
  if (wait) { s.wait += dt; if (any) { s.charge = Math.min(1, s.charge + dt * 1.25); s.pull = true } else if (s.pull || s.wait > 6) { const p = s.pull ? 0.72 + 0.28 * s.charge : 0.9; wait.vy = -(150 + 118 * p); wait.vx = 0; s.pull = false; s.charge = 0; s.wait = 0; if (!s.used) s.saver = Math.max(s.saver, 9 + s.calm * 60); emit(s, 'launch', { p }) } } else { s.charge = 0; s.pull = false; s.wait = 0 }
  // flippers follow the thumbs
  const L1 = !wait && !s.tilt && (s.one ? any : h.left || h.l), R1 = !wait && !s.tilt && (s.one ? any : h.right || h.r)
  ;[L1, R1].forEach((on, i) => { const f = s.flip[i]; if (on && !f.on) { emit(s, 'flip', { i }); if (s.runes.some(Boolean)) s.runes = i ? [s.runes[2], s.runes[0], s.runes[1]] : [s.runes[1], s.runes[2], s.runes[0]] } f.on = !!on })
  // a flick shakes the table; three in a row and it tilts
  if (inp.press.n && !s.tilt) { s.shakes++; s.shakeT = 2.4; for (const b of s.balls) if (!b.lane) { b.vx += (inp.press.n < 0 ? -1 : 1) * 34; b.vy -= 22 } emit(s, 'nudge', { d: inp.press.n }); if (s.shakes > 2) { s.tilt = 3; s.shakes = 0; emit(s, 'tilt') } }
  const d = dt / SUB
  for (let k = 0; k < SUB; k++) {
    for (const f of s.flip) { const to = f.on ? UP : REST, a = f.a; f.a = f.a < to ? Math.min(to, f.a + SWING * 0.6 * d) : Math.max(to, f.a - SWING * d); f.w = (f.a - a) / d }
    for (const b of s.balls) if (!b.gone) sub(s, b, d)
    for (let i = 0; i < s.balls.length; i++) for (let j = i + 1; j < s.balls.length; j++) { const a = s.balls[i], b = s.balls[j], dx = b.x - a.x, dy = b.y - a.y, q = Math.hypot(dx, dy); if (q && q < R * 2 && !a.lane && !b.lane) { const nx = dx / q, ny = dy / q, o = (R * 2 - q) / 2, vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o; if (vn < 0) { a.vx += vn * nx; a.vy += vn * ny; b.vx -= vn * nx; b.vy -= vn * ny } } }
  }
  for (const b of s.balls) {
    b.trail.push([b.x, b.y]); if (b.trail.length > 9) b.trail.shift()
    b.still = !b.lane && Math.hypot(b.vx, b.vy) < 5 ? b.still + dt : 0; if (b.still > (b.y > 140 && s.flip.some((f) => f.on) ? 6 : 1.4)) { b.vx += s.r.range(-50, 50); b.vy -= 60; b.still = 0 } // never stuck
    if (b.y > H + 5 || b.x < -4 || b.x > 104 || b.y < -6 || !Number.isFinite(b.x)) b.gone = true
  }
  const out = s.balls.filter((b) => b.gone); if (!out.length) return
  s.balls = s.balls.filter((b) => !b.gone)
  if (s.balls.length) { emit(s, 'drop'); return }
  if (s.saver > 0) { s.balls = [newBall()]; emit(s, 'saved'); s.saver = 0; s.used = true; return }
  s.drained++; s.left--; s.used = false; s.mult = 1; s.kick = [1, 1]; emit(s, 'drain', { left: s.left }); if (s.left <= 0) { s.over = true; emit(s, 'end') } else s.balls = [newBall()]
}
export const boost = (s) => { s.saver = Math.max(s.saver, 15); s.kick = [1, 1]; s.mult = Math.min(6, s.mult + 1); emit(s, 'mult', { n: s.mult }) }
export function result(s) { const q = s.goal ? (s.won ? 0.62 + 0.2 * clamp((s.left - 1) / 2, 0, 1) + 0.18 * clamp(s.score / 160000, 0, 1) : 0.5 * clamp(s.score / 60000, 0, 1)) : clamp(Math.log10(Math.max(1, s.score) / 2500) / Math.log10(80), 0, 1); return { q, ...(s.goal ? { won: !!s.won } : {}), score: Math.round(s.score), lines: [`ปราบบอสโต๊ะ ${s.bossN} ครั้ง · ชนมอน ${s.hitsN}`, `ตัวคูณสุดท้าย ×${s.mult} · โดนลูกหล่น ${s.drained}`] } }
/** the bot flips when a ball is over a flipper and coming down; a weak one is late or misses the beat */
export function bot(s, skill, rnd) {
  const hold = {}; if (s.balls.some((b) => b.lane && b.y > 160 && Math.abs(b.vy) < 5)) { if (s.charge < 0.55 + rnd() * 0.2) hold.left = 1; return { hold, press: {} } }
  for (const i of [0, 1]) {
    const k = `f${i}`, b = s.balls.find((q) => !q.lane && q.vy > -20 && q.y > 139 && q.y < 157 && (i ? q.x > MID - 1 && q.x < 63 : q.x < MID + 1 && q.x > 29)), c = (s.bm ||= {})
    if (b && !c[k]) c[k] = { t: s.t + (1 - skill) * rnd() * 0.16, x: rnd() < (1 - skill) * 0.35, till: 0 }
    if (c[k]) { const near = b && Math.abs(b.x - PIV[i][0]) > 6.5 + rnd() * 3; if (!c[k].till && (near || s.t > c[k].t + 0.5) && s.t >= c[k].t) c[k].till = s.t + 0.16; if (c[k].till > s.t && !c[k].x) hold[i ? 'right' : 'left'] = 1; if ((c[k].till && s.t > c[k].till + 0.1) || (!b && !c[k].till)) c[k] = null }
  }
  return { hold, press: {} }
}
