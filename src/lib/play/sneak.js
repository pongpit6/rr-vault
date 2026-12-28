/**
 * ลอบเร้น, Moonlight Heist (owner 27 Dec 2026: "ลุยให้ครบ"). The monsters have carried goods of the town into their dens; he fetches them back at night.
 * One thumb: push a little = tiptoe, push far = run (fast, but it is heard), let go = crouch behind a crate. A guard sees only what stands in its cone of light.
 * Walk up behind one and it is knocked out. A tossed coin draws them away. Every fourth floor is a den: the boss sleeps on the sack, and once it is lifted he runs.
 * Big round (28 Dec 2026): what he picks up weighs. A full bag makes him slower and louder, and half of it is lost when he is caught; a hollow in the ground takes it
 * and keeps it safe. A golden figure stands on every floor for whoever dares to drag it.
 * Units: a tile is 10. A floor is nx × ny blocks (a phone gets 3 × 5, a wide screen 5 × 4), each inside a lattice of 4 × 4 tiles, so the ways between are always open.
 */
import { DT, seedOf, rnd, between, int, emit, clamp } from './kit.js'
import { outfit, offerNow } from './outfit.js'

export const TILE = 10, CONE = 0.56, SIGHT = 44, HEARTS = 3, WALK = 21, RUN = 37, DECOYS = 2, STILL = 0.28
export const LANDS = ['meadow', 'forest', 'mine', 'swamp', 'desert', 'snow', 'volcano', 'shadow'], FLOORS = 4
/** every den has a law of its own: [in words, its numbers] */
export const LAWS = {
  meadow: ['คืนเดือนหงาย ยามน้อย ไว้ฝึกย่อง', { grass: 2 }], forest: ['พุ่มไม้เยอะ ซ่อนได้ดี แต่กิ่งไม้แห้งเหยียบแล้วดัง', { grass: 5, twig: 6 }], mine: ['มืด ยามมองได้ใกล้ลง แต่เดินไวขึ้น', { sight: -0.14, pace: 0.16 }], swamp: ['โคลนทำให้เดินช้า แต่เดินในโคลนไม่มีเสียง', { mud: 8, grass: 2 }],
  desert: ['ลานโล่ง ยามมองได้ไกลขึ้น', { sight: 0.16 }], snow: ['หิมะเก็บรอยเท้าไว้ ยามเดินตามรอยมาได้', { track: 1 }], volcano: ['ไอน้ำพุ่งเป็นจังหวะ ใช้บังสายตายามได้', { vent: 6, pace: 0.08 }], shadow: ['ดวงตาเวทหมุนส่องไฟ หมอบนิ่งแล้วแสงจับไม่ได้', { beam: 1 }],
}
/** a run into the den of a land */
export const sizeFor = (w, h) => (w > h * 1.6 ? [6, 4] : w > h * 1.15 ? [5, 4] : w > h * 0.72 ? [4, 4] : h > w * 1.9 ? [3, 5] : [3, 4])
export const sneakOpt = (map, kit = null, size = [3, 4]) => { const i = Math.max(0, LANDS.indexOf(map)); return { map: LANDS[i], floors: FLOORS, hard: Math.round(i * 0.58 * 100) / 100, law: LAWS[LANDS[i]][1], kit, size } }
const g = (th, d, e, max, x = {}) => ({ th, d, e, max, ...x })
export const BOONS = {
  shoes: g('Soft Shoes', 'วิ่งแล้วเสียงดังน้อยลง', 'gr_boots2', 3), cloak: g('Night Cloak', 'ยามสังเกตเห็นช้าลง', 'sk_shield', 3), swift: g('Swift Step', 'ย่องไวขึ้น', 'gv/i_wind', 3), heart: g('Big Heart', 'หัวใจ +1 และเติมให้ 1', '❤', 2), coin: g('Coin Pouch', 'เหรียญล่อ +2 ทุกชั้น', '🪙', 2),
  bonk: g('Sweet Dreams', 'ยามที่ถูกน็อกหลับนานขึ้นมาก', 'hb_sleep', 2), smoke: g('Smoke Pouch', 'ถูกจับครั้งแรกของทุกชั้น หายตัวหนีได้ ไม่เสียหัวใจ', '🌫️', 1), eyes: g('Owl Eyes', 'เห็นเส้นทางเดินของยาม', '🔍', 1), greed: g('Quick Fingers', 'อัญมณีลอยมาหาจากไกลขึ้น และมีค่าขึ้น', '💎', 2), box: g('Better Box', 'หมอบแล้วยามต้องเข้ามาใกล้มากถึงจะเห็น', '📦', 2),
  ghost: g('Ghost Walk', 'วิ่งไม่มีเสียงเลย', '👻', 1, { mix: ['shoes', 'swift'] }), charm: g('Golden Charm', 'เหรียญล่อทำให้ยามที่มาดูเคลิ้มหลับ', 'Music', 1, { mix: ['coin', 'bonk'] }), shade: g('Living Shadow', 'หมอบอยู่แล้วไม่มีใครมองเห็น', '🌙', 1, { mix: ['cloak', 'box'] }),
}
const has = (s, k) => s.boons[k] || 0
/** weight of the bag: value in it for the 1st, 2nd, 3rd step · a figure counts two steps · each step costs pace and makes noise */
export const BAG = { at: [3, 7, 12], figure: 6, slow: 0.055, loud: 0.13, max: 4 }
export const loadOf = (s) => Math.min(BAG.max, BAG.at.filter((v) => s.bag - s.gold * BAG.figure >= v).length + s.gold * 2)
export const sightOf = (s, q) => SIGHT * (q.boss ? 1.15 : 1) * (1 + (s.law.sight || 0)) * (1 + s.hard * 0.03), noiseOf = (s) => (has(s, 'ghost') ? 0 : 36 * (1 - has(s, 'shoes') * 0.24) * (1 + loadOf(s) * BAG.loud))
const maxH = (s) => HEARTS + s.kit.life + has(s, 'heart')
const gain = (s, k) => { s.boons[k] = has(s, k) + 1; if (k === 'heart') s.hp = Math.min(maxH(s), s.hp + 1); if (k === 'coin') s.coins += 2 }
/* ---------- the floor ---------- */
export const solid = (s, tx, ty) => tx < 0 || ty < 0 || tx >= s.gw || ty >= s.gh || s.map0[ty * s.gw + tx] === 1
const at = (v) => Math.floor(v / TILE), mid = (t) => t * TILE + TILE / 2, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
/** can one point see the other: walls and steam are in the way */
export function clear(s, x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3); for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n; if (solid(s, at(x), at(y))) return false; for (const v of s.vents) if (v.on && Math.hypot(x - v.x, y - v.y) < 11) return false } return true }
/** next step on the shortest way over free tiles */
export function way(s, x, y, tx, ty, bad = null) {
  const GW = s.gw, GH = s.gh
  const a = at(y) * GW + at(x), b = at(ty) * GW + at(tx); if (a === b) return { x: tx, y: ty }; const D = new Float32Array(GW * GH).fill(1e9), P = new Int16Array(GW * GH).fill(-1), q = [b]; D[b] = 0
  while (q.length) { let m = 0; if (bad) for (let i = 1; i < q.length; i++) if (D[q[i]] < D[q[m]]) m = i; const c = q.splice(m, 1)[0]; if (c === a) break; const cx = c % GW, cy = (c - cx) / GW; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (solid(s, nx, ny)) continue; const k = ny * GW + nx, w = D[c] + 1 + (bad ? bad[k] : 0); if (w < D[k]) { D[k] = w; P[k] = c; q.push(k) } } }
  const p = P[a]; return p < 0 ? null : { x: mid(p % GW), y: mid(Math.floor(p / GW)), d: D[a] }
}
const loopOf = (i, j, cw) => { const l = [[4 * i, 4 * j], [4 * i + 4, 4 * j], [4 * i + 4, 4 * j + 4], [4 * i, 4 * j + 4]].map(([a, b]) => ({ x: mid(a), y: mid(b) })); return cw ? l : l.reverse() }
/** a new floor: blocks, grass, guards with their rounds, gems, the sack; n = floor number */
function build(s) {
  const GW = s.gw, GH = s.gh, H = GH * TILE, W = GW * TILE, NX = s.nx, NY = s.ny, bi = NX >> 1, bj = 1
  s.floor++; const n = s.floor, den = n % 4 === 0, map = new Array(GW * GH).fill(0), L = s.law; s.den = den; s.map0 = map; s.blocks = []; s.grass = []; s.twigs = []; s.mud = []; s.vents = []; s.beams = []; s.gems = []; s.guards = []; s.rings = []; s.lures = []; s.prints = []
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
    if (den && i === bi && j === bj) continue; const w = 1 + int(s, 3), h = 1 + int(s, w === 3 ? 2 : 3), x = 4 * i + 1 + int(s, 4 - w), y = 4 * j + 1 + int(s, 4 - h); s.blocks.push({ x, y, w, h, p: int(s, 99) }); for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) map[(y + b) * GW + x + a] = 1
  }
  const free = () => { for (let i = 0; i < 60; i++) { const x = int(s, GW), y = 2 + int(s, GH - 5); if (!solid(s, x, y)) return { x: mid(x), y: mid(y) } } return { x: mid(4), y: mid(8) } }
  const put = (l, k) => { for (let i = 0; i < k; i++) { const p = free(); if (!l.some((q) => dist(q, p) < 9)) l.push(p) } }
  const A = (NX * NY) / 12, by = (n) => Math.round(n * A); put(s.grass, by(5 + (L.grass || 0))); put(s.twigs, by(L.twig || 0)); put(s.mud, by(L.mud || 0)); for (let i = 0; i < by(L.vent || 0); i++) s.vents.push({ ...free(), t: between(s, 0, 4), on: false }); for (let i = 0; i < by(L.beam || 0); i++) { const b = free(); s.beams.push({ ...b, a: rnd(s) * 6.28, v: (rnd(s) < 0.5 ? -1 : 1) * 0.55 }) }
  s.start = { x: mid(4 + 4 * int(s, NX - 1)), y: mid(GH - 1) }; s.door = den ? { ...s.start } : { x: mid(4 * (1 + int(s, NX - 1))), y: mid(0) }; s.x = s.start.x; s.y = s.start.y; s.a = -Math.PI / 2; s.sack = null; s.has = false; s.still = 0; s.safe = 1.6; s.spot0 = s.seen
  // where the sack lies: far up, never beside the door
  { let b = null; for (let i = 0; i < 30; i++) { const p = free(); if (p.y < H * (den ? 0.26 : 0.5) && p.y > 14 && (den || dist(p, s.door) > 45) && (!b || rnd(s) < 0.4)) b = p } s.sack = b || { x: mid(s.door.x > W / 2 ? 0 : GW - 1), y: mid(4) } } const lx = mid(bi * 4 + 2), ly = mid(6); if (den) s.sack = { x: lx, y: ly + 12 }
  const many = Math.min(NX * NY - 2, by(den ? 2 + Math.min(2, Math.floor(s.hard)) : Math.min(8, 2 + n * 0.62 + s.hard * 0.85))), used = []
  for (let i = 0; i < many; i++) {
    let c = null; for (let t = 0; t < 20; t++) { const q = [int(s, NX), int(s, den ? NY : NY - 1)]; if (den && q[0] === bi && q[1] === bj) continue; if (!used.some((u) => u[0] === q[0] && u[1] === q[1])) { c = q; break } } c = c || [int(s, NX), int(s, 2)]; used.push(c)
    const r = rnd(s), kind = n === 1 && s.hard < 1 && i === 0 ? 'nap' : r < 0.6 ? 'round' : r < 0.82 ? 'post' : 'nap', loop = loopOf(c[0], c[1], rnd(s) < 0.5), k0 = int(s, 4), p = loop[k0]
    s.guards.push({ id: i + 1, kind, loop: kind === 'round' ? loop : [p], k: kind === 'round' ? (k0 + 1) % 4 : 0, x: p.x, y: p.y, a: int(s, 4) * 1.571, a0: int(s, 4) * 1.571, st: kind === 'nap' ? 'nap' : 'walk', t: between(s, 0, 1), al: 0, v: (kind === 'round' ? 13 : 12) * (1 + s.hard * 0.045 + (L.pace || 0)), p: int(s, 97), at: null, hit: 0, look: 0 })
  }
  // none may look at the way in from the first second
  for (const q of s.guards) if (Math.hypot(q.x - s.x, q.y - s.y) < 46) { const p = q.loop.reduce((a, b) => (dist(b, s) > dist(a, s) ? b : a)); q.x = p.x; q.y = p.y; q.k = (q.loop.indexOf(p) + 1) % q.loop.length; if (dist(q, s) < 46) { q.y -= 40; q.loop = [{ x: q.x, y: q.y }]; q.k = 0; q.kind = q.kind === 'round' ? 'post' : q.kind } }
  if (den) { const b = { id: 99, boss: true, kind: 'nap', loop: [{ x: lx, y: ly }], k: 0, x: lx, y: ly, a: 1.571, a0: 1.571, st: 'nap', t: 0, al: 0, v: 17, p: 0, at: null, hit: 0, look: 0 }; s.guards.push(b) }
  for (let i = 0; i < by(7 + Math.min(4, n)); i++) { const p = free(); if (dist(p, s.sack) > 10 && !s.gems.some((q) => dist(q, p) < 12)) s.gems.push({ ...p, n: rnd(s) < 0.14 ? 5 : 1 }) } s.all += s.gems.reduce((a, q) => a + q.n, 0)
  s.pits = []; for (let i = 0; i < 30 && s.pits.length < by(den ? 1 : 2); i++) { const p = free(); if (dist(p, s.sack) > 22 && dist(p, s.start) > 30 && !s.pits.some((q) => dist(q, p) < 45)) s.pits.push(p) } s.figure = null; if (!den) for (let i = 0; i < 400 && !s.figure; i++) { const p = free(); if (p.y < H * (i < 60 ? 0.6 : 1) && dist(p, s.sack) > (i < 160 ? 26 : 12) && dist(p, s.door) > (i < 160 ? 34 : 16) && s.pits.every((q) => dist(q, p) > 20)) s.figure = p }
  s.coins = Math.max(s.coins, DECOYS + has(s, 'coin') * 2); s.smoked = !(has(s, 'smoke') || (n === 1 && s.kit.guard)); emit(s, den ? 'den' : 'floor', { n })
}
/** opt: { floors (goal), hard 0…5, law, map, kit } */
export function init(seed, opt = {}) {
  const [nx, ny] = opt.size || [3, 4], s = { nx, ny, gw: nx * 4 + 1, gh: ny * 4 + 1, rs: seedOf(seed), t: 0, ev: [], over: false, won: false, phase: 'play', in: { x: 0, y: 0, toss: false }, floor: 0, goal: opt.floors || 0, hard: opt.hard || 0, hp: HEARTS, boons: {}, offer: null, x: 0, y: 0, a: 0, mv: 0, still: 0, coins: DECOYS, got: 0, all: 0, seen: 0, caught: 0, bonks: 0, tossed: 0, hot: 0, step0: 0, inv: 0, sacks: 0, bag: 0, gold: 0, figures: 0, stashed: 0, pits: [] }
  outfit(s, opt, BOONS, gain); s.hp = maxH(s); if (!s.goal) s.hard = opt.hard || 0; build(s); return s
}
export const hidden = (s) => s.still > STILL
const inGrass = (s) => s.grass.some((q) => Math.hypot(q.x - s.x, q.y - s.y) < 7)
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); s.offer = null; s.phase = 'play'; emit(s, 'boon', { b: k }); if (!s.goal) s.hard += 0.34; build(s) }
/** how far a guard would notice him just now: 0 = not at all */
export function reachOf(s, q) { const R = sightOf(s, q); if (s.inv > 0) return 0; if (hidden(s)) { if (has(s, 'shade') || inGrass(s)) return 8; return 12 - has(s, 'box') * 2.5 } return inGrass(s) && s.mv < 0.62 ? R * 0.42 : R }
const sees = (s, q) => { const R = reachOf(s, q), d = Math.hypot(s.x - q.x, s.y - q.y); if (d > R) return 0; const da = Math.abs(Math.atan2(Math.sin(Math.atan2(s.y - q.y, s.x - q.x) - q.a), Math.cos(Math.atan2(s.y - q.y, s.x - q.x) - q.a))); if (da > CONE && d > 9) return 0; return clear(s, q.x, q.y, s.x, s.y) ? 1 - (d / R) * 0.62 : 0 }
/** guards who hear something go and look; a sleeper only wakes when it is close */
function noise(s, x, y, r, how) { emit(s, 'noise', { x, y, r }); for (const q of s.guards) { if (q.st === 'chase' || q.st === 'out') continue; const d = Math.hypot(q.x - x, q.y - y); if (q.st === 'nap') { if (d < r * (q.boss ? 0.5 : 0.62)) { q.wake = (q.wake || 0) + (how === 'coin' ? 0 : 1); if (q.wake >= (q.boss ? 4 : 3)) { q.st = 'look'; q.at = { x, y }; q.t = 0; emit(s, 'wake', { x: q.x, y: q.y, id: q.id }) } else emit(s, 'stir', { x: q.x, y: q.y }) } continue } if (d < r) { if (q.st !== 'look') emit(s, 'heard', { x: q.x, y: q.y }); q.st = 'look'; q.at = { x, y }; q.t = 0; q.lure = how === 'coin' } } }
/** a step with walls: slides along them */
function slide(s, o, dx, dy, r) { const free = (x, y) => !solid(s, at(x - r), at(y - r)) && !solid(s, at(x + r), at(y - r)) && !solid(s, at(x - r), at(y + r)) && !solid(s, at(x + r), at(y + r)); if (free(o.x + dx, o.y)) o.x += dx; else if (dx && !dy) for (const j of [-1, 1]) if (free(o.x + dx, o.y + j * 3.4)) { o.y += j * Math.min(Math.abs(dx), 1.2); break } if (free(o.x, o.y + dy)) o.y += dy; else if (dy && !dx) for (const j of [-1, 1]) if (free(o.x + j * 3.4, o.y + dy)) { o.x += j * Math.min(Math.abs(dy), 1.2); break } }
const turn = (q, a, v) => { const d = Math.atan2(Math.sin(a - q.a), Math.cos(a - q.a)); q.a += clamp(d, -v * DT, v * DT); return Math.abs(d) }
function goTo(s, q, p, v) { q.re = (q.re || 0) - DT; if (!q.nx || q.re <= 0 || Math.hypot(q.nx.x - q.x, q.nx.y - q.y) < 1.2) { q.nx = way(s, q.x, q.y, clamp(p.x, 1, s.gw * TILE - 1), clamp(p.y, 1, s.gh * TILE - 1)); q.re = 0.4 } if (!q.nx) return true; const dx = q.nx.x - q.x, dy = q.nx.y - q.y, d = Math.hypot(dx, dy); if (d > 0.4) { const a = Math.atan2(dy, dx), off = turn(q, a, 7); if (off < 1.2) { const k = Math.min(d, v * DT); q.x += (dx / d) * k; q.y += (dy / d) * k } } return Math.hypot(p.x - q.x, p.y - q.y) < 3 }
function guard(s, q) {
  q.hit = Math.max(0, q.hit - DT); if (q.st === 'out') { q.t -= DT; if (q.t <= 0) { q.st = 'look'; q.at = { x: q.x, y: q.y }; q.t = 0; q.al = 0; emit(s, 'up', { x: q.x, y: q.y }) } return }
  const d = Math.hypot(s.x - q.x, s.y - q.y)
  if (q.st === 'nap') { q.t += DT; if (!q.boss && d < 9 && s.mv > 0) bonk(s, q); return }
  const e = sees(s, q); if (e > 0) { q.al = Math.min(1, q.al + e * DT * (1.75 + s.hard * 0.09) * (s.mv > 0.62 ? 1.25 : 1) * (1 - has(s, 'cloak') * 0.2) * (1 - s.kit.calm) / Math.sqrt(s.P)); q.last = { x: s.x, y: s.y }; q.lost = 0 } else { q.lost = (q.lost || 0) + DT; if (q.st !== 'chase') q.al = Math.max(0, q.al - DT * 0.42) }
  if (q.al >= 1 && q.st !== 'chase') { q.st = 'chase'; q.nx = null; s.seen++; emit(s, 'spotted', { x: q.x, y: q.y, id: q.id, boss: q.boss }); for (const o of s.guards) if (o !== q && o.st === 'walk' && dist(o, q) < 52) { o.st = 'look'; o.at = { ...q.last }; o.t = 0 } }
  if (q.st === 'chase') {
    if (d < (q.boss ? 9.5 : 7) && s.inv <= 0) { caught(s, q); return } if (e > 0 || q.lost < 0.7) q.last = { x: s.x, y: s.y }; goTo(s, q, q.last, (q.boss ? 31.5 : 32) + s.hard * 0.95); if (q.lost > (q.boss ? 4.5 : 2.6)) { q.st = 'look'; q.at = q.last; q.t = 0; q.al = 0.5; emit(s, 'gaveup', { x: q.x, y: q.y }) } return
  }
  if (s.inv <= 0 && d < 8.5 && s.mv > 0 && !q.boss && q.al < 0.85) { const back = Math.cos(Math.atan2(s.y - q.y, s.x - q.x) - q.a); if (back < 0.1) { bonk(s, q); return } }
  if (q.st === 'look') { if (q.t <= 0 && !goTo(s, q, q.at || q, q.v * 1.25)) { q.stuck = (q.stuck || 0) + DT; if (q.stuck < 7) return } q.stuck = 0; if (q.t <= 0) { q.a0 = q.a; if (q.lure && has(s, 'charm') && !q.boss) { q.st = 'out'; q.t = 9; emit(s, 'charmed', { x: q.x, y: q.y }); return } } q.t += DT; q.a = q.a0 + Math.sin(q.t * 2.6) * 1.05; if (q.t > 2.2) { q.st = q.boss ? 'nap' : 'walk'; q.wake = 0; q.nx = null; q.t = 0; q.lure = false } return }
  if (q.al > 0.42 && q.last && e <= 0) { q.st = 'look'; q.at = { ...q.last }; q.t = 0; emit(s, 'heard', { x: q.x, y: q.y }); return }
  if (s.law.track && !q.boss) { const p = s.prints.find((z) => Math.hypot(z.x - q.x, z.y - q.y) < 7 && s.t - z.t > 0.6 && s.t - z.t < 6); if (p && (q.track || -9) < s.t - 5) { q.track = s.t; const z = s.prints.reduce((a, b) => (b.t > a.t && Math.hypot(b.x - q.x, b.y - q.y) < 40 ? b : a), p); q.st = 'look'; q.at = { x: z.x, y: z.y }; q.t = 0; emit(s, 'heard', { x: q.x, y: q.y }); return } }
  if (q.kind === 'post') { const p = q.loop[0]; if (dist(q, p) > 2) { goTo(s, q, p, q.v); return } q.t += DT; const n = Math.floor(q.t / 2.3) % 4; turn(q, q.a0 + [0, 1.571, 0, -1.571][n], 2.4); return }
  if (q.kind === 'nap') { if (goTo(s, q, q.loop[0], q.v)) { q.st = 'nap'; q.wake = 0 } return }
  if (q.look > 0) { q.look -= DT; turn(q, q.a1, 2.6); return } if (goTo(s, q, q.loop[q.k], q.v)) { q.k = (q.k + 1) % q.loop.length; q.nx = null; const z = q.loop[q.k]; q.a1 = Math.atan2(z.y - q.y, z.x - q.x); q.look = 0.75 }
}
function bonk(s, q) { q.st = 'out'; q.t = 8 + has(s, 'bonk') * 7; q.al = 0; q.hit = 0.2; q.wake = 0; q.nx = null; s.bonks++; emit(s, 'bonk', { x: q.x, y: q.y, id: q.id, nap: q.kind === 'nap' }) }
function caught(s, q) {
  s.caught++; const free = !s.smoked; if (free) s.smoked = true; else s.hp--; const lost = Math.ceil(s.bag / 2); s.got -= lost; s.bag = 0; s.gold = 0; if (lost) emit(s, 'spill', { x: s.x, y: s.y, n: lost }); emit(s, free ? 'slip' : 'caught', { x: s.x, y: s.y, by: q.id }); if (s.hp <= 0) { s.over = true; emit(s, 'over'); return }
  s.x = s.start.x; s.y = s.start.y; s.still = 1; s.mv = 0; s.inv = 2.2; s.in.x = s.in.y = 0; for (const o of s.guards) { if (o.st === 'chase' || o.st === 'look') { o.st = o.boss && !s.has ? 'nap' : 'walk'; o.nx = null; o.al = 0; o.t = 0 } if (dist(o, s) < 48 && !o.boss) { const p = o.loop.reduce((a, b) => (dist(b, s) > dist(a, s) ? b : a)); o.x = p.x; o.y = p.y } if (o.boss) { o.x = o.loop[0].x; o.y = o.loop[0].y; if (s.has) { o.st = 'look'; o.at = { x: (s.gw * TILE) / 2, y: s.gh * TILE * 0.6 } } } }
}
/** a coin towards a point (or ahead of him): whoever hears it goes there */
export function toss(s, x = null, y = null) { if (s.coins <= 0 || s.over || s.phase !== 'play') return false; let a = x == null ? s.a : Math.atan2(y - s.y, x - s.x), L = x == null ? 38 : Math.min(60, Math.hypot(x - s.x, y - s.y)), tx = s.x, ty = s.y; for (let d = 4; d <= L; d += 2) { const nx = s.x + Math.cos(a) * d, ny = s.y + Math.sin(a) * d; if (solid(s, at(nx), at(ny))) break; tx = nx; ty = ny } s.coins--; s.tossed++; s.lures.push({ x: tx, y: ty, x0: s.x, y0: s.y, t: 0, d: 0.42 }); emit(s, 'toss', { x: tx, y: ty }); return true }
export function step(s) {
  if (s.over || s.phase !== 'play') return; s.t += DT; s.inv = Math.max(0, s.inv - DT); s.safe = Math.max(0, s.safe - DT); const ix = s.in.x, iy = s.in.y, m = Math.min(1, Math.hypot(ix, iy)); if (s.in.toss) { s.in.toss = false; toss(s) }
  if (m > 0.12) { const was = s.still > STILL, run = m > 0.62, mud = s.mud.some((q) => Math.hypot(q.x - s.x, q.y - s.y) < 8), v = (run ? RUN : WALK * (1 + has(s, 'swift') * 0.12)) * (mud ? 0.6 : 1) * (s.has && s.den ? 0.97 : 1) * (1 - loadOf(s) * BAG.slow), a = Math.atan2(iy, ix); s.a = a; s.mv = m; s.still = 0; const px = s.x, py = s.y; slide(s, s, Math.cos(a) * v * DT, Math.sin(a) * v * DT, 3.1); const d = Math.hypot(s.x - px, s.y - py); s.step0 += d; if (was) emit(s, 'rise', { x: s.x, y: s.y })
    if (s.step0 > (run ? 13 : 9)) { s.step0 = 0; emit(s, 'foot', { x: s.x, y: s.y, run, mud }); if (s.law.track) { s.prints.push({ x: s.x, y: s.y, a, t: s.t }); if (s.prints.length > 60) s.prints.shift() } if (run && !mud && noiseOf(s) > 0) noise(s, s.x, s.y, noiseOf(s), 'run') }
    const tw = s.twigs.find((q) => !q.used && Math.hypot(q.x - s.x, q.y - s.y) < 5.5); if (tw) { tw.used = true; emit(s, 'snap', { x: tw.x, y: tw.y }); noise(s, tw.x, tw.y, 46, 'snap') }
  } else { s.mv = 0; const was = s.still > STILL; s.still += DT; if (!was && s.still > STILL) emit(s, 'hide', { x: s.x, y: s.y }) }
  for (const v of s.vents) { v.t += DT; const on = v.t % 5.2 > 2.4; if (on !== v.on) { v.on = on; if (on) emit(s, 'vent', { x: v.x, y: v.y }) } }
  for (const b of s.beams) { b.a += b.v * DT; const d = Math.hypot(s.x - b.x, s.y - b.y), off = Math.abs(Math.atan2(Math.sin(Math.atan2(s.y - b.y, s.x - b.x) - b.a), Math.cos(Math.atan2(s.y - b.y, s.x - b.x) - b.a))); b.hot = Math.max(0, (b.hot || 0) - DT); if (d < 38 && off < 0.24 && s.inv <= 0 && !hidden(s) && b.hot <= 0 && clear(s, b.x, b.y, s.x, s.y)) { b.hot = 4; emit(s, 'eye', { x: b.x, y: b.y }); noise(s, s.x, s.y, 62, 'eye') } }
  for (const l of s.lures) { l.t += DT; if (!l.done && l.t >= l.d) { l.done = true; emit(s, 'clink', { x: l.x, y: l.y }); noise(s, l.x, l.y, 50, 'coin') } } s.lures = s.lures.filter((l) => l.t < 6)
  for (const q of s.guards) { guard(s, q); if (s.over) return } s.hot = Math.max(0, ...s.guards.map((q) => (q.st === 'chase' ? 1 : q.st === 'out' || q.st === 'nap' ? 0 : q.al)))
  { const R = 6.5 + has(s, 'greed') * 5; for (const q of s.gems) if (Math.hypot(q.x - s.x, q.y - s.y) < R) { q.gone = true; const n = q.n * (1 + has(s, 'greed') * 0.25); s.got += n; const l0 = loadOf(s); s.bag += n; emit(s, 'gem', { x: q.x, y: q.y, n: q.n }); if (loadOf(s) > l0) emit(s, 'heavy', { n: loadOf(s) }) } s.gems = s.gems.filter((q) => !q.gone) }
  if (s.figure && Math.hypot(s.figure.x - s.x, s.figure.y - s.y) < 6.5) { emit(s, 'figure', { x: s.figure.x, y: s.figure.y }); s.figure = null; s.figures++; s.gold++; s.bag += BAG.figure; s.got += BAG.figure }
  if (s.bag > 0) { const p = s.pits.find((q) => Math.hypot(q.x - s.x, q.y - s.y) < 6.5); if (p) { s.stashed += s.bag; emit(s, 'stash', { x: p.x, y: p.y, n: Math.round(s.bag) }); s.bag = 0; s.gold = 0 } }
  if (!s.has && Math.hypot(s.sack.x - s.x, s.sack.y - s.y) < 8) { s.has = true; s.sacks++; emit(s, 'sack', { x: s.sack.x, y: s.sack.y, den: s.den }); if (s.den) { const b = s.guards.find((q) => q.boss); b.st = 'look'; b.at = { x: b.x, y: b.y }; b.t = 0.9; b.a0 = 1.571; b.al = 0.4; b.angry = true; emit(s, 'roar', { x: b.x, y: b.y }) } }
  if (s.den && s.has) { const b = s.guards.find((q) => q.boss); if (b.st === 'nap' || (b.st === 'walk')) { b.st = 'look'; b.at = { x: s.x, y: s.y }; b.t = 0 } }
  const tail = !s.den && s.guards.some((q) => q.st === 'chase'); if (tail && s.has && Math.hypot(s.door.x - s.x, s.door.y - s.y) < 9 && !(s.shut > s.t)) { s.shut = s.t + 1.6; emit(s, 'shut', { x: s.door.x, y: s.door.y }) }
  if (s.has && !tail && Math.hypot(s.door.x - s.x, s.door.y - s.y) < 7.5) { if (s.seen === s.spot0) { s.ghosts = (s.ghosts || 0) + 1; emit(s, 'ghosted') } emit(s, 'exit', { n: s.floor }); s.bag = 0; s.gold = 0; if (s.goal && s.floor >= s.goal) { s.won = true; s.over = true; emit(s, 'won'); return } if (s.den) s.hp = Math.min(maxH(s), s.hp + 1); offerNow(s, BOONS); }
}
/** where a guard will be after so many seconds, near enough for a plan */
function ahead(q, T) { let x = q.x, y = q.y, a = q.a, k = q.k, w = q.look > 0 ? q.look : 0; if (q.st === 'walk' && q.kind === 'round') { let t = T; for (let n = 0; n < 12 && t > 0; n++) { if (w > 0) { const u = Math.min(w, t); t -= u; w -= u; a = q.a1 ?? a; if (t <= 0) break } const p = q.loop[k], d = Math.hypot(p.x - x, p.y - y), u = d / q.v; if (d > 0.5) a = Math.atan2(p.y - y, p.x - x); if (u >= t) { x += ((p.x - x) / (d || 1)) * q.v * t; y += ((p.y - y) / (d || 1)) * q.v * t; t = 0 } else { x = p.x; y = p.y; t -= u; k = (k + 1) % q.loop.length; const z = q.loop[k]; w = 0.75; q = { ...q, a1: Math.atan2(z.y - y, z.x - x) } } } } else if (q.st === 'walk' && q.kind === 'post') a = q.a0 + [0, 1.571, 0, -1.571][Math.floor((q.t + T) / 2.3) % 4]; return { x, y, a } }
/** a test player: plans a way through the next seconds of every round; the less skill, the shorter and vaguer the plan */
export function bot(s, skill = 0.8) {
  const GW = s.gw, GH = s.gh
  if (s.phase === 'pick') { choose(s, int(s, s.offer.length)); return } if (s.over) return; s.bt = (s.bt || 0) - DT; if (s.bt > 0) return; s.bt = 0.3 - skill * 0.18; const go = (n, m) => { const a = Math.atan2(n.y - s.y, n.x - s.x); s.in.x = Math.cos(a) * m; s.in.y = Math.sin(a) * m }
  const hunter = s.guards.find((q) => q.st === 'chase'); let T = s.has ? s.door : s.sack; if (hunter && !s.den) { let b = null; for (let k = 0; k < GW * GH; k += 4) { const x = k % GW, y = (k / GW) | 0; if (solid(s, x, y)) continue; const d = Math.min(...s.guards.filter((q) => q.st === 'chase').map((q) => Math.hypot(mid(x) - q.x, mid(y) - q.y))), v = d - Math.hypot(mid(x) - s.x, mid(y) - s.y) * 0.45 + (s.run === k ? 14 : 0) + (clear(s, hunter.x, hunter.y, mid(x), mid(y)) ? 0 : 16); if (!b || v > b.v) b = { v, k } } s.run = b.k; T = { x: mid(b.k % GW), y: mid((b.k / GW) | 0) } } else s.run = -1; if (!s.has && !s.den && !hunter && rnd(s) < 0.9) { let b = null; for (const q of s.gems) { const d = Math.hypot(q.x - s.x, q.y - s.y); if (d < 26 && (!b || d < b.d)) b = { d, q } } if (b) T = b.q }
  if (hunter || (s.den && s.has)) { const bad = new Float32Array(GW * GH); for (const q of s.guards) if (q.st !== 'out') for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const d = Math.hypot(mid(x) - q.x, mid(y) - q.y); if (d < 34) bad[y * GW + x] += (34 - d) * (q.st === 'chase' ? 0.7 : 0.25) } const n = way(s, s.x, s.y, T.x, T.y, bad); if (n) go(n, 1); return }
  if (rnd(s) > 0.86 + skill * 0.14) { const n = way(s, s.x, s.y, T.x, T.y); if (n) go(n, 0.5); return }
  const L = Math.round((6 + skill * 18) * Math.max(1, Math.max(GW, GH) / 17)), dt = TILE / (WALK * (1 + has(s, 'swift') * 0.12)), vague = 1 - skill, bads = [], N = GW * GH, danger = (l) => { if (bads[l]) return bads[l]; const D = new Float32Array(N); for (const q0 of s.guards) { if (q0.st === 'out') continue; if (q0.st === 'nap') { if (q0.boss) for (let k = 0; k < N; k++) if (Math.hypot(mid(k % GW) - q0.x, mid((k / GW) | 0) - q0.y) < 9.6) D[k] = 9; continue } const q = ahead(q0, l * dt), R = sightOf(s, q0) * (1.03 - vague * 0.35), C = CONE + 0.16 - vague * 0.2; for (let k = 0; k < N; k++) { const x = mid(k % GW), y = mid((k / GW) | 0), d = Math.hypot(x - q.x, y - q.y); if (d > R || D[k] >= 9) continue; if (d < 10) { D[k] = 9; continue } const off = Math.atan2(y - q.y, x - q.x) - q.a; if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < C && clear(s, q.x, q.y, x, y)) D[k] = d < 17 ? 9 : 5 } } for (const b of s.beams) { const a = b.a + b.v * l * dt; for (let k = 0; k < N; k++) { const x = mid(k % GW), y = mid((k / GW) | 0), d = Math.hypot(x - b.x, y - b.y), off = Math.atan2(y - b.y, x - b.x) - a; if (d < 40 && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.36) D[k] = Math.max(D[k], 4) } } bads[l] = D; return D }
  // layers of time: stand still (hidden: only the near ones see him) or go one tile
  const S0 = at(s.y) * GW + at(s.x), goal = at(T.y) * GW + at(T.x), far = new Float32Array(N).fill(1e6); { const q = [goal]; far[goal] = 0; for (let i = 0; i < q.length; i++) { const c = q[i], cx = c % GW, cy = (c / GW) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!solid(s, cx + dx, cy + dy)) { const k = (cy + dy) * GW + cx + dx; if (far[k] > 1e5) { far[k] = far[c] + 1; q.push(k) } } } }
  let F = new Float32Array(N).fill(1e6), W1 = new Int16Array(N).fill(-1), best = null; F[S0] = 0; for (let l = 1; l <= L; l++) { const D = danger(l), G = new Float32Array(N).fill(1e6), W2 = new Int16Array(N).fill(-1); for (let c = 0; c < N; c++) { if (F[c] > 1e5) continue; const cx = c % GW, cy = (c / GW) | 0; for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { if (solid(s, cx + dx, cy + dy)) continue; const k = (cy + dy) * GW + cx + dx, stay = !dx && !dy, v = F[c] + (stay ? (D[k] >= 9 ? 12 : 0.15) + (k === goal ? 0 : 0.35) : D[k] * 2.2) + 0.1; if (v < G[k]) { G[k] = v; W2[k] = l === 1 ? k : W1[c] } } } F = G; W1 = W2; if (F[goal] < 1e5 && (!best || F[goal] < best.v)) best = { v: F[goal], k: W1[goal] } }
  if (!best) for (let k = 0; k < N; k++) if (F[k] < 1e5) { const v = F[k] + far[k] * 1.4; if (!best || v < best.v) best = { v, k: W1[k] } }
  if (!best || best.k === S0) { if (goal === S0) { go(T, 0.5); return } s.in.x = s.in.y = 0; s.idle = (s.idle || 0) + s.bt; if (s.idle > 6) { s.idle = 0; if (s.coins > 0) s.in.toss = true; else { const n = way(s, s.x, s.y, T.x, T.y); if (n) go(n, 0.5) } } return } s.idle = 0; go({ x: mid(best.k % GW), y: mid((best.k / GW) | 0) }, 0.5)
}
export const gradeSneak = (s) => ({ q: s.won ? 0.6 + 0.16 * clamp(s.hp / maxH(s), 0, 1) + 0.12 * clamp(s.got / Math.max(1, s.all * 0.75), 0, 1) + 0.12 * clamp(1 - s.seen / 6, 0, 1) : 0.5 * clamp((s.floor - 1 + (s.has ? 0.5 : 0)) / Math.max(1, s.goal || 4), 0, 1), lines: [s.won ? 'เอาของกลับเมืองได้ครบ' : `ได้ของคืน ${s.sacks} หีบ`, `ถูกเห็น ${s.seen} ครั้ง · น็อก ${s.bonks} · อัญมณี ${Math.round(s.got)}${s.figures ? ` · รูปปั้นทอง ${s.figures}` : ''}`] })
