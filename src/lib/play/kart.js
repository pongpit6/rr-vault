/**
 * Kart race (owner 26 Dec 2026, in place of the sled: "not fun at all, and the physics are not real"). Seen from above.
 * The kart drives by itself; the finger steers. Heading and movement are two things: tyres pull the movement round to the heading, and
 * how well they do it depends on the ground. A drift lets the tail out on purpose and pays with a turbo. Five monsters race by the same rules.
 * Units: a kart is five long; x to the right, y down. State is data only; the tracks (TRACKS) are built once and shared.
 */
import { DT, clamp, seedOf, rnd, between, int, pick, emit } from './kit.js'
import { outfit, offerNow } from './outfit.js'

export const N_KART = 6, TOP = 34, HALF = 7.6, SAFE = 7, WALL = HALF + SAFE + 2.4, R = 2.1, PODIUM = 3
/** what the tyres can hold sideways, by ground: the harder it is pulled, the wider the bend */
export const HOLD = 46, SLIDE = 74, EASE = 2.6
/** from this bend on there are arrows and a wall of tyres on the outside, also where there is no edge otherwise */
export const BEND = 0.024
const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU)

export const BOONS = {
  engine: { th: 'Tuned Engine', d: 'ความเร็วสูงสุด +2.5%', e: 'gv/k_gear', max: 3 }, tyre: { th: 'Soft Tyres', d: 'ยางเกาะถนนดีขึ้น เข้าโค้งได้แคบลง', e: 'gv/k_tire', max: 3 }, drift: { th: 'Drift Master', d: 'ดริฟต์แล้วเทอร์โบชาร์จไวขึ้น 25%', e: '🌀', max: 3 },
  flame: { th: 'Tail Fire', d: 'เทอร์โบทุกครั้งอยู่นานขึ้น 25%', e: '🔥', max: 3 }, magnet: { th: 'Coin Magnet', d: 'ดูดเหรียญจากไกลขึ้น', e: '🪙', max: 3 }, guard: { th: 'Strong Bumper', d: 'โดนของคู่แข่งครั้งแรกของทุกรอบ ไม่หมุน', e: '🛡️', max: 1 },
  wheel: { th: 'Big Wheels', d: 'ลงนอกถนนแล้วช้าน้อยลง', e: 'gv/k_tire', max: 2 }, spring: { th: 'Soft Springs', d: 'ลงพื้นสวยง่ายขึ้น แรงส่งหลังลงพื้นมากขึ้น', e: 'gv/k_spring', max: 2 }, start: { th: 'Rocket Start', d: 'ออกตัวพุ่งทันทีทุกครั้ง', e: 'gv/k_rocket', max: 1 }, prize: { th: 'Prize Money', d: 'คะแนนทุกอย่าง +25%', e: '💰' },
  comet: { th: 'Comet Run', d: 'ระหว่างเทอร์โบ ชนคู่แข่งแล้วเขาหมุน', e: '☄️', max: 1, mix: ['drift', 'flame'] }, burst: { th: 'Star Rain', d: 'เทอร์โบทุกครั้งดูดเหรียญรอบ ๆ ทั้งหมด', e: '🌟', max: 1, mix: ['magnet', 'prize'] }, iron: { th: 'All Terrain', d: 'หญ้า โคลน และน้ำแข็งไม่มีผล', e: 'dw_boulder', max: 1, mix: ['wheel', 'tyre'] },
}
export const ITEMS = { turbo: { th: 'Turbo', d: 'พุ่งทันที', e: 'gv/k_rocket' }, shield: { th: 'Shield', d: 'กันของที่โดนได้ 1 ครั้ง', e: '🛡️' }, slime: { th: 'Slime', d: 'ปล่อยแอ่งสไลม์ไว้ข้างหลัง ใครเหยียบหมุน', e: 'mon_slime_g' }, spark: { th: 'Spark', d: 'สายฟ้าวิ่งไปหาคันข้างหน้า', e: '⚡' } }

/* ---------- the tracks ---------- */
const by = { meadow: 0, forest: 1, mine: 2, swamp: 3, desert: 4, snow: 5, volcano: 6, shadow: 7 }
export const LANDS = Object.keys(by)
/** corner points of the middle line (closed), then what lies on it. All places are parts of the lap, 0…1.
 *  pads [u, side] · jumps u · boxes u · mats [from, to, kind] · cut { from, to, via, bridge } a short cut · edge 'wall' | 'fall' */
const DRAW = {
  meadow: { p: [[0, 0], [0, -90], [10, -150], [60, -180], [112, -160], [128, -108], [104, -62], [118, -10], [150, 40], [132, 92], [76, 104], [18, 78]], pads: [[0.1, 0], [0.62, 3]], jumps: [], boxes: [0.2, 0.68], mats: [], edge: 'wall' },
  forest: { p: [[0, 0], [0, -100], [20, -150], [66, -162], [92, -122], [92, -60], [112, -24], [148, -32], [160, -76], [166, -140], [206, -168], [246, -138], [250, -70], [244, 0], [220, 54], [160, 74], [90, 70], [26, 58]], pads: [[0.09, 0], [0.62, 3]], jumps: [0.72], boxes: [0.05, 0.47, 0.88], mats: [], edge: 'wall', cut: { from: 0.27, to: 0.42, via: [[126, -78]] } },
  mine: { p: [[0, 0], [0, -130], [20, -172], [58, -172], [76, -134], [76, -60], [96, -24], [132, -24], [150, -60], [150, -140], [172, -176], [210, -170], [228, -130], [228, 14], [204, 62], [150, 72], [80, 66], [22, 54]], pads: [[0.05, 2], [0.43, 0]], jumps: [0.1, 0.61, 0.87], boxes: [0.08, 0.46, 0.82], mats: [[0.65, 0.71, 'belt']], edge: 'wall' },
  swamp: { p: [[0, 0], [-14, -60], [10, -112], [-10, -166], [24, -212], [84, -208], [120, -172], [172, -188], [222, -160], [228, -100], [192, -58], [210, -8], [180, 42], [122, 38], [84, 66], [30, 54]], pads: [[0.52, 0], [0.92, 0]], jumps: [], boxes: [0.05, 0.32, 0.71], mats: [[0.09, 0.13, 'mud'], [0.55, 0.6, 'mud']], edge: 'wall', cut: { from: 0.36, to: 0.83, via: [[122, -112], [112, -52], [114, 4]], bridge: [0.26, 0.76] } },
  desert: { p: [[0, 0], [0, -150], [24, -214], [78, -222], [132, -180], [196, -130], [256, -86], [270, -34], [232, 4], [170, 6], [128, 30], [100, 70], [48, 84], [12, 56]], pads: [[0.05, 0], [0.42, 0]], jumps: [0.12, 0.47, 0.78], boxes: [0.16, 0.36, 0.71], mats: [[0.88, 0.93, 'mud']], edge: 'wall' },
  snow: { p: [[0, 0], [-16, -80], [0, -150], [52, -208], [128, -222], [198, -190], [230, -126], [222, -56], [178, -18], [146, -52], [150, -108], [120, -144], [78, -122], [66, -66], [84, -6], [94, 50], [60, 86], [16, 62]], pads: [[0.15, 0], [0.46, 0]], jumps: [0.12, 0.8], boxes: [0.2, 0.4, 0.57], mats: [[0.03, 0.1, 'ice'], [0.26, 0.34, 'ice']], edge: 'wall' },
  volcano: { p: [[0, 0], [0, -90], [40, -130], [36, -186], [84, -226], [138, -196], [188, -214], [234, -176], [214, -126], [248, -78], [226, -26], [176, -34], [146, 10], [148, 62], [104, 94], [44, 84], [8, 46]], pads: [[0.012, 0], [0.265, 0], [0.66, 0]], jumps: [0.04, 0.285], gaps: [[0.046, 0.057], [0.291, 0.302]], boxes: [0.24, 0.6, 0.86], mats: [], edge: 'fall' },
  shadow: { p: [[0, 0], [0, -110], [-34, -154], [-22, -206], [30, -226], [72, -190], [66, -134], [100, -102], [152, -116], [172, -170], [224, -182], [254, -134], [230, -84], [178, -58], [172, -6], [208, 38], [180, 86], [126, 84], [94, 54], [54, 76], [10, 54]], pads: [[0.012, 0], [0.7, 0]], jumps: [0.035], gaps: [[0.04, 0.049]], boxes: [0.33, 0.73, 0.86], mats: [[0.9, 0.94, 'ice'], [0.27, 0.31, 'belt']], edge: 'fall', cut: { from: 0.37, to: 0.88, via: [[120, -58], [106, 0]], bridge: [0.22, 0.72] } },
}
/** a smooth line through the points, cut into steps of about two units */
function spline(p, closed) {
  const n = p.length, at = (i) => (closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)]), o = []
  for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; for (let j = 0; j < 24; j++) { const t = j / 24, f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); o.push([f(0), f(1)]) } } if (closed) o.push([...o[0]]); else o.push([...p[n - 1]])
  let len = 0; const L = [0]; for (let i = 1; i < o.length; i++) L.push((len += Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1]))); const m = Math.round(len / 2), q = []; for (let i = 0, j = 0; i < (closed ? m : m + 1); i++) { const s = (i / m) * len; while (j < L.length - 2 && L[j + 1] < s) j++; const u = (s - L[j]) / (L[j + 1] - L[j] || 1); q.push([o[j][0] + (o[j + 1][0] - o[j][0]) * u, o[j][1] + (o[j + 1][1] - o[j][1]) * u]) } return { q, len }
}
const built = {}
export function trackOf(map) {
  if (built[map]) return built[map]; const D = DRAW[map] || DRAW.meadow, { q, len } = spline(D.p, true), n = q.length, T = { map, n, len, step: len / n, x: q.map((p) => p[0]), y: q.map((p) => p[1]), a: [], c: [], edge: D.edge, wall: D.edge === 'fall' ? WALL + 2.4 : WALL }
  for (let i = 0; i < n; i++) { const p = q[(i + n - 1) % n], r = q[(i + 1) % n]; T.a.push(Math.atan2(r[1] - p[1], r[0] - p[0])) } const raw = T.a.map((_, i) => wrap(T.a[(i + 2) % n] - T.a[(i + n - 2) % n]) / (4 * T.step)); for (let i = 0; i < n; i++) { let c = 0; for (let j = -3; j <= 3; j++) c += raw[(i + j + n) % n]; T.c.push(c / 7) }
  const I = (u) => Math.round(u * n) % n, put = (i, off) => ({ i, x: T.x[i] - Math.sin(T.a[i]) * off, y: T.y[i] + Math.cos(T.a[i]) * off, a: T.a[i] }); T.I = I; T.put = put
  T.pads = D.pads.map(([u, o]) => put(I(u), o)); T.jumps = D.jumps.map((u) => put(I(u), 0)); T.gaps = (D.gaps || []).map(([a, b]) => [I(a), I(b)]); T.mats = D.mats.map(([a, b, k]) => ({ a: I(a), b: I(b), k })); T.boxes = D.boxes.flatMap((u) => [-4.8, 0, 4.8].map((o) => put(I(u), o)))
  const taken = (i) => [...T.gaps, ...T.jumps.map((j) => [j.i - 3, j.i + 3])].some(([a, b]) => i >= a - 3 && i <= b + 3), run = []; for (let i = 14; i < n - 10; i += 5) if (!taken(i) && Math.floor(i / 25) % 2 === 0) run.push(put(i, clamp(-T.c[i] * 140, -4.6, 4.6))); T.coins = run
  if (D.cut) { const a = I(D.cut.from), b = I(D.cut.to), l = spline([[T.x[a] - Math.cos(T.a[a]) * 6, T.y[a] - Math.sin(T.a[a]) * 6], ...D.cut.via, [T.x[b] + Math.cos(T.a[b]) * 6, T.y[b] + Math.sin(T.a[b]) * 6]], false), m = l.q.length; T.cut = { a, b, n: m, x: l.q.map((p) => p[0]), y: l.q.map((p) => p[1]), an: l.q.map((p, i) => Math.atan2(l.q[Math.min(m - 1, i + 1)][1] - l.q[Math.max(0, i - 1)][1], l.q[Math.min(m - 1, i + 1)][0] - l.q[Math.max(0, i - 1)][0])), br: D.cut.bridge ? D.cut.bridge.map((u) => Math.round(u * m)) : null, half: 4.6 } }
  return (built[map] = T)
}
/** how a land drives */
export const FEEL = { snow: { hold: 0.93, slide: 0.8 }, desert: { hold: 0.94, slide: 0.85 }, swamp: { hold: 0.95, slide: 0.9 } }
export const RIVALS = { meadow: ['slime_g', 'rabbit', 'boar', 'duck', 'king_slime'], forest: ['goblin', 'wolf', 'monkey', 'spider', 'ent'], mine: ['kobold', 'mole', 'dwarf', 'iron_golem', 'crystal_wyrm'], swamp: ['frog', 'lizard', 'croc', 'hag', 'bog_lord'], desert: ['scorpion', 'jackal', 'cobra', 'sand_golem', 'sphinx'], snow: ['penguin', 'snow_wolf', 'ice_imp', 'mammoth', 'ice_dragon'], volcano: ['imp', 'hellhound', 'salamander', 'magma_golem', 'red_dragon'], shadow: ['candle', 'shadow_cat', 'ghost', 'death_knight', 'shadow_lord'] }

const law = (s, k, d = 0) => s.law?.[k] ?? d
const has = (s, k) => s.boons[k] || 0
/** opt.laps: one race over that many laps with a place to reach · without it: races one after another until he is not among the first three */
export function init(seed, opt = {}) {
  const s = { goal: opt.laps || 0, hard: opt.hard || 0, rs: seedOf(seed), t: 0, ev: [], phase: 'play', over: false, boons: {}, offer: null, score: 0, race: 0, wins: 0, coins: 0, turbos: 0, maxed: 0, cleans: 0, cuts: 0, spins: 0, falls: 0, lapBest: 0, in: { steer: 0, drift: false, brake: false, use: false, hold: false }, ks: [], id: 1, rank: 1, crates: 3 }
  outfit(s, opt, BOONS, gain); grid(s); return s
}
function gain(s, k) { s.boons[k] = has(s, k) + 1 }
/** the karts on the grid, the lights go on after a gift has been chosen */
function grid(s) {
  s.race++; s.laps = s.goal || 2; s.track = s.goal ? s.map || (s.spot ??= LANDS[int(s, 8)]) : LANDS[(s.race - 1 + (s.rs0 ??= int(s, 8))) % 8]; const T = trackOf(s.track), hard = s.hard + (s.goal ? 0 : (s.race - 1) * 0.5); s.lv = hard; s.count = 3.6; s.asked = null; s.drops = []; s.shots = []; s.cn = T.coins.map(() => 0); s.bx = T.boxes.map(() => 0); s.fallT = -99; s.fin = 0; s.done = null; s.clock = 0; s.rush = 0; s.guard = has(s, 'guard')
  s.ks = Array.from({ length: N_KART }, (_, j) => { const g = N_KART - 1 - j, i = (T.n - 5 - g * 3 + T.n) % T.n, off = j % 2 ? 3.2 : -3.2, me = j === 0, q = T.put(i, off), st = (j - 1) / 4; return { j, me, m: me ? null : RIVALS[s.track][j - 1], x: q.x, y: q.y, a: T.a[i], vx: 0, vy: 0, v: 0, z: 0, vz: 0, i, lap: 0, off, st: 0, drift: 0, ch: 0, boost: 0, spin: 0, item: null, hold: 0, sh: me ? Math.max(0, s.kit.life) : 0, draft: 0, coin: 0, safe: 0, end: 0, lane: me ? 0 : between(s, -3, 3), pow: me ? 1 + s.kit.pow * 0.22 + 0.025 * has(s, 'engine') + law(s, 'top') : (0.9 + st * 0.045 + Math.min(0.07, hard * 0.018) + DRIVER[j].pow) * (1 - s.kit.calm * 0.25), eye: me ? 1 : Math.max(0.3, 0.55 + st * 0.3 + Math.min(0.15, hard * 0.05) + DRIVER[j].eye), best: 0, from: 0 } })
  rankAll(s); s.need = true; emit(s, 'grid', { map: s.track, n: s.race })
}
export const me = (s) => s.ks[0]
/** how far a kart has come, in steps of the line */
export const far = (s, k) => { const T = trackOf(s.track); return (k.lap - 1) * T.n + k.i + (k.lap ? 0 : 0) }
function rankAll(s) { const l = [...s.ks].sort((a, b) => (a.end && b.end ? a.end - b.end : a.end ? -1 : b.end ? 1 : far(s, b) - far(s, a))); l.forEach((k, i) => { k.rank = i + 1 }); s.rank = s.ks[0].rank }
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); if (k === 'engine') me(s).pow += 0.025; if (k === 'guard') s.guard = 1; s.offer = null; s.phase = 'play'; emit(s, 'boon', { b: k }) }

/** the nearest place on the line, looking only a little way round: a kart cannot jump over half the track */
function place(T, k) {
  let b = k.i, d = 1e9; for (let o = -5; o <= 9; o++) { const i = (k.i + o + T.n) % T.n, e = (T.x[i] - k.x) ** 2 + (T.y[i] - k.y) ** 2; if (e < d) { d = e; b = i } } const a = T.a[b], off = -(k.x - T.x[b]) * Math.sin(a) + (k.y - T.y[b]) * Math.cos(a)
  if (T.cut) { const C = T.cut, near = k.cut != null ? [Math.max(0, k.cut - 5), Math.min(C.n - 1, k.cut + 8)] : Math.abs(b - C.a) < 9 ? [0, 12] : null; if (near) { let cb = -1, cd = 1e9; for (let i = near[0]; i <= near[1]; i++) { const e = (C.x[i] - k.x) ** 2 + (C.y[i] - k.y) ** 2; if (e < cd) { cd = e; cb = i } } const on = Math.sqrt(cd) < C.half + 1.5; if (on && Math.sqrt(d) > HALF - 1 && cb > 1 && cb < C.n - 2) { const u = cb / (C.n - 1); return { i: Math.round(C.a + (C.b - C.a) * u), off: -(k.x - C.x[cb]) * Math.sin(C.an[cb]) + (k.y - C.y[cb]) * Math.cos(C.an[cb]), cut: cb } } if (k.cut != null && cb >= C.n - 5) { k.i = C.b; return place(T, { ...k, cut: null, i: C.b }) } if (k.cut != null && cb <= 2) { return place(T, { ...k, cut: null, i: C.a }) } if (k.cut != null) return { i: k.i, off: Math.sqrt(cd), cut: cb } } }
  return { i: b, off, cut: null }
}
const inGap = (T, i) => T.gaps.some(([a, b]) => i > a && i < b)
/** the planks that have already come down: they go one after another behind the kart that shook them */
export const brokenTo = (s, B) => { const t = s.t - s.fallT; return t < 0.7 || t > 14 ? -1 : B[0] + (t - 0.7) * 12.5 }
/** what is under the wheels */
function under(s, T, k) { if (k.cut != null) { const B = T.cut.br; return Math.abs(k.off) > T.cut.half ? 'off' : B && k.cut > B[0] && k.cut < B[1] ? (k.cut < brokenTo(s, B) ? 'air' : 'bridge') : 'road' } if (inGap(T, k.i) && Math.abs(k.off) < HALF + 1) return 'air'; if (Math.abs(k.off) > HALF) return 'off'; return T.mats.find((m) => k.i >= m.a && k.i <= m.b)?.k || 'road' }
function boost(s, k, t, w) { k.boost = Math.max(k.boost, t * (k.me ? 1 + 0.25 * has(s, 'flame') : 1)); if (k.me) { if (w === 'drift') s.turbos++; if (has(s, 'burst')) suck(s, 26); emit(s, 'boost', { w, x: k.x, y: k.y }) } }
function suck(s, r) { const T = trackOf(s.track), k = me(s); T.coins.forEach((c, i) => { if (!s.cn[i] && Math.hypot(c.x - k.x, c.y - k.y) < r) coin(s, k, i, c) }) }
function coin(s, k, i, c) { s.cn[i] = s.t + 12; if (k.me) { s.coins++; k.coin = Math.min(10, k.coin + 1); s.score += Math.round(10 * law(s, 'coin', 1) * (1 + 0.25 * has(s, 'prize'))); emit(s, 'coin', { x: c.x, y: c.y }) } }
export const TIER = [0.55, 1.15, 1.9]
export const tierOf = (ch) => (ch >= TIER[2] ? 3 : ch >= TIER[1] ? 2 : ch >= TIER[0] ? 1 : 0)
/** something hit it: a shield takes it, otherwise it turns round and round */
function hurt(s, k, why) { if (k.safe > 0 || k.end) return; if (k.sh > 0) { k.sh--; k.safe = 0.8; if (k.me) emit(s, 'shielded', { x: k.x, y: k.y }); return } if (k.me && s.guard > 0) { s.guard--; k.safe = 0.8; emit(s, 'shielded', { x: k.x, y: k.y }); return } k.spin = 0.85; k.safe = 2; k.drift = 0; k.ch = 0; k.boost = 0; k.vx *= 0.45; k.vy *= 0.45; if (k.me) { s.spins++; emit(s, 'spin', { why, x: k.x, y: k.y }) } else emit(s, 'hit', { x: k.x, y: k.y, m: k.m }) }
/** off the edge of the world: back on the road a moment later */
function fall(s, k) { if (k.lost) return; k.lost = 0.8; k.vx = k.vy = 0; k.drift = 0; k.ch = 0; k.boost = 0; if (k.me) { s.falls++; emit(s, 'fall', { x: k.x, y: k.y }) } }

/** how the road bends a little ahead, signed */
const bendAt = (T, k, a = 2, b = 9) => { if (k.cut != null) return 0; let c = 0; for (let j = a; j <= b; j++) c += T.c[(k.i + j) % T.n]; return c / (b - a + 1) }
/** one kart, one step. q = { steer −1…1, drift, brake } */
function drive(s, T, k, q, dt) {
  k.safe = Math.max(0, k.safe - dt); if (k.lost) { k.lost -= dt; if (k.lost <= 0) { k.lost = 0; let i = k.i; if (k.cut != null) i = T.cut.a; const g = T.gaps.find(([a, b]) => i >= a - 2 && i <= b + 1); if (g) i = g[1] + 3; k.cut = null; k.i = i % T.n; k.x = T.x[k.i]; k.y = T.y[k.i]; k.a = T.a[k.i]; k.vx = Math.cos(k.a) * 14; k.vy = Math.sin(k.a) * 14; k.z = 0; k.safe = 1.6; if (k.me) emit(s, 'back', { x: k.x, y: k.y }) } return }
  const F = FEEL[T.map] || {}, g = under(s, T, k), air = k.z > 0 || k.vz > 0, iron = k.me && has(s, 'iron'), soft = iron ? 'road' : g, tyre = 1 + (k.me ? 0.09 * has(s, 'tyre') : 0), c = Math.cos(k.a), n = Math.sin(k.a); let f = k.vx * c + k.vy * n, r = -k.vx * n + k.vy * c
  k.boost = Math.max(0, k.boost - dt); k.spin = Math.max(0, k.spin - dt); { const w = clamp(q.steer, -1, 1); k.st += (Math.sign(w) * Math.abs(w) ** (k.me ? 1.35 : 1) - k.st) * Math.min(1, dt * (k.me ? 9 : 11)) }; k.g = g
  // forward: the engine pulls less the faster it goes; soft ground brakes
  const wheel = k.me ? 0.12 * has(s, 'wheel') : 0, slow = air ? 1 : { off: 0.56 + wheel, mud: 0.6 + wheel, ice: 1.04 }[soft] || 1, top = TOP * k.pow * slow * (1 + k.coin * 0.004) + (k.boost > 0 ? 12.5 : 0) + (g === 'belt' ? 6 : 0) + (k.rub || 0), acc = k.boost > 0 ? 66 : 23
  if (!air) { if (k.spin > 0) f *= 1 - 2.2 * dt; else if (f < top) f += acc * (1 - Math.max(0, f) / (top * 1.06)) * dt; else f -= (f - top) * (g === 'off' || g === 'mud' ? 3.4 : 1.7) * dt; if (q.brake) f = Math.max(-6, f - 46 * dt) }
  // steering: at speed the tyres give out before the wheel does, so a fast bend is a wide one, unless the tail is let out
  const v = Math.max(0, f), low = Math.min(1, v / 7); if (k.drift && (v < 13 || air || k.spin > 0 || !q.drift || (soft === 'off' && v < 20))) end(s, k); const bend = bendAt(T, k), sharp = Math.max(0, ...[0, 8, 16].map((o) => T.c[(k.i + o) % T.n] * Math.sign(k.st))); k.flat = k.drift && Math.abs(bend) < 0.007 ? (k.flat || 0) + dt : 0; if (k.drift && k.flat > 0.3) end(s, k)
  // the tail goes out only where the road bends that way: on the straight a hard turn is just a turn
  if (!k.drift && q.drift && !air && !k.spin && v > 17 && Math.abs(k.st) > 0.3 && sharp > 0.012 && k.cut == null) { k.drift = Math.sign(k.st); k.ch = 0; if (k.me) emit(s, 'drift', { x: k.x, y: k.y }) }
  const hold = HOLD * (F.hold || 1) * tyre * (k.boost > 0 ? 1.55 : 1) * (soft === 'ice' ? 0.6 : soft === 'off' ? 0.8 : 1), slide = SLIDE * (F.hold || 1) * tyre * (soft === 'ice' ? 0.72 : 1), yaw = k.drift ? k.drift * clamp(bend * k.drift * v * 0.8 + (slide / Math.max(v, 12)) * (0.1 + 0.32 * k.st * k.drift), 0, slide / Math.max(v, 12)) : k.st * Math.min(2.9, hold / Math.max(v, 5)) * low
  if (k.spin > 0) k.a += dt * 15 * Math.min(1, k.spin * 2.4); else k.a += yaw * dt * (air ? 0.3 : 1)
  // coming out of a drift the nose swings back to where the kart is really going
  if (k.rec > 0) { k.rec -= dt; if (!air && !k.spin) k.a += wrap(Math.atan2(k.vy, k.vx) - k.a) * Math.min(1, dt * 10) }
  // a hand that rests lets the nose settle along the road, as a real wheel turns back by itself
  if (k.me && !k.drift && !air && !k.spin && Math.abs(q.steer) < 0.3 && k.cut == null && g !== 'off') { const d = wrap(T.a[(k.i + 3) % T.n] - k.a); if (Math.abs(d) < 0.6) k.a += d * Math.min(1, dt * EASE * (1 - Math.abs(q.steer) / 0.3)) }
  // sideways: the tyres pull the movement round to where the nose points; part of that swing is kept as speed
  if (!air) { const grip = (k.spin > 0 ? 2 : k.drift ? 4.4 : 8.5) * (F.slide || 1) * (soft === 'ice' ? 0.28 : soft === 'off' ? 0.6 : 1), r1 = r * Math.exp(-grip * dt); f += Math.sign(f || 1) * (Math.hypot(f, r) - Math.hypot(f, r1)) * (k.drift ? 0.86 : 0.55); r = r1 }
  const c1 = Math.cos(k.a), n1 = Math.sin(k.a), ca = air || k.spin > 0 ? [c, n] : [c1, n1]; if (air || k.spin > 0) { k.vx = f * c - r * n; k.vy = f * n + r * c } else { const da = wrap(k.a - Math.atan2(n, c)), r2 = r - f * Math.sin(da), f2 = f * Math.cos(da); k.vx = f2 * ca[0] - r2 * ca[1]; k.vy = f2 * ca[1] + r2 * ca[0]; r = r2 } k.slip = Math.atan2(-k.vx * n1 + k.vy * c1, Math.max(4, k.vx * c1 + k.vy * n1)); k.v = Math.hypot(k.vx, k.vy)
  if (k.drift) { const t0 = tierOf(k.ch); k.ch += dt * (0.55 + 0.55 * Math.max(0, k.st * k.drift)) * (k.me ? 1 + 0.25 * has(s, 'drift') : 1); const t1 = tierOf(k.ch); if (k.me && t1 > t0) { if (t1 === 3) s.maxed++; emit(s, 'charge', { n: t1, x: k.x, y: k.y }) } }
  k.x += k.vx * dt; k.y += k.vy * dt
  if (air) { k.vz -= 34 * dt; k.z += k.vz * dt; if (k.z <= 0) { k.z = 0; k.vz = 0; const i9 = place(T, k); k.i = i9.i; k.off = i9.off; if (under(s, T, k) === 'air') { fall(s, k); return } const off = Math.abs(wrap(Math.atan2(k.vy, k.vx) - k.a)); if (off < 0.26 + 0.12 * (k.me ? has(s, 'spring') : 0)) { if (k.me) { s.cleans++; s.score += Math.round(50 * (1 + 0.25 * has(s, 'prize'))) } boost(s, k, 0.5 + 0.25 * (k.me ? has(s, 'spring') : 0), 'land') } else if (k.me) emit(s, 'land', { x: k.x, y: k.y }) } }
  // where it is now
  const was = k.i, p = place(T, k); k.i = p.i; k.off = p.off; if (p.cut != null && k.cut == null && k.me) emit(s, 'cut', { x: k.x, y: k.y }); if (k.cut != null && p.cut == null && k.me && Math.abs(p.i - T.cut.b) < 12) { s.cuts++; emit(s, 'cutdone', { x: k.x, y: k.y }) } k.cut = p.cut
  if (was > T.n * 0.75 && k.i < T.n * 0.25) lap(s, T, k); else if (was < T.n * 0.25 && k.i > T.n * 0.75) k.lap--
  if (k.cut != null && k.z <= 0 && T.cut.br && k.cut > T.cut.br[0] && k.cut < T.cut.br[1] && s.t - s.fallT > 14) { s.fallT = s.t; emit(s, 'crack', { x: k.x, y: k.y }) }
  if (k.z <= 0 && !k.lost && under(s, T, k) === 'air') { fall(s, k); return }
  // the edge: a hedge to bump into, or nothing at all
  const lim = k.cut != null ? T.cut.half + 2 : T.wall; if (Math.abs(k.off) > lim && k.z <= 0) { if ((T.edge === 'fall' && !(k.cut == null && Math.sign(k.off) === -Math.sign(T.c[k.i]) && Math.abs(T.c[k.i]) > BEND)) || (k.cut != null && T.cut.br && k.cut > T.cut.br[0] && k.cut < T.cut.br[1])) { fall(s, k); return } const a = k.cut != null ? T.cut.an[k.cut] : T.a[k.i], nx = -Math.sin(a), ny = Math.cos(a), si = Math.sign(k.off), over = Math.abs(k.off) - lim, vn = (k.vx * nx + k.vy * ny) * si; if (k.cut == null || Math.abs(k.off) < lim + 3) { k.x -= nx * si * over; k.y -= ny * si * over } if (vn > 0) { k.vx -= nx * si * vn * 1.35; k.vy -= ny * si * vn * 1.35; if (vn > 7) { k.vx *= 0.8; k.vy *= 0.8; if (k.drift) { k.drift = 0; k.ch = 0 } if (k.me) emit(s, 'wall', { x: k.x + nx * si * R, y: k.y + ny * si * R, v: vn }) } k.a += wrap(a + (Math.cos(k.a - a) < 0 ? Math.PI : 0) - k.a) * 0.12 } k.off = lim * si }
  // things on the road
  if (k.z <= 0.5) { for (const p of T.pads) if (Math.abs(p.i - k.i) < 4 && Math.hypot(p.x - k.x, p.y - k.y) < 4.4 && k.boost < 0.5) boost(s, k, 0.85, 'pad'); for (const p of T.jumps) if (k.z <= 0 && Math.abs(p.i - k.i) < 3 && k.cut == null && Math.abs(k.off) < HALF && k.v > 12 && (p.x - k.x) * Math.cos(p.a) + (p.y - k.y) * Math.sin(p.a) < 1) { if (k.drift) end(s, k); k.vz = 7.4 + k.v * 0.1; k.z = 0.01; if (k.me) emit(s, 'jump', { x: k.x, y: k.y }) } }
  const reach = 2.8 + (k.me ? 2.6 * has(s, 'magnet') : 0); if (k.me && k.z < 3) for (let i = 0; i < T.coins.length; i++) { const c = T.coins[i]; if (!s.cn[i] && Math.abs(c.x - k.x) < reach && Math.abs(c.y - k.y) < reach) coin(s, k, i, c) }
  for (let i = 0; i < T.boxes.length; i++) { const b = T.boxes[i]; if (!s.bx[i] && k.z < 3 && Math.abs(b.x - k.x) < 3.1 && Math.abs(b.y - k.y) < 3.1) { s.bx[i] = s.t + 5; if (k.me) emit(s, 'box', { x: b.x, y: b.y }); if (!k.item) { k.item = drawItem(s, k); k.hold = between(s, 0.6, 3); if (k.me) emit(s, 'item', { it: k.item }) } } }
  for (const o of s.drops) if (k.z <= 0 && !(o.by === k.j && s.t - o.t < 0.8) && Math.hypot(o.x - k.x, o.y - k.y) < 3.2 && k.safe <= 0) { o.gone = true; hurt(s, k, 'slime') } if (s.drops.some((o) => o.gone)) s.drops = s.drops.filter((o) => !o.gone)
}
/** the tail comes back in: what was saved up is let go */
function end(s, k) { const t = tierOf(k.ch); k.drift = 0; k.rec = 0.24; k.ch = 0; if (t) { boost(s, k, [0, 0.55, 0.95, 1.5][t], 'drift'); if (k.me) s.score += Math.round([0, 20, 50, 100][t] * (1 + 0.25 * has(s, 'prize'))) } }
/** those behind get what helps them catch up */
function drawItem(s, k) { return pick(s, k.rank <= 2 ? ['shield', 'slime', 'slime', 'turbo'] : k.rank <= 4 ? ['turbo', 'spark', 'slime', 'shield'] : ['turbo', 'turbo', 'spark']) }
function use(s, k) { const w = k.item; if (!w || k.lost || k.spin > 0) return; k.item = null; if (k.me) emit(s, 'use', { it: w, x: k.x, y: k.y }); if (w === 'turbo') boost(s, k, 1.1, 'item'); else if (w === 'shield') k.sh = Math.min(3, k.sh + 1); else if (w === 'slime') s.drops.push({ id: s.id++, x: k.x - Math.cos(k.a) * 4.5, y: k.y - Math.sin(k.a) * 4.5, by: k.j, t: s.t }); else { const t = s.ks.find((o) => o.rank === k.rank - 1 && !o.end); s.shots.push({ id: s.id++, x: k.x, y: k.y, by: k.j, to: t ? t.j : -1, a: k.a, t: 0 }); if (t?.me) emit(s, 'aimed') } }
function lap(s, T, k) {
  k.lap++; if (k.lap === 1) { k.from = s.clock; return } const t = s.clock - k.from; k.from = s.clock; if (!k.best || t < k.best) k.best = t; if (k.me) { s.lapBest = s.lapBest ? Math.min(s.lapBest, t) : t; s.guard = Math.max(s.guard, has(s, 'guard')) }
  if (k.lap > s.laps) { k.end = s.clock; s.fin++; if (k.me) finish(s); else emit(s, 'rival', { m: k.m, n: s.fin }) } else if (k.me) emit(s, 'lap', { n: k.lap, last: k.lap === s.laps, t })
}
function finish(s) { const k = me(s); rankAll(s); s.done = { t: 0, rank: k.rank }; const pts = [500, 350, 250, 100, 50, 0][k.rank - 1]; s.score += Math.round(pts * (1 + 0.25 * has(s, 'prize'))); if (k.rank === 1) s.wins++; emit(s, 'finish', { rank: k.rank, t: s.clock }) }

/** every rival drives in his own way (28 Dec 2026), by his place on the grid. w = weight in a bump, eye/pow = added to what the race gives him, sx sy = the shape of his kart */
export const DRIVER = [null,
  { id: 'ram', th: 'นักชน', d: 'หนัก ชอบเบียดคุณออกนอกทาง', w: 1.7, eye: 0, pow: 0, sx: 1.2, sy: 1.02 }, { id: 'wall', th: 'จอมขวาง', d: 'อยู่หน้าเมื่อไหร่ขวางทางคุณ', w: 1.25, eye: 0, pow: 0, sx: 1.12, sy: 0.92 },
  { id: 'dash', th: 'สายพุ่ง', d: 'ทางตรงเร็วมาก เข้าโค้งไม่เก่ง', w: 0.9, eye: -0.22, pow: 0.035, sx: 0.84, sy: 1.16 }, { id: 'trick', th: 'จอมป่วน', d: 'เก็บไอเทมไว้ปล่อยใส่คนข้างหลัง', w: 0.95, eye: 0, pow: -0.01, sx: 0.98, sy: 0.96 },
  { id: 'ace', th: 'เจ้าโค้ง', d: 'ดริฟต์ทุกโค้ง ต้องแซงบนทางตรง', w: 1, eye: 0.12, pow: -0.02, sx: 0.94, sy: 1.06 }]
/** what he wants with the hero just now: a line to drive on, or nothing */
function mood(s, T, k, dt) {
  const D = DRIVER[k.j], P = me(s); k.moodT = Math.max(0, (k.moodT ?? 5) - dt); const was = k.want; k.want = null; if (!D || P.lost || P.cut != null || k.cut != null || k.end || s.done || !k.lap || k.spin > 0) return; const gap = (far(s, k) - far(s, P)) * T.step
  if (D.id === 'ram') { if (k.ramT > 0) { k.ramT -= dt; if (Math.abs(gap) < 15) k.want = clamp(P.off, -HALF + 1, HALF - 1); if (k.ramT <= 0) k.moodT = 4.5 } else if (!k.moodT && Math.abs(gap) < 9 && Math.abs(P.off - k.off) > 1.5) { k.ramT = 1.5; emit(s, 'mood', { j: k.j, w: 'ram', x: k.x, y: k.y }) } }
  if (D.id === 'wall' && gap > 3 && gap < 20) { k.want = clamp(P.off, -HALF + 1.6, HALF - 1.6); k.wallT = (k.wallT || 0) + dt; if (k.wallT > 2.6) { k.wallT = -2.2 } if (k.wallT < 0) k.want = null; else if (was == null && !k.moodT) { k.moodT = 7; emit(s, 'mood', { j: k.j, w: 'wall', x: k.x, y: k.y }) } }
}
/** where a driver looks and what he does with it; eye 0…1 = how well he reads the bend */
function think(s, T, k) {
  const cut = k.cut != null, ahead = Math.round((8 + (k.v || 0) * 0.36) / T.step); let tx, ty; if (cut) { const i = Math.min(T.cut.n - 1, k.cut + Math.round((6 + k.v * 0.26) / 2)); tx = T.cut.x[i]; ty = T.cut.y[i] } else { const i = (k.i + ahead) % T.n; let c = 0; for (let j = 0; j < 8; j++) c += T.c[(k.i + ahead + j * 2) % T.n]; const lane = k.want ?? clamp((c / 8) * 150 * k.eye + k.lane * (1 - Math.min(1, Math.abs(c) * 6)), -HALF + 2.2, HALF - 2.2); tx = T.x[i] - Math.sin(T.a[i]) * lane; ty = T.y[i] + Math.cos(T.a[i]) * lane }
  const d = wrap(Math.atan2(ty - k.y, tx - k.x) - Math.atan2(k.vy * 0.5 + Math.sin(k.a) * 6, k.vx * 0.5 + Math.cos(k.a) * 6)); let steer = clamp(d * 3.1, -1, 1); for (const o of s.drops) { const dx = (o.x - k.x) * Math.cos(k.a) + (o.y - k.y) * Math.sin(k.a), dy = -(o.x - k.x) * Math.sin(k.a) + (o.y - k.y) * Math.cos(k.a); if (dx > 0 && dx < 16 && Math.abs(dy) < 3) steer = clamp(steer - Math.sign(dy || 1) * 0.6 * k.eye, -1, 1) }
  let m = 0, t = 0; for (let j = 2; j < Math.round((k.v || 0) * 0.62 / T.step) + 4; j++) { const c = Math.abs(T.c[(k.i + j) % T.n]); if (c > m) { m = c; t = T.c[(k.i + j) % T.n] } } const F = FEEL[T.map] || {}, mat = T.mats.find((q) => k.i + 6 >= q.a && k.i <= q.b)?.k, lim = Math.sqrt((HOLD * (F.hold || 1) * (mat === 'ice' ? 0.6 : 1)) / Math.max(0.004, m)), want = !cut && k.eye > 0.62 && m > 0.03 && Math.sign(t) === Math.sign(steer) && Math.abs(steer) > 0.35; return { steer, drift: k.drift ? m > 0.018 && Math.sign(t) === k.drift : want && k.v > 20, brake: k.v > lim * (k.drift ? 1.4 : 1.12) + (1 - k.eye) * 3 && k.boost <= 0 }
}
/** the trickster waits for the hero: close behind for slime, just ahead for a spark */
const trap = (s, T, k) => { const g = (far(s, k) - far(s, me(s))) * T.step; return k.item === 'slime' ? g > 2 && g < 26 : me(s).rank === k.rank - 1 }
export function step(s, dt = DT) {
  if (s.over || s.phase !== 'play') return
  if (s.need) { s.need = false; offerNow(s, BOONS); return }
  s.t += dt; const T = trackOf(s.track), P = me(s), q = s.in
  // the lights: a finger laid down in the last moment before GO is a rocket start, too early costs nothing
  if (s.count > 0) { const c0 = Math.ceil(s.count); s.count -= dt; if (q.hold && !s.held0) s.rush = s.count; s.held0 = q.hold; const c1 = Math.ceil(s.count); if (c1 !== c0 && c1 <= 3 && c1 > 0) emit(s, 'light', { n: c1 }); if (s.count <= 0) { s.count = 0; emit(s, 'go'); if (has(s, 'start') || (s.rush > 0 && s.rush < 0.75)) { P.vx = Math.cos(P.a) * 20; P.vy = Math.sin(P.a) * 20; s.rocket = (s.rocket || 0) + 1; boost(s, P, 0.9, 'start') } for (const k of s.ks) if (!k.me && rnd(s) < 0.2 + k.eye * 0.3) k.boost = 0.6 } return }
  s.clock += dt; for (let i = 0; i < s.bx.length; i++) if (s.bx[i] && s.bx[i] < s.t) s.bx[i] = 0; for (let i = 0; i < s.cn.length; i++) if (s.cn[i] && s.cn[i] < s.t) s.cn[i] = 0
  for (const k of s.ks) {
    if (k.end && !k.me) { k.i = (k.i + 1) % T.n; k.end = k.end; k.away = (k.away || 0) + dt; drive(s, T, k, { ...think(s, T, k), brake: k.v > 16 }, dt); continue } if (k.me) { if (s.done) { drive(s, T, k, { ...think(s, T, k), drift: false, brake: k.v > 18 }, dt) } else { drive(s, T, k, q, dt); if (q.use && !s.used) use(s, k); s.used = q.use } continue }
    // the others hold back a little far in front of him and hurry a little far behind him, so there is always somebody to race
    const gap = (far(s, k) - far(s, P)) * T.step; k.rub = clamp(-gap * 0.03, -2.4, 2.1) * (k.lap ? 1 : 0); mood(s, T, k, dt); drive(s, T, k, think(s, T, k), dt); if (k.item) { k.hold -= dt; if (k.hold <= 0 && !(DRIVER[k.j].id === 'trick' && ['slime', 'spark'].includes(k.item) && k.hold > -12 && !trap(s, T, k)) && (k.item !== 'slime' || s.ks.some((o) => o !== k && o.rank === k.rank + 1 && (far(s, k) - far(s, o)) * T.step < 40)) && (k.item !== 'spark' || k.rank > 1)) use(s, k) }
  }
  // bodies: they push each other by weight and speed
  for (let a = 0; a < N_KART; a++) for (let b = a + 1; b < N_KART; b++) { const A = s.ks[a], B = s.ks[b]; if (A.lost || B.lost || Math.abs(A.z - B.z) > 1.6) continue; const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 0.01; if (d > R * 2) continue; const nx = dx / d, ny = dy / d, o = (R * 2 - d) / 2, wa = (A.boost > 0 ? 1.4 : 1) * (DRIVER[A.j]?.w || 1), wb = (B.boost > 0 ? 1.4 : 1) * (DRIVER[B.j]?.w || 1), rv = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny; A.x -= nx * o; A.y -= ny * o; B.x += nx * o; B.y += ny * o; if (rv < 0) { const im = (-1.45 * rv) / (1 / wa + 1 / wb); A.vx -= (im / wa) * nx; A.vy -= (im / wa) * ny; B.vx += (im / wb) * nx; B.vy += (im / wb) * ny; if (A.me && rv < -3) emit(s, 'bump', { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, v: -rv }) } if (A.me && A.boost > 0 && has(s, 'comet')) hurt(s, B, 'comet') }
  // right behind another kart the wind is gone: after a moment it pulls him along
  { const t = s.ks.find((o) => { if (o.me || o.lost) return false; const dx = o.x - P.x, dy = o.y - P.y, f = dx * Math.cos(P.a) + dy * Math.sin(P.a), r = -dx * Math.sin(P.a) + dy * Math.cos(P.a); return f > 4 && f < 19 && Math.abs(r) < 2.6 }); if (t && P.v > 20 && P.boost <= 0 && !P.drift) { P.draft += dt; if (P.draft > 0.9) { P.draft = 0; boost(s, P, 0.8, 'draft') } } else P.draft = Math.max(0, P.draft - dt * 2) }
  for (const o of s.shots) { o.t += dt; const t = s.ks[o.to]; if (t && !t.lost) { const w = Math.atan2(t.y - o.y, t.x - o.x); o.a += clamp(wrap(w - o.a), -5 * dt, 5 * dt); if (Math.hypot(t.x - o.x, t.y - o.y) < 3.4) { o.gone = true; hurt(s, t, 'spark') } } o.x += Math.cos(o.a) * 58 * dt; o.y += Math.sin(o.a) * 58 * dt; if (o.t > 2.6) o.gone = true } if (s.shots.some((o) => o.gone)) s.shots = s.shots.filter((o) => !o.gone); if (s.drops.length > 14) s.drops.shift()
  const r0 = s.rank; rankAll(s); if (s.rank !== r0 && !s.done && s.clock > 1.5) emit(s, 'rank', { n: s.rank, up: s.rank < r0 })
  s.crates = s.rank <= PODIUM ? 3 : 1
  if (s.done) { s.done.t += dt; if (s.done.t > 2.4) { if (s.goal) { s.won = s.done.rank <= PODIUM; s.over = true; emit(s, s.won ? 'won' : 'over') } else if (s.done.rank > PODIUM) { s.over = true; emit(s, 'over') } else grid(s) } }
  else if (s.fin >= N_KART - 1 && s.clock - Math.max(...s.ks.map((k) => k.end)) > 9) { P.end = s.clock; s.fin++; finish(s) }
}
/** a plain driver for tests: skill 0…1 = how well he reads the road and how steady his finger is */
export function bot(s, skill = 1) {
  if (s.phase === 'pick') return; const k = me(s), T = trackOf(s.track), q = s.in; if (s.count > 0) { q.hold = s.count < 0.3 + (1 - skill) * 2; return } if (rnd(s) > 0.35 + skill * 0.6) return
  k.eye = 0.35 + skill * 0.6; const w = think(s, T, k); q.steer = clamp(w.steer + (rnd(s) - 0.5) * (1 - skill) * 1.6, -1, 1); q.drift = skill > 0.45 && w.drift; q.brake = skill > 0.3 && w.brake; q.use = !!k.item && rnd(s) < 0.03
}
