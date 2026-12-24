/**
 * ป้อมกันเมือง — foes walk a winding road to the gate. Call a tower (a random kind on a free place), drag one onto its twin to melt both
 * into a stronger one, tap the road to throw a meteor. Waves never stop; every third one a gift out of three. Ends when the gate falls.
 */
import { DT, seedOf, rnd, int, pick, emit } from './kit.js'

export const W = 100, H = 142
export const ROAD = [[-6, 14], [89, 14], [89, 48], [11, 48], [11, 82], [89, 82], [89, 114], [50, 114], [50, 130]]
export const SPOTS = [31, 65, 98].flatMap((y, r) => [0, 1, 2, 3, 4].map((i) => ({ x: (r === 1 ? 27 : 13) + i * 15.2, y })))
const SEG = ROAD.slice(1).map((p, i) => ({ a: ROAD[i], b: p, l: Math.hypot(p[0] - ROAD[i][0], p[1] - ROAD[i][1]) })); export const LONG = SEG.reduce((a, q) => a + q.l, 0)
export function at(d) { let q = Math.max(0, d); for (const e of SEG) { if (q <= e.l) return [e.a[0] + ((e.b[0] - e.a[0]) * q) / e.l, e.a[1] + ((e.b[1] - e.a[1]) * q) / e.l]; q -= e.l } return ROAD[ROAD.length - 1] }
export const KIND = {
  bow: { th: 'ธนู', c: '#fde68a', dmg: 10, cd: 0.62, r: 32 }, fire: { th: 'เตาไฟ', c: '#fb923c', dmg: 13, cd: 1.5, r: 26, splash: 13 }, ice: { th: 'น้ำแข็ง', c: '#7dd3fc', dmg: 6, cd: 1, r: 27, slow: 0.45 }, bolt: { th: 'สายฟ้า', c: '#c4b5fd', dmg: 12, cd: 1.35, r: 30, chain: 3 }, spore: { th: 'เห็ดพิษ', c: '#86efac', dmg: 5, cd: 1.1, r: 25, dot: 9 }, drum: { th: 'กลองศึก', c: '#f9a8d4', dmg: 0, cd: 9, r: 18, aura: 0.3 },
}
export const TOP = 7
export const BOONS = {
  bow: { th: 'ธนูทะลวง', d: 'ธนูแรงขึ้น 40%', e: '🏹', max: 4 }, fire: { th: 'ไฟลามทุ่ง', d: 'เตาไฟแรงและกว้างขึ้น 30%', e: '🔥', max: 4 }, ice: { th: 'หนาวจัด', d: 'น้ำแข็งแรงขึ้น 40% และช้านานขึ้น', e: '🧊', max: 4 }, bolt: { th: 'ฟ้าหลายสาย', d: 'สายฟ้าแรงขึ้น 25% เด้งเพิ่ม 1 ตัว', e: '⚡', max: 4 }, spore: { th: 'พิษเข้มข้น', d: 'พิษแรงขึ้น 45%', e: '🍄', max: 4 }, drum: { th: 'กลองใหญ่', d: 'กลองเร่งป้อมข้าง ๆ แรงขึ้น', e: '🔔', max: 3 },
  coin: { th: 'คลังเมือง', d: 'เหรียญจากศัตรู +20%', e: '🪙', max: 5 }, wall: { th: 'ซ่อมประตู', d: 'ประตูเมือง +4', e: '🏰' }, star: { th: 'ดาวตกถี่', d: 'ดาวตกชาร์จไวขึ้น 30% และแรงขึ้น', e: '☄️', max: 4 }, reach: { th: 'หอสูง', d: 'ทุกป้อมยิงไกลขึ้น 10%', e: 'rl_glasses', max: 3 }, twin: { th: 'ช่างฝีมือ', d: 'รวมป้อมแล้ว มีโอกาส 20% ข้ามไป 2 ขั้น', e: '🔨', max: 3 },
}
const LANDS = ['meadow', 'forest', 'desert', 'snow', 'volcano', 'shadow']
export const landOf = (w) => LANDS[Math.floor(Math.max(0, w - 1) / 6) % LANDS.length]
const has = (s, k) => s.boons[k] || 0
export const cost = (s) => 10 + s.bought * 2
export const dmgOf = (s, t) => KIND[t.k].dmg * 2.45 ** (t.l - 1) * (1 + ({ bow: 0.4, fire: 0.3, ice: 0.4, bolt: 0.25, spore: 0.45 }[t.k] || 0) * has(s, t.k))
export const reachOf = (s, t) => (KIND[t.k].r + (t.l - 1) * 1.5) * (1 + 0.1 * has(s, 'reach'))

/** opt.waves: hold that many (an activity) · opt.hard 0..3 */
export function init(seed, opt = {}) { const s = { goal: opt.waves || 0, up: opt.waves ? 15 + (opt.hard || 0) * 2 : 0, rs: seedOf(seed), t: 0, ev: [], wave: 0, gap: 1.2, gate: 10, max: 10, coin: opt.waves ? 62 + (opt.hard || 0) * 12 : 32, bought: 0, tows: [], foes: [], shots: [], queue: [], mana: 2, score: 0, kills: 0, boons: {}, offer: null, phase: 'play', over: false, id: 1 }; put(s, 'bow', 7); put(s, 'bow', 6); return s }
const put = (s, k, spot, l = 1) => { const t = { id: s.id++, k, l, spot, cd: 0.2, born: s.t }; s.tows.push(t); return t }
export const freeSpots = (s) => SPOTS.map((_, i) => i).filter((i) => !s.tows.some((t) => t.spot === i))
export function call(s) { const f = freeSpots(s), c = cost(s); if (s.phase !== 'play' || s.over || !f.length || s.coin < c) return null; s.coin -= c; s.bought++; const t = put(s, pick(s, Object.keys(KIND)), pick(s, f)); emit(s, 'call', { x: SPOTS[t.spot].x, y: SPOTS[t.spot].y, t: t.k }); return t }
/** drop a tower on a place: a twin melts, another one changes places, a free one takes it */
export function move(s, id, spot) {
  const t = s.tows.find((q) => q.id === id); if (!t || spot < 0 || t.spot === spot) return null; const o = s.tows.find((q) => q.spot === spot), P = SPOTS[spot]
  if (o && o.k === t.k && o.l === t.l && t.l < TOP) { s.tows = s.tows.filter((q) => q !== t); o.l = Math.min(TOP, o.l + (rnd(s) < 0.2 * has(s, 'twin') ? 2 : 1)); o.cd = 0; o.born = s.t; emit(s, 'merge', { x: P.x, y: P.y, l: o.l, t: o.k }); return 'merge' }
  if (o) o.spot = t.spot; t.spot = spot; emit(s, 'move', { x: P.x, y: P.y }); return 'move'
}
export function meteor(s, x, y) { if (s.phase !== 'play' || s.over || s.mana < 1) return false; s.mana--; s.shots.push({ k: 'meteor', x, y, t: 0, d: 0.42, n: 26 * grow(Math.max(1, s.wave + s.up)) * (1 + 0.35 * has(s, 'star')) }); emit(s, 'cast', { x, y }); return true }
const grow = (w) => 1.17 ** (w - 1) * (1 + w * 0.03)
function wave(s) {
  s.wave++; const w = s.wave, boss = s.goal ? w === s.goal : w % 6 === 0, k = grow(w + s.up) * (s.goal && boss ? 0.42 : 1), add = (t, n, hp, v, sp, o = {}) => { for (let i = 0; i < n; i++) s.queue.push({ t, hp: Math.round(hp * k), v, at: s.t + 0.6 + i * sp + (o.late || 0), coin: 3, bite: 1, r: 3.6, ...o }) }, r = rnd(s)
  if (boss) { add('boss', 1, 620, 6.6, 0, { bite: 4, coin: 25, r: 7 }); add('small', 5, 34, 11, 0.8, { late: 2 }) } else if (w > 2 && r < 0.3) add('fast', 6 + Math.floor(w * 0.5), 22, 19, 0.5, { r: 3.2 }); else if (w > 3 && r < 0.58) { add('tank', 2 + Math.floor(w / 5), 125, 7.5, 2, { coin: 5, r: 5 }); add('small', 4, 34, 11, 0.8, { late: 1.5 }) } else add('small', 6 + Math.floor(w * 0.6), 34, 11, 0.85); if (w > 8 && w % 2) add('fast', 4, 22, 19, 0.6, { late: 4, r: 3.2 })
  s.gap = boss ? 20 : 13; emit(s, 'wave', { n: w, boss, land: landOf(w) })
}
function hit(s, f, n, c) { if (f.hp <= 0) return; f.hp -= n; f.flash = 0.09; emit(s, 'hit', { x: f.x, y: f.y, n: Math.round(n), c, id: f.id }); if (f.hp <= 0) { f.hp = 0; s.kills++; const g = Math.round(f.coin * (1 + 0.2 * has(s, 'coin'))); s.coin += g; s.score += Math.round(10 * s.wave * (f.t === 'boss' ? 12 : f.t === 'tank' ? 3 : 1)); emit(s, 'kill', { x: f.x, y: f.y, t: f.t, g }) } }
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; s.boons[k] = has(s, k) + 1; if (k === 'wall') { s.gate += 4; s.max = Math.max(s.max, s.gate) } s.offer = null; s.phase = 'play'; emit(s, 'boon', { b: k }) }
export function step(s, dt = DT) {
  if (s.over || s.phase === 'pick') return
  s.t += dt; s.mana = Math.min(3, s.mana + (dt / 8) * (1 + 0.3 * has(s, 'star'))); s.gap -= dt
  if (s.goal && s.wave >= s.goal && !s.queue.length && !s.foes.length) { s.won = true; s.over = true; emit(s, 'won'); return }
  if (s.goal && s.wave >= s.goal) s.gap = 5
  if (s.gap <= 0 || (s.wave && !s.queue.length && !s.foes.length && s.gap > 1.4)) { if (s.wave && s.wave % 3 === 0 && s.given !== s.wave) { /* a slow enemy still on the road does not cost him the gift */ s.given = s.wave; const own = new Set(s.tows.map((t) => t.k)), l = Object.keys(BOONS).filter((k) => has(s, k) < (BOONS[k].max || 99) && (!KIND[k] || own.has(k))); s.offer = []; while (s.offer.length < 3 && l.length) s.offer.push(l.splice(int(s, l.length), 1)[0]); s.phase = 'pick'; emit(s, 'pick'); return } if (s.gap <= 0) { wave(s); s.coin += 4 + Math.floor(s.wave / 2) } else s.gap = 1.4 }
  for (const q of s.queue) if (s.t >= q.at) { q.in = true; s.foes.push({ id: s.id++, ...q, max: q.hp, d: 0, x: -6, y: 14, slow: 0, dot: 0, flash: 0 }) } if (s.queue.some((q) => q.in)) s.queue = s.queue.filter((q) => !q.in)
  for (const f of s.foes) {
    f.flash = Math.max(0, f.flash - dt); f.slow = Math.max(0, f.slow - dt); if (f.dot > 0) { f.hp -= f.dn * dt; f.dot -= dt; if (f.hp <= 0) { f.hp = 0.01; hit(s, f, 1, '#86efac') } }
    f.d += f.v * (f.slow > 0 ? 1 - f.sl : 1) * dt; [f.x, f.y] = at(f.d); if (f.d >= LONG && f.hp > 0) { f.hp = 0; f.gone = true; s.gate = Math.max(0, s.gate - f.bite); emit(s, 'leak', { x: f.x, y: f.y, n: f.bite }); if (s.gate <= 0) { s.over = true; emit(s, 'over') } }
  }
  for (const t of s.tows) {
    const K = KIND[t.k], P = SPOTS[t.spot]; if (t.k === 'drum') continue; let sp = 1; for (const q of s.tows) if (q.k === 'drum' && Math.hypot(SPOTS[q.spot].x - P.x, SPOTS[q.spot].y - P.y) < 17) sp += K.dmg ? (0.22 + 0.1 * q.l) * (1 + 0.4 * has(s, 'drum')) : 0
    t.cd -= dt * sp; if (t.cd > 0) continue; const R = reachOf(s, t); let f = null; for (const q of s.foes) if (q.hp > 0 && Math.hypot(q.x - P.x, q.y - P.y) < R + q.r && (!f || q.d > f.d)) f = q; if (!f) { t.cd = 0.05; continue } t.cd = K.cd; t.shot = s.t; const n = dmgOf(s, t)
    if (t.k === 'bolt') { const l = [f], m = K.chain + has(s, 'bolt') + (t.l > 3 ? 1 : 0); while (l.length < m) { const a = l[l.length - 1], b = s.foes.filter((q) => q.hp > 0 && !l.includes(q) && Math.hypot(q.x - a.x, q.y - a.y) < 22).sort((x, y) => Math.hypot(x.x - a.x, x.y - a.y) - Math.hypot(y.x - a.x, y.y - a.y))[0]; if (!b) break; l.push(b) } emit(s, 'zap', { p: [[P.x, P.y - 5], ...l.map((q) => [q.x, q.y])] }); l.forEach((q, i) => hit(s, q, n * 0.85 ** i, K.c)) }
    else { s.shots.push({ k: t.k, x: P.x, y: P.y - 5, f: f.id, tx: f.x, ty: f.y, t: 0, d: Math.max(0.09, Math.hypot(f.x - P.x, f.y - P.y) / (t.k === 'bow' ? 150 : 90)), n, l: t.l }); emit(s, 'shoot', { k2: t.k }) }
  }
  for (const b of s.shots) {
    b.t += dt; if (b.t < b.d) continue; b.done = true; if (b.k === 'meteor') { emit(s, 'boom', { x: b.x, y: b.y, r: 17, big: true }); for (const f of s.foes) if (Math.hypot(f.x - b.x, f.y - b.y) < 17 + f.r) hit(s, f, b.n * (f.t === 'boss' ? 1.5 : 1), '#fdba74'); continue }
    const f = s.foes.find((q) => q.id === b.f && q.hp > 0), K = KIND[b.k], x = f ? f.x : b.tx, y = f ? f.y : b.ty; if (b.k === 'fire') { const r = K.splash * (1 + 0.3 * has(s, 'fire') * 0.5); emit(s, 'boom', { x, y, r }); for (const q of s.foes) if (q.hp > 0 && Math.hypot(q.x - x, q.y - y) < r + q.r * 0.5) hit(s, q, b.n, K.c); continue } if (!f) continue; hit(s, f, b.n, K.c); if (b.k === 'ice') { f.slow = 1.4 + 0.5 * has(s, 'ice'); f.sl = Math.min(0.7, K.slow + b.l * 0.03) * (f.t === 'boss' ? 0.5 : 1) } if (b.k === 'spore') { f.dn = Math.max(f.dot > 0 ? f.dn : 0, b.n * 1.7); f.dot = 3 }
  }
  if (s.shots.some((b) => b.done)) s.shots = s.shots.filter((b) => !b.done); if (s.foes.some((f) => f.hp <= 0)) s.foes = s.foes.filter((f) => f.hp > 0)
}
/** a plain governor for tests */
export function bot(s, skill = 1) {
  if (s.phase !== 'play' || rnd(s) > 0.06) return; if (rnd(s) < skill) for (const a of s.tows) { const b = s.tows.find((q) => q !== a && q.k === a.k && q.l === a.l && a.l < TOP); if (b) { move(s, a.id, b.spot); return } } if (freeSpots(s).length) { if (call(s)) return } else if (s.coin >= cost(s) && s.tows.length === SPOTS.length) { const t = [...s.tows].sort((a, b) => a.l - b.l)[0]; void t }
  if (s.mana >= 1 && rnd(s) < skill) { const f = [...s.foes].sort((a, b) => b.d - a.d)[0]; if (f && f.d > LONG * 0.35) { const [x, y] = at(f.d + f.v * 0.42); meteor(s, x, y) } }
}
