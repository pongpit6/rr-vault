/**
 * ฝูงบุก, Swarm (owner 26 Dec 2026: "we could go in and play during the hunt or leave it; no extra drops, only for the fun").
 * One thumb: he walks, the party strikes by itself. The monsters of the land come in swarms and leave gems; a full bar is a level and
 * one gift of three. A dash carries him through them. After two minutes the boss of the land comes, with its red places on the ground.
 * Nothing is won but the level he reached: no drop, no EXP, no shard.
 * Round four (27 Dec 2026): on the way things turn up, in another order every time: powder barrels, a straw man the swarm runs to instead of him, a
 * great wave that sweeps the field. None of them can hurt him.
 * Big round (28 Dec 2026): a dash sets his feet on fire. For a little while he draws a fiery line behind him, and when he comes back to it the ring closes
 * and everything inside goes up.
 */
import { DT, seedOf, rnd, between, int, pick, emit } from './kit.js'
import { outfit, offerNow } from './outfit.js'

export const FAR = 92, HP = 100, BOSS_AT = 118, DASH = 2.6, MAXFOE = 130
const g = (th, d, e, max, x = {}) => ({ th, d, e, max, ...x })
export const BOONS = {
  blade: g('Knight Slash', 'ฟันกวาดรอบตัว กว้างและแรงขึ้น', 'sk_slash', 5), fire: g('Mage: Fireball', 'ไพร์ยิงลูกไฟใส่ตัวใกล้สุด ระเบิดเป็นวง', 'sk_fireball', 5), arrow: g('Ranger: Arrow', 'พรานยิงศรทะลุทั้งแนว เพิ่มทีละดอก', 'sk_arrow', 5), holy: g('Healer: Holy Ring', 'ลูน่าปล่อยวงแสงรอบตัว และฟื้นพลังให้ทีละนิด', 'sk_heal', 5),
  orbit: g('Spirit Shields', 'โล่วิญญาณหมุนรอบตัว ชนอะไรก็เจ็บ', 'sk_shield', 5), bolt: g('Thunder', 'สายฟ้าฟาดตัวที่อยู่ไกล แล้วกระโดดต่อ', '⚡', 5),
  might: g('Might', 'ทุกอย่างแรงขึ้น 15%', '💪', 4), haste: g('Haste', 'ทุกอย่างออกไวขึ้น 12%', '⏳', 4), boots: g('Boots', 'เดินไวขึ้น 9%', '👟', 3), magnet: g('Magnet', 'ดูดเพชรจากไกลขึ้น', '🧲', 3), heart: g('Big Heart', 'HP +25 และเติมให้ทันที', '❤', 4), dash: g('Quick Dash', 'พุ่งได้บ่อยขึ้น และชนแรงขึ้น', '💨', 3),
  whirl: g('Whirlwind', 'ฟันแล้วเกิดพายุดาบวิ่งออกไปรอบตัว', 'ev_blade', 1, { mix: ['blade', 'haste'] }), inferno: g('Inferno', 'ลูกไฟทิ้งไฟลุกไว้บนพื้น', '🔥', 1, { mix: ['fire', 'might'] }), storm: g('Storm Call', 'พุ่งครั้งหนึ่ง สายฟ้าลงทั้งจอ', '⛈️', 1, { mix: ['bolt', 'dash'] }), rain: g('Arrow Rain', 'ศรบินกลับมาหาตัวอีกรอบ', '🏹', 1, { mix: ['arrow', 'magnet'] }),
}
export const ARMS = ['blade', 'fire', 'arrow', 'holy', 'orbit', 'bolt']
/** hp, pace, blow, size, gems, from which second they come; the picture is chosen by the land */
export const KINDS = [
  { id: 'crowd', hp: 7, v: 13, dmg: 6, r: 4.2, gem: 1, at: 0 }, { id: 'quick', hp: 5, v: 22, dmg: 5, r: 3.8, gem: 1, at: 16 }, { id: 'big', hp: 26, v: 9.5, dmg: 11, r: 6, gem: 3, at: 34 }, { id: 'spit', hp: 12, v: 11, dmg: 6, r: 4.4, gem: 2, at: 52, shoot: true }, { id: 'rush', hp: 14, v: 12, dmg: 9, r: 4.8, gem: 2, at: 72, charge: true },
]
/** the fiery line: how long his feet burn after a dash, how long the line lies, how near he must come to close it, how long it must be */
export const TRAIL = { hot: 2.3, life: 4.2, near: 6, min: 46, step: 2.4, round: 0.035 }
const has = (s, k) => s.boons[k] || 0
export const need = (lv) => Math.round(3 + lv * 1.5 + (lv > 12 ? (lv - 12) * 1.2 : 0))
const gain = (s, k) => { s.boons[k] = has(s, k) + 1; if (k === 'heart') { s.max += 25; s.hp = Math.min(s.max, s.hp + 45) } }
/** opt.mons = how many pictures the land has for each kind · opt.hard 0…1 */
/** what turns up: the first after so many seconds, then every GAP · how long it waits for him, the reach of a burst, how long the straw man lives */
export const FIRST = 15, GAP = 19, WAIT = 24, BURST = 27, LURE = 6, TIDE = 1.7
export function init(seed, opt = {}) {
  const s = { rs: seedOf(seed), t: 0, ev: [], over: false, won: false, phase: 'play', x: 0, y: 0, vx: 0, vy: 0, fx: 1, fy: 0, in: { x: 0, y: 0, dash: false }, hp: HP, max: HP, inv: 0, dash: 0, dashT: 0, lv: 1, xp: 0, kills: 0, foes: [], shots: [], bad: [], gems: [], fires: [], zones: [], cd: {}, boons: {}, offer: null, id: 1, next: 0.4, wave: 0, hard: opt.hard || 0, boss: null, score: 1, streak: 0, st: 0 }
  s.trail = []; s.hot = 0; s.loops = 0; s.things = []; s.tides = []; s.nextUp = FIRST; s.bagUp = []; s.ups = 0; outfit(s, opt, BOONS, gain); gain(s, 'blade'); return s
}
export const pow = (s) => (1 + has(s, 'might') * 0.15) * s.P, pace = (s) => 1 + has(s, 'haste') * 0.12
export const speedOf = (s) => 27 * (1 + has(s, 'boots') * 0.09), reach = (s) => 17 + has(s, 'magnet') * 7, dashCd = (s) => DASH * (1 - has(s, 'dash') * 0.17)
export const bladeR = (s) => 13.5 + has(s, 'blade') * 1.7
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); s.offer = null; s.phase = 'play'; s.inv = Math.max(s.inv, 0.9); emit(s, 'boon', { b: k, first: ARMS.includes(k) && has(s, k) === 1 }) }
/** the ones close to him are pushed back a little when a level comes, so a choice never costs him life */
function level(s) { s.xp -= need(s.lv); s.lv++; s.score = s.lv; emit(s, 'level', { n: s.lv }); offerNow(s, BOONS) }
function spawn(s, k, a, extra = {}) { if (s.foes.length >= MAXFOE) return; const K = KINDS[k], m = s.t / 60, r = FAR + between(s, 0, 10), hp = K.hp * (1 + m * 0.8 + m * m * 1.0) * (1 + s.hard * 0.5) * (extra.elite ? 9 : 1); s.foes.push({ id: s.id++, k, p: int(s, 97), x: s.x + Math.cos(a) * r, y: s.y + Math.sin(a) * r, vx: 0, vy: 0, hp, max: hp, r: K.r * (extra.elite ? 1.75 : 1), hit: 0, slow: 0, cd: between(s, 0.6, 2), ...extra }) }
function hurt(s, f, d, kx, ky, how) {
  if (f.hp <= 0) return; f.hp -= d; f.hit = 0.12; const m = f.elite || f.boss ? 0.15 : 1; f.vx += kx * m; f.vy += ky * m; emit(s, 'hit', { x: f.x, y: f.y, d, how, big: f.elite || f.boss, id: f.id }); if (f.hp > 0) return
  s.kills++; s.st = 1.3; s.streak++; emit(s, 'die', { x: f.x, y: f.y, kd: f.k, p: f.p, id: f.id, elite: f.elite, boss: f.boss, how, dx: kx, dy: ky }); if (f.boss) { s.won = true; s.over = true; s.bad = []; s.zones = []; emit(s, 'won'); return } const n = f.elite ? 14 : KINDS[f.k].gem; if (f.elite) { for (let i = 0; i < n; i++) s.gems.push({ x: f.x + between(s, -8, 8), y: f.y + between(s, -8, 8), n: 2, t: 0 }); s.hp = Math.min(s.max, s.hp + 18); emit(s, 'food', { x: f.x, y: f.y }) } else s.gems.push({ x: f.x, y: f.y, n, t: 0 }); if (s.streak % 25 === 0) emit(s, 'streak', { n: s.streak })
}
const near = (s, x, y, far = 1e9, not = null) => { let b = null, d = far * far; for (const f of s.foes) { if (f.hp <= 0 || f === not || not?.has?.(f.id)) continue; const q = (f.x - x) ** 2 + (f.y - y) ** 2; if (q < d) { d = q; b = f } } return b }
const wave = (s, x, y, r, d, push, how) => { for (const f of s.foes) { const dx = f.x - x, dy = f.y - y, q = Math.hypot(dx, dy); if (q < r + f.r) hurt(s, f, d, (dx / (q || 1)) * push, (dy / (q || 1)) * push, how) } }
const ready = (s, k, cd) => { if (!has(s, k)) return false; s.cd[k] = (s.cd[k] ?? 0.3) - DT * pace(s); if (s.cd[k] > 0) return false; s.cd[k] = cd; return true }
function strike(s) {
  const P = pow(s)
  if (ready(s, 'blade', 0.92 - has(s, 'blade') * 0.05)) { const n = has(s, 'blade'), R = bladeR(s), f = near(s, s.x, s.y, R + 16), a = f ? Math.atan2(f.y - s.y, f.x - s.x) : Math.atan2(s.fy, s.fx), wide = 1.15 + n * 0.16, d = (7 + n * 2.6) * P; emit(s, 'blade', { a, r: R, wide }); for (const q of s.foes) { const dx = q.x - s.x, dy = q.y - s.y, l = Math.hypot(dx, dy); if (l > R + q.r) continue; let e = Math.abs(Math.atan2(dy, dx) - a); e = Math.min(e, Math.PI * 2 - e); if (e < wide || l < 6) hurt(s, q, d, (dx / (l || 1)) * 30, (dy / (l || 1)) * 30, 'blade') } if (has(s, 'whirl')) for (let i = 0; i < 6; i++) s.shots.push({ k: 'wind', x: s.x, y: s.y, vx: Math.cos(a + i * 1.047) * 46, vy: Math.sin(a + i * 1.047) * 46, r: 5, d: d * 0.55, t: 0.75, hits: 9, seen: [] }) }
  if (ready(s, 'fire', 1.7 - has(s, 'fire') * 0.12)) { const n = has(s, 'fire'), c = 1 + (n > 2 ? 1 : 0) + (n > 4 ? 1 : 0), seen = new Set(); for (let i = 0; i < c; i++) { const f = near(s, s.x, s.y, 72, seen); if (!f) break; seen.add(f.id); const a = Math.atan2(f.y - s.y, f.x - s.x); s.shots.push({ k: 'fire', x: s.x, y: s.y, vx: Math.cos(a) * 52, vy: Math.sin(a) * 52, r: 3.2, d: (8 + n * 3) * P, boom: 9 + n * 1.5, t: 1.8, hits: 1, seen: [] }); emit(s, 'cast', { w: 'fire', a }) } }
  if (ready(s, 'arrow', 1.25 - has(s, 'arrow') * 0.06)) { const n = has(s, 'arrow'), f = near(s, s.x, s.y, 86); if (f) { const a = Math.atan2(f.y - s.y, f.x - s.x); for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * 0.17; s.shots.push({ k: 'arrow', x: s.x, y: s.y, vx: Math.cos(b) * 88, vy: Math.sin(b) * 88, r: 3, d: (5.5 + n * 1.2) * P, t: 1.05, hits: 2 + n, seen: [] }) } emit(s, 'cast', { w: 'arrow', a }) } }
  if (ready(s, 'holy', 2.1 - has(s, 'holy') * 0.1)) { const n = has(s, 'holy'), r = 15 + n * 2.6; wave(s, s.x, s.y, r, (4 + n * 2.4) * P, 22, 'holy'); s.hp = Math.min(s.max, s.hp + 0.8 + n * 0.5); emit(s, 'holy', { r }) }
  if (ready(s, 'bolt', 1.9 - has(s, 'bolt') * 0.14)) { const n = has(s, 'bolt'), l = s.foes.filter((f) => f.hp > 0 && Math.hypot(f.x - s.x, f.y - s.y) < 74); if (l.length) thunder(s, pick(s, l), 1 + n, (9 + n * 3) * P) }
  if (has(s, 'orbit')) { const n = 1 + has(s, 'orbit'), R = 15 + has(s, 'orbit'); s.orb = (s.orb || 0) + DT * 2.7 * pace(s); for (const f of s.foes) { if (s.t < (f.ob || 0)) continue; for (let i = 0; i < n; i++) { const a = s.orb + (i * Math.PI * 2) / n, x = s.x + Math.cos(a) * R, y = s.y + Math.sin(a) * R; if (Math.hypot(f.x - x, f.y - y) < f.r + 3.6) { f.ob = s.t + 0.5; hurt(s, f, (3.5 + has(s, 'orbit') * 1.6) * P, Math.cos(a) * 26, Math.sin(a) * 26, 'orbit'); break } } } }
}
function thunder(s, f, jumps, d) { const seen = new Set(); let from = null; while (f && jumps-- > 0) { seen.add(f.id); emit(s, 'bolt', { x: f.x, y: f.y, x0: from?.x, y0: from?.y }); const o = { x: f.x, y: f.y }; hurt(s, f, d, 0, 0, 'bolt'); if (s.over) return; from = o; f = near(s, o.x, o.y, 26, seen) } }
function harm(s, d, x, y) { if (s.inv > 0 || s.over) return; s.hp -= d * (1 + s.hard * 0.3 + Math.min(0.5, s.t / 260)); s.inv = 0.55; s.streak = 0; emit(s, 'harm', { x, y, d }); if (s.hp <= 0) { s.hp = 0; s.over = true; emit(s, 'over') } }
/** the swarms: a steady stream, every so often a ring round him or a wall from one side, every 40 seconds a leader */
function waves(s) {
  if (s.boss) return; s.next -= DT; const m = s.t / 60; if (s.next <= 0) { s.next = Math.max(0.19, 0.44 - m * 0.12) * (1 - s.hard * 0.18); const l = KINDS.map((k, i) => i).filter((i) => s.t >= KINDS[i].at), k = rnd(s) < 0.5 ? 0 : pick(s, l), a = Math.atan2(s.vy, s.vx), lead = Math.hypot(s.vx, s.vy) > 4 && rnd(s) < 0.5; spawn(s, k, lead ? a + between(s, -1, 1) : between(s, 0, 6.283)) }
  const w = Math.floor(s.t / 13); if (w > s.wave) { s.wave = w; if (w % 3 === 0) { spawn(s, 2, between(s, 0, 6.283), { elite: true }); emit(s, 'elite') } else if (w % 3 === 1) { const n = 12 + w * 2, k = w > 3 ? 1 : 0; for (let i = 0; i < n; i++) spawn(s, k, (i * 6.283) / n); emit(s, 'ring') } else { const a = between(s, 0, 6.283); for (let i = 0; i < 9 + w * 2; i++) spawn(s, i % 4 === 3 && s.t > 34 ? 2 : 0, a + between(s, -0.45, 0.45)); emit(s, 'wall') } }
  if (s.t >= BOSS_AT) { const hp = 1.2 * (700 + s.lv * 92) * (1 + s.hard * 0.6), a = between(s, 0, 6.283); for (const f of s.foes) if (Math.hypot(f.x - s.x, f.y - s.y) > 60) f.hp = 0; s.foes = s.foes.filter((f) => f.hp > 0); s.boss = { id: s.id++, k: 2, p: 0, boss: true, x: s.x + Math.cos(a) * 62, y: s.y + Math.sin(a) * 62, vx: 0, vy: 0, hp, max: hp, r: 11, hit: 0, slow: 0, cd: 2.4, n: 0 }; s.foes.push(s.boss); emit(s, 'boss', { x: s.boss.x, y: s.boss.y }) }
}
/** barrels, the straw man, the great wave */
export const lureOf = (s) => s.things.find((q) => q.k === 'doll' && q.on > 0) || null
function turnUp(s) {
  if (s.t >= s.nextUp) {
    s.nextUp += GAP; if (!s.bagUp.length) { const l = ['keg', 'doll', 'tide']; while (l.length) s.bagUp.push(l.splice(int(s, l.length), 1)[0]) } const k = s.boss ? 'keg' : s.bagUp.pop(), a = between(s, 0, 6.283), at = (d, b) => ({ x: s.x + Math.cos(b) * d, y: s.y + Math.sin(b) * d }); s.ups++
    if (k === 'tide') s.tides.push({ a, x: s.x, y: s.y, t: -TIDE, seen: [] }); else for (let i = 0; i < (k === 'keg' ? 3 : 1); i++) s.things.push({ id: s.id = (s.id || 0) + 1, k, ...at(30 + i * 7, a + i * 0.62), t: WAIT, fuse: 0, on: 0 }); emit(s, k === 'tide' ? 'tidecome' : 'thing', { x: s.x + Math.cos(a) * 30, y: s.y + Math.sin(a) * 30, t: k, a })
  }
  const bang = (q, r, d) => { q.gone = true; const n = s.kills; emit(s, 'bang', { x: q.x, y: q.y, r, t: q.k }); wave(s, q.x, q.y, r, d * pow(s), 46, 'keg'); if (s.kills - n > 3) emit(s, 'cleared', { x: q.x, y: q.y, n: s.kills - n }); for (const o of s.things) if (o.k === 'keg' && !o.gone && !o.fuse && Math.hypot(o.x - q.x, o.y - q.y) < r + 4) { o.fuse = 0.18 } }
  for (const q of s.things) {
    if (s.over) return; q.t -= DT; const d = Math.hypot(q.x - s.x, q.y - s.y); if (q.fuse > 0) { q.fuse -= DT; if (q.fuse <= 0) bang(q, BURST, 34 + s.t * 0.9); continue } if (q.on > 0) { q.on -= DT; if (q.on <= 0) bang(q, BURST * 0.8, 24 + s.t * 0.7); continue }
    if (d < 6.5) { if (q.k === 'keg') { q.fuse = 1; emit(s, 'lit', { x: q.x, y: q.y }) } else { q.on = LURE; emit(s, 'lure', { x: q.x, y: q.y }) } s.used = (s.used || 0) + 1 } else if (q.t <= 0) q.gone = true
  }
  s.things = s.things.filter((q) => !q.gone)
  for (const w of s.tides) { const b = w.t; w.t += DT; if (b < 0 && w.t >= 0) emit(s, 'tide', { a: w.a }); if (w.t < 0) continue; const p = -105 + w.t * 100, cx = Math.cos(w.a), cy = Math.sin(w.a); w.p = p; for (const f of s.foes) { if (f.hp <= 0 || w.seen.includes(f.id)) continue; const u = (f.x - w.x) * cx + (f.y - w.y) * cy; if (u < p && u > p - 14) { w.seen.push(f.id); hurt(s, f, (f.boss ? 60 : 20 + s.t * 0.75) * pow(s), cx * 90, cy * 90, 'tide'); if (s.over) return } } if (p > 110) w.gone = true } s.tides = s.tides.filter((w) => !w.gone)
}
/** is (x, y) inside the ring of points */
const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i].y > y !== p[j].y > y && x < ((p[j].x - p[i].x) * (y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) c = !c; return c }
/** how round the line is from point i on: area by length squared (a circle .08, there and back again 0) */
const round = (T, i) => { let a = 0; for (let k = i, j = T.length - 1; k < T.length; j = k++) a += T[j].x * T[k].y - T[k].x * T[j].y; return Math.abs(a) / 2 / (T[T.length - 1].w - T[i].w) ** 2 }
function trail(s) {
  const T = s.trail; if (s.hot > 0) { s.hot -= DT; const l = T[T.length - 1]; if (!l || Math.hypot(l.x - s.x, l.y - s.y) >= TRAIL.step) T.push({ x: s.x, y: s.y, t: TRAIL.life, w: (l?.w || 0) + (l ? Math.hypot(l.x - s.x, l.y - s.y) : 0) }) } if (!T.length) return
  for (const p of T) p.t -= DT; while (T.length && T[0].t <= 0) T.shift(); if (!T.length) return
  const z = T[T.length - 1]; if (s.hot > 0) for (let i = 0; i < T.length; i++) { const p = T[i]; if (z.w - p.w < TRAIL.min) break; if (Math.hypot(p.x - s.x, p.y - s.y) < TRAIL.near && round(T, i) > TRAIL.round) { close(s, T.slice(i)); return } }
  s.burnT = (s.burnT || 0) - DT; if (s.burnT > 0) return; s.burnT = 0.35; for (const f of s.foes) if (f.hp > 0 && T.some((p) => Math.hypot(p.x - f.x, p.y - f.y) < f.r + 2.6)) { hurt(s, f, (3.5 + s.t * 0.05) * pow(s), 0, 0, 'burn'); if (s.over) return }
}
/** the ring is closed: all that stand inside go up together */
function close(s, p) {
  s.trail = []; s.hot = 0; s.loops++; const x = p.reduce((a, q) => a + q.x, 0) / p.length, y = p.reduce((a, q) => a + q.y, 0) / p.length, k = s.kills, l = s.foes.filter((f) => f.hp > 0 && inside(p, f.x, f.y)); emit(s, 'loop', { x, y, p: p.map((q) => [q.x, q.y]), n: l.length, r: Math.max(...p.map((q) => Math.hypot(q.x - x, q.y - y))) })
  for (const f of l) { const d = Math.hypot(f.x - x, f.y - y) || 1; hurt(s, f, (f.boss ? 90 : 34 + s.t * 1.1) * pow(s), ((f.x - x) / d) * 40, ((f.y - y) / d) * 40, 'loop'); if (s.over) return } if (s.kills - k > 3) emit(s, 'cleared', { x, y, n: s.kills - k }); s.inv = Math.max(s.inv, 0.5)
}
/** a red place on the ground: it fills, then it strikes. c = circle, l = a line from (x, y) along a */
const zone = (s, z) => { s.zones.push({ t: 0, d: 1.15, ...z }); emit(s, 'zone', { z: z.k, x: z.x, y: z.y }) }
function mind(s, f) {
  f.cd -= DT; if (f.dashT > 0 || f.cd > 0) return; const half = f.hp < f.max * 0.5, k = f.n++ % 3; f.cd = half ? 1.9 : 2.7
  if (k === 0) { const n = half ? 4 : 2; zone(s, { k: 'c', x: s.x, y: s.y, r: 15 }); for (let i = 1; i < n; i++) zone(s, { k: 'c', x: s.x + between(s, -34, 34), y: s.y + between(s, -34, 34), r: 13, d: 1.15 + i * 0.22 }) } else if (k === 1) { const a = Math.atan2(s.y - f.y, s.x - f.x); f.a = a; zone(s, { k: 'l', x: f.x, y: f.y, a, w: 9, l: 95, d: 1.05, who: 1 }); f.cd += 0.9; f.wait = 1.05 } else { const n = half ? 16 : 11, o = between(s, 0, 1); for (let i = 0; i < n; i++) s.bad.push({ x: f.x, y: f.y, vx: Math.cos(o + (i * 6.283) / n) * 25, vy: Math.sin(o + (i * 6.283) / n) * 25, t: 4.2, r: 2.6, d: 9 }); emit(s, 'spit', { x: f.x, y: f.y, big: true }); if (half) for (let i = 0; i < 5; i++) spawn(s, 0, between(s, 0, 6.283)) }
}
export function step(s) {
  if (s.over || s.phase !== 'play') return; s.t += DT; s.inv = Math.max(0, s.inv - DT); s.dash = Math.max(0, s.dash - DT); s.st = Math.max(0, s.st - DT); if (!s.st) s.streak = 0
  // he: a thumb gives a direction, the feet follow quickly
  const I = s.in, l = Math.hypot(I.x, I.y), v = speedOf(s); let tx = 0, ty = 0; if (l > 0.12) { const q = Math.min(1, l) / l; tx = I.x * q * v; ty = I.y * q * v; s.fx = I.x / l; s.fy = I.y / l } if (s.dashT > 0) { s.dashT -= DT; tx = s.dx * 120; ty = s.dy * 120; s.vx = tx; s.vy = ty; for (const f of s.foes) if (f.dh !== s.dn && Math.hypot(f.x - s.x, f.y - s.y) < f.r + 6) { f.dh = s.dn; hurt(s, f, (12 + has(s, 'dash') * 8) * pow(s), s.dy * 46 * (f.id % 2 ? 1 : -1), -s.dx * 46 * (f.id % 2 ? 1 : -1), 'dash'); if (s.over) return } } else { s.vx += (tx - s.vx) * 0.3; s.vy += (ty - s.vy) * 0.3 }
  if (I.dash) { I.dash = false; if (s.dash <= 0) { s.dash = dashCd(s); s.dashT = 0.2; s.dn = (s.dn || 0) + 1; if (s.hot <= 0) s.trail = []; s.hot = TRAIL.hot; s.dx = s.fx; s.dy = s.fy; s.inv = Math.max(s.inv, 0.36); emit(s, 'dash', { x: s.x, y: s.y, a: Math.atan2(s.dy, s.dx) }); if (has(s, 'storm')) for (const f of s.foes.filter((q) => Math.hypot(q.x - s.x, q.y - s.y) < 80).slice(0, 14)) { emit(s, 'bolt', { x: f.x, y: f.y }); hurt(s, f, 16 * pow(s), 0, 0, 'bolt'); if (s.over) return } } }
  s.x += s.vx * DT; s.y += s.vy * DT; trail(s); if (s.over) return; waves(s)
  // they: towards him, never all on one spot
  const F = s.foes, grid = new Map(), key = (x, y) => `${Math.floor(x / 10)},${Math.floor(y / 10)}`; for (const f of F) { const k = key(f.x, f.y), c = grid.get(k); if (c) c.push(f); else grid.set(k, [f]) }
  const lure = lureOf(s); for (const f of F) {
    const T = lure && !f.boss && Math.hypot(lure.x - f.x, lure.y - f.y) < 72 ? lure : s, K = KINDS[f.k], dx = T.x - f.x, dy = T.y - f.y, d = Math.hypot(dx, dy) || 1, hd = T === s ? d : Math.hypot(s.x - f.x, s.y - f.y); f.hit = Math.max(0, f.hit - DT); let vv = K.v * (f.elite ? 0.95 : 1) * (1 + Math.min(0.35, s.t / 400)), ax = dx / d, ay = dy / d
    if (f.boss) { mind(s, f); vv = f.wait > 0 ? 0 : 10; if (f.wait > 0) { f.wait -= DT; if (f.wait <= 0) f.dashT = 0.5 } if (f.dashT > 0) { f.dashT -= DT; ax = Math.cos(f.a); ay = Math.sin(f.a); vv = 170 } } else if (K.shoot) { if (d < 46) vv *= -0.3; f.cd -= DT; if (d < 62 && f.cd <= 0) { f.cd = 3; s.bad.push({ x: f.x, y: f.y, vx: ax * 28, vy: ay * 28, t: 3.4, r: 2.3, d: K.dmg }); emit(s, 'spit', { x: f.x, y: f.y }) } } else if (K.charge) { f.cd -= DT; if (f.dashT > 0) { f.dashT -= DT; ax = Math.cos(f.a); ay = Math.sin(f.a); vv = 58 } else if (f.wait > 0) { f.wait -= DT; vv = 0; if (f.wait <= 0) { f.dashT = 0.55; f.cd = 3 } } else if (d < 44 && f.cd <= 0) { f.wait = 0.6; f.a = Math.atan2(dy, dx) } }
    if (!f.boss) { const cx = Math.floor(f.x / 10), cy = Math.floor(f.y / 10); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of grid.get(`${cx + i},${cy + j}`) || []) { if (q === f) continue; const ex = f.x - q.x, ey = f.y - q.y, e = Math.hypot(ex, ey), m = (f.r + q.r) * 0.82; if (e < m) { const u = ((m - e) / m) * 0.45; f.x += (ex / (e || 1)) * u; f.y += (ey / (e || 1)) * u } } }
    f.vx *= 0.88; f.vy *= 0.88; f.x += (ax * vv + f.vx) * DT; f.y += (ay * vv + f.vy) * DT; f.left = dx < 0
    if (hd < f.r + 2.8) harm(s, f.boss ? 16 : K.dmg * (f.elite ? 1.5 : 1), f.x, f.y); else if (hd > 135 && !f.boss) { const a = between(s, 0, 6.283); f.x = s.x + Math.cos(a) * FAR; f.y = s.y + Math.sin(a) * FAR } if (s.over) return
  }
  strike(s); if (s.over) return; turnUp(s); if (s.over) return
  for (const b of s.shots) { b.t -= DT; if (b.k === 'arrow' && has(s, 'rain') && !b.back && b.t < 0.5) { b.back = true; b.seen = []; b.t = 1.1; b.hits = 6 } if (b.back) { const a = Math.atan2(s.y - b.y, s.x - b.x); b.vx = Math.cos(a) * 92; b.vy = Math.sin(a) * 92; if (Math.hypot(s.x - b.x, s.y - b.y) < 4) b.t = 0 } b.x += b.vx * DT; b.y += b.vy * DT; for (const f of F) { if (f.hp <= 0 || b.hits <= 0 || b.seen.includes(f.id) || Math.hypot(f.x - b.x, f.y - b.y) > f.r + b.r) continue; b.seen.push(f.id); b.hits--; if (b.boom) { emit(s, 'boom', { x: b.x, y: b.y, r: b.boom }); wave(s, b.x, b.y, b.boom, b.d, 26, 'fire'); if (has(s, 'inferno')) s.fires.push({ x: b.x, y: b.y, r: b.boom * 0.9, t: 2.6, k: 0 }); b.t = 0 } else { const q = Math.hypot(b.vx, b.vy); hurt(s, f, b.d, (b.vx / q) * 16, (b.vy / q) * 16, b.k) } if (s.over) return } } s.shots = s.shots.filter((b) => b.t > 0 && b.hits > 0)
  for (const z of s.fires) { z.t -= DT; z.k -= DT; if (z.k <= 0) { z.k = 0.4; wave(s, z.x, z.y, z.r, 4 * pow(s), 0, 'burn') } if (s.over) return } s.fires = s.fires.filter((z) => z.t > 0)
  for (const b of s.bad) { b.t -= DT; b.x += b.vx * DT; b.y += b.vy * DT; if (Math.hypot(b.x - s.x, b.y - s.y) < b.r + 2.4) { if (s.dashT > 0) { b.t = 0; emit(s, 'broke', { x: b.x, y: b.y }) } else if (!s.inv) { harm(s, b.d, b.x, b.y); b.t = 0 } } } s.bad = s.bad.filter((b) => b.t > 0); if (s.over) return
  for (const z of s.zones) { z.t += DT; if (z.t < z.d) continue; z.done = true; const dx = s.x - z.x, dy = s.y - z.y, u = z.k === 'l' ? dx * Math.cos(z.a) + dy * Math.sin(z.a) : 0, w = z.k === 'l' ? Math.abs(-dx * Math.sin(z.a) + dy * Math.cos(z.a)) : 0, hit = z.k === 'c' ? Math.hypot(dx, dy) < z.r + 1 : u > -4 && u < z.l && w < z.w; emit(s, 'slam', { z: z.k, x: z.x, y: z.y, r: z.r, a: z.a, hit, near: !hit && (z.k === 'c' ? Math.hypot(dx, dy) < z.r + 7 : w < z.w + 6 && u > 0 && u < z.l) }); if (hit) harm(s, 24, z.x, z.y) } s.zones = s.zones.filter((z) => !z.done); if (s.over) return
  s.foes = s.foes.filter((f) => f.hp > 0)
  const R = reach(s); for (const q of s.gems) { q.t += DT; const dx = s.x - q.x, dy = s.y - q.y, d = Math.hypot(dx, dy); if (d < R || q.on) { q.on = true; const w = 46 + q.t * 14 + (R - d) * 2; q.x += (dx / (d || 1)) * w * DT; q.y += (dy / (d || 1)) * w * DT } if (d < 4) { q.got = true; s.xp += q.n; emit(s, 'gem', { n: q.n }) } } if (s.gems.length > 150) { const o = s.gems.splice(0, s.gems.length - 150).reduce((a, q) => a + q.n, 0); s.gems[0].n += o } s.gems = s.gems.filter((q) => !q.got); if (s.xp >= need(s.lv)) level(s)
}
/** tests: away from the crowd, round it, towards gems, out of the red places */
export function bot(s, skill = 0.8) {
  if (s.phase !== 'play') return; s.bt = (s.bt || 0) + 1; if (s.bt % Math.round(4 + (1 - skill) * 22)) return; let bx = 0, by = 0, best = -1e9
  for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, dx = Math.cos(a), dy = Math.sin(a); let v = rnd(s) * (1 - skill) * 40; for (const q of [7, 16]) { const x = s.x + dx * q, y = s.y + dy * q; for (const f of s.foes) { const d = Math.hypot(f.x - x, f.y - y); if (d < 24) v -= ((24 - d) * (f.boss ? 3 : 1)) / 2 } for (const b of s.bad) if (Math.hypot(b.x + b.vx * 0.4 - x, b.y + b.vy * 0.4 - y) < 8) v -= 30 * skill; for (const z of s.zones) { const ex = x - z.x, ey = y - z.y; if (z.k === 'c' ? Math.hypot(ex, ey) < z.r + 4 : Math.abs(-ex * Math.sin(z.a) + ey * Math.cos(z.a)) < z.w + 4) v -= 90 * skill } } for (const q of s.gems) { const d = Math.hypot(q.x - s.x, q.y - s.y); if (d < 50) v += (((q.x - s.x) * dx + (q.y - s.y) * dy) / (d || 1)) * (1.6 * q.n * (1 - d / 60)) } for (const q of s.things) if (!q.fuse && !q.on) v += (((q.x - s.x) * dx + (q.y - s.y) * dy) / (Math.hypot(q.x - s.x, q.y - s.y) || 1)) * 9 * skill; if (v > best) { best = v; bx = dx; by = dy } }
  s.in.x = bx; s.in.y = by; const close = s.foes.filter((f) => Math.hypot(f.x - s.x, f.y - s.y) < 13).length; if (close > 4 && rnd(s) < skill * 0.6) s.in.dash = true
}
