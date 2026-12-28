/**
 * มอนบุกเมือง, Town Raid by his own hand (owner 27 Dec 2026: "ทำให้ครบเลย"). The street of his own town, monsters from both ends.
 * Two moves only: go left, go right. A move that finds a foe in reach is a blow, one that does not is a dash. The skill is to read which side comes first, to
 * strike a foe while it lifts its arm (COUNTER) and to run to a house before it burns. His houses, tower, shadows and the guard help while they stand.
 * Big round (28 Dec 2026): a counter in the last golden quarter second is PERFECT, the foe flies down the street and knocks over everybody on its way.
 * Nothing in the real town can burn: this is a picture of it. The guards fight every raid without him as before (farm.defendRaid).
 */
import { DT, seedOf, rnd, between, int, pick, emit, clamp } from './kit.js'
import { outfit, offerNow } from './outfit.js'

export const W = 400, HP = 100, REACH = 42, BELL = 15, BHP = 3, KEYT = 0.95
/** the golden moment before the blow falls (s), how fast and how long the launched one flies, how hard it hits the others */
export const GOLD = 0.27, FLY = { v: 300, t: 0.62, dmg: 1.6 }
export const SPOTS = [118, 282, 48, 352] // the hall stands at 200, his houses to both sides of it
const g = (th, d, e, max, x = {}) => ({ th, d, e, max, ...x })
export const BOONS = {
  edge: g('Sharp Edge', 'ฟันแรงขึ้น', 'sk_slash', 4), reach: g('Long Blade', 'ฟันถึงตัวที่อยู่ไกลขึ้น', 'gv/i_spear', 3), chain: g('Chain Slash', 'ฟันครั้งเดียว โดนตัวถัดไปด้วย', 'gr_weapon1', 3), heart: g('Big Heart', 'HP +25 และเติมให้ทันที', '❤', 3), feet: g('Swift Feet', 'พุ่งไกลและไวขึ้น', '👟', 2),
  thorn: g('Counter Wave', 'สวนกลับแล้วเกิดคลื่นผลักทั้งแถว', 'gv/i_light', 2), bell: g('Loud Bell', 'ระฆังเต็มไวขึ้น', '🔔', 3), archer: g('Roof Archers', 'พลธนูบนหลังคายิงช่วย', 'sk_arrow', 3), mason: g('Mason', 'ซ่อมบ้านทุกหลังให้เต็ม และทนขึ้น', '🧱', 2), rally: g('Rally', 'ยามและเงาหน้าด่านตีไวขึ้น', 'sk_shield', 3),
  storm: g('Storm Bell', 'ตีระฆังแล้วสายฟ้าลงทั้งถนน', '⛈️', 1, { mix: ['bell', 'archer'] }), sweep: g('Whirl Cut', 'คอมโบครบทุก 8 ครั้ง ฟันกวาดสองด้าน', 'ev_blade', 1, { mix: ['reach', 'chain'] }), wall: g('Iron Street', 'บ้านติดไฟช้าลงครึ่งหนึ่ง', '🏰', 1, { mix: ['mason', 'rally'] }),
}
/** what a house does when the bell rings, as long as it stands */
export const HELP = { hall: 'heal', house: 'heal', temple: 'heal', kitchen: 'heal', tower: 'shoot', gym: 'shoot', mine: 'shoot', tavern: 'shoot', market: 'stun', bank: 'stun', library: 'stun', school: 'stun', farm: 'stun' }
export const HELP_TH = { heal: 'เติม HP', shoot: 'ระดมยิง', stun: 'ทำให้มึน' }
/** crowd · quick · brute (many blows, does not flinch) · hopper (jumps to his other side) · shell (only a counter opens it) · slinger (its stone can be hit back) · torch (goes for the houses) */
export const KINDS = [
  { id: 'crowd', hp: 1, v: 30, dmg: 9, r: 9, from: 1, w: 5 }, { id: 'quick', hp: 1, v: 54, dmg: 7, r: 8, from: 2, w: 3 }, { id: 'brute', hp: 4, v: 21, dmg: 17, r: 13, from: 2, w: 1.6 }, { id: 'hopper', hp: 2, v: 34, dmg: 9, r: 9, from: 1, w: 2 },
  { id: 'shell', hp: 2, v: 24, dmg: 12, r: 11, from: 3, w: 1.8 }, { id: 'slinger', hp: 1, v: 26, dmg: 9, r: 9, from: 2, w: 1.7 }, { id: 'torch', hp: 1, v: 33, dmg: 8, r: 9, from: 1, w: 2.6 },
]
const has = (s, k) => s.boons[k] || 0
export const reachOf = (s) => REACH + has(s, 'reach') * 9, power = (s) => (1 + has(s, 'edge') * 0.45) * s.P * (s.combo >= 20 ? 1.4 : s.combo >= 10 ? 1.2 : 1), bellNeed = (s) => BELL - has(s, 'bell') * 3
const dash = (s) => 36 + has(s, 'feet') * 12
const maxB = (s) => BHP + has(s, 'mason')
const gain = (s, k) => { s.boons[k] = has(s, k) + 1; if (k === 'heart') { s.max += 25; s.hp = Math.min(s.max, s.hp + 45) } if (k === 'mason') for (const b of s.blds) b.hp = maxB(s) }
/** opt: { waves, hard 0…1.4, blds: [{ type, lv }], tower 0–3, posts: [{ id, k: 'shadow' | 'guard' }], kit } */
export function init(seed, opt = {}) {
  const s = { rs: seedOf(seed), t: 0, ev: [], over: false, won: false, phase: 'play', x: 200, dir: 1, go: null, cd: 0, inv: 0, hp: HP, max: HP, in: { tap: [], hold: 0, bell: false }, foes: [], stones: [], arrows: [], zones: [], boons: {}, offer: null, id: 1, wave: 0, waves: opt.waves || 3, rest: 0.6, line: [], hard: opt.hard || 0, boss: null, key: null, combo: 0, comboT: 0, best: 0, bell: 0, rung: 0, kills: 0, counters: 0, saved: 0, calmT: 0, tower: opt.tower || 0, shot: 2.4, swept: 0 }
  s.blds = [{ type: 'hall', lv: 1, x: 200 }, ...(opt.blds || []).slice(0, 4).map((b, i) => ({ type: b.type, lv: b.lv || 1, x: SPOTS[i] }))].map((b) => ({ ...b, hp: BHP, fire: 0 }))
  s.posts = (opt.posts || []).slice(0, 3).map((p, i) => ({ ...p, x: [152, 248, 176][i], cd: 1, hit: 0 })); outfit(s, opt, BOONS, gain); s.hp = s.max = s.max + s.kit.life * 15; return s
}
export function choose(s, i) { if (s.phase !== 'pick' || !s.offer?.[i]) return; const k = s.offer[i]; gain(s, k); s.offer = null; s.phase = 'play'; s.rest = 0.9; emit(s, 'boon', { b: k }) }
/** gifts that would do nothing for him are not offered */
export const fits = (s, k) => k !== 'rally' || s.posts.length > 0
const live = (s) => s.foes.filter((f) => f.hp > 0)
function spawn(s, k, side, x = {}) { const K = KINDS[k], hp = K.hp * (k === 0 || k === 1 || k > 4 ? 1 : 1 + s.hard * 0.35); s.foes.push({ id: s.id++, k, p: int(s, 97), x: side < 0 ? -14 : W + 14, hp, max: hp, r: K.r, st: 'walk', t: 0, v: K.v * (1 + s.hard * 0.16) * between(s, 0.92, 1.08), hit: 0, stun: 0, at: -1, y: int(s, 3), ...x }) }
/** one wave: who comes from where and when; it grows and mixes */
function plan(s) {
  s.wave++; const last = s.wave > s.waves; emit(s, last ? 'last' : 'wave', { n: s.wave }); const n = last ? Math.round(7 + s.hard * 6) : Math.round(9 + s.wave * 3 + s.hard * 7), l = KINDS.map((K, i) => i).filter((i) => s.wave >= KINDS[i].from), sum = l.reduce((a, i) => a + KINDS[i].w, 0); let t = 0.3, side = rnd(s) < 0.5 ? -1 : 1
  for (let i = 0; i < n; i++) { let r = rnd(s) * sum, k = l[0]; for (const q of l) { r -= KINDS[q].w; if (r <= 0) { k = q; break } } if (i === 0) k = 0; if (rnd(s) < 0.6) side = -side; s.line.push({ t, k, side }); t += rnd(s) < 0.22 ? 0.12 : between(s, 0.5, 1.02) * (1 - s.hard * 0.3) * (1 - Math.min(0.32, s.wave * 0.06)) }
  if (last) s.line.push({ t: 1.4, boss: true, side: -side })
  s.line.sort((a, b) => a.t - b.t); s.clock = 0
}
function kill(s, f, how, d) { s.kills++; s.bell = Math.min(bellNeed(s), s.bell + 1); if (f.at >= 0 && f.st === 'burn') { s.saved++; emit(s, 'saved', { x: s.blds[f.at].x }) } emit(s, 'die', { x: f.x, kd: f.k, p: f.p, id: f.id, boss: f.boss, how, d }); if (f.boss) { s.won = true; s.over = true; s.key = null; s.zones = []; s.stones = []; for (const q of s.foes) if (q.hp > 0) { q.hp = 0; emit(s, 'die', { x: q.x, kd: q.k, p: q.p, id: q.id, how: 'flee', d: q.x < 200 ? -1 : 1 }) } emit(s, 'won') } }
/** a blow lands on f; d = where it is pushed */
function wound(s, f, n, d, how) {
  if (f.hp <= 0 || f.st === 'fly') return; f.hp -= n * (f.boss && f.stun > 0 ? 2 : 1); f.hit = 0.14; emit(s, 'hit', { x: f.x, id: f.id, n: n * (f.boss && f.stun > 0 ? 2 : 1), how, d, big: f.boss }); if (f.hp <= 0.001) { f.hp = 0; kill(s, f, how, d); return }
  if (f.boss) { f.x += d * 2; return } f.x += d * (f.k === 2 ? 5 : 15); if (f.k !== 2 || how === 'counter') { f.st = 'hurt'; f.t = 0.3; f.at = -1 }
  if (f.k === 3 && how !== 'arrow' && !f.hopped) { f.hopped = true; f.st = 'hop'; f.t = 0.34; f.x0 = f.x; f.x1 = clamp(s.x - d * 30, 6, W - 6); emit(s, 'hop', { x: f.x, id: f.id }) }
}
function harm(s, n, x) { if (s.inv > 0 || s.over) return; s.hp -= n * (1 + s.hard * 0.6); s.inv = 0.7; if (s.combo > 4) emit(s, 'broken', { n: s.combo }); s.combo = 0; emit(s, 'harm', { x }); if (s.hp <= 0) { s.hp = 0; s.over = true; emit(s, 'over', { why: 'hp' }) } }
const count = (s) => { s.combo++; s.comboT = 3; s.best = Math.max(s.best, s.combo); if (s.combo % 10 === 0) emit(s, 'combo', { n: s.combo }) }
/** he goes to side d: the first foe or stone in reach gets the blow */
function act(s, d) {
  s.dir = d; s.cd = 0.13; const R = reachOf(s), st = s.stones.filter((q) => !q.back && Math.sign(q.x - s.x) === d && Math.abs(q.x - s.x) < R * 0.95 && q.y < 34)[0]
  if (st) { st.back = true; st.x0 = st.x; st.t = 0; st.d = 0.3; count(s); s.go = { x0: s.x, x1: s.x + d * 6, t: 0, d: 0.08 }; emit(s, 'back', { x: st.x, y: st.y, d }); return }
  const l = live(s).filter((f) => f.st !== 'hop' && f.st !== 'fly' && (f.x - s.x) * d > -5 && Math.abs(f.x - s.x) - f.r < R).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x)), f = l[0]
  if (!f) { s.go = { x0: s.x, x1: clamp(s.x + d * dash(s), 4, W - 4), t: 0, d: 0.12 }; emit(s, 'dash', { x: s.x, d }); return }
  const to = f.x - d * (f.r + 7); s.go = { x0: s.x, x1: d > 0 ? Math.max(s.x, to) : Math.min(s.x, to), t: 0, d: 0.06 }; s.inv = Math.max(s.inv, 0.1)
  const wind = f.st === 'wind' && !f.boss; if (f.k === 4 && !f.boss && !wind && !(f.stun > 0)) { f.x += d * 5; f.hit = 0.08; emit(s, 'clang', { x: f.x, d }); return }
  const n = power(s); count(s); emit(s, 'strike', { x: f.x, d, n: s.combo, how: wind ? 'counter' : 'cut' }); if (wind) { s.counters++; s.bell = Math.min(bellNeed(s), s.bell + 1); emit(s, 'counter', { x: f.x, d, p: f.t <= GOLD }) }
  if (wind && f.t <= GOLD) { s.perfects = (s.perfects || 0) + 1; f.st = 'fly'; f.t = FLY.t; f.fd = d; f.fn = Math.max(3, n * 3); f.met = 0; f.at = -1; f.stun = 0; f.got = [f.id]; emit(s, 'launch', { x: f.x, d }) } else wound(s, f, wind ? Math.max(2, n * 2) : n, d, wind ? 'counter' : 'cut'); for (const q of l.slice(1, 1 + has(s, 'chain'))) if (Math.abs(q.x - f.x) < 34) wound(s, q, n * 0.8, d, 'chain')
  if (wind && has(s, 'thorn')) { emit(s, 'push', { x: s.x, r: 50 + has(s, 'thorn') * 14 }); for (const q of live(s)) if (q !== f && Math.abs(q.x - s.x) < 50 + has(s, 'thorn') * 14) { if (!q.boss && q.st !== 'fly') { q.x += Math.sign(q.x - s.x) * 24; q.st = 'hurt'; q.t = 0.5; q.at = -1 } wound(s, q, has(s, 'thorn') * 0.6, Math.sign(q.x - s.x) || 1, 'wave') } }
  if (has(s, 'sweep') && s.combo % 8 === 0) { emit(s, 'sweep', { x: s.x }); for (const q of live(s)) if (Math.abs(q.x - s.x) < 62) wound(s, q, n * 1.5, Math.sign(q.x - s.x) || 1, 'chain') }
}
/** the bell: every house that still stands does what it can */
function ring(s) {
  s.bell = 0; s.rung++; emit(s, 'bell'); s.blds.forEach((b, i) => { if (b.hp <= 0) return; const h = HELP[b.type] || 'heal'; emit(s, 'help', { x: b.x, i, h }); if (h === 'heal') s.hp = Math.min(s.max, s.hp + 7 + b.lv * 4); else if (h === 'stun') { for (const f of live(s)) f.stun = Math.min(4, f.stun + (f.boss ? 0.5 : 1.1) + b.lv * 0.35) } else for (const f of live(s).sort((a, c) => Math.abs(a.x - b.x) - Math.abs(c.x - b.x)).slice(0, 2 + b.lv)) { emit(s, 'bolt', { x0: b.x, x: f.x, t: b.type }); wound(s, f, 2 + b.lv * 0.5, Math.sign(f.x - b.x) || 1, 'arrow') } })
  for (const b of s.blds) b.fire = 0; if (has(s, 'storm')) { emit(s, 'storm'); for (const f of live(s)) wound(s, f, 3, Math.sign(f.x - s.x) || 1, 'arrow') } for (const f of live(s)) if (!f.boss) { f.stun = Math.max(f.stun, 0.8); if (f.st === 'burn' || f.st === 'wind') { f.st = 'walk'; f.at = -1 } }
}
const near = (s, x, far, ok = () => true) => { let b = null, d = far; for (const f of s.foes) { if (f.hp <= 0 || f.x < 0 || f.x > W || !ok(f)) continue; const q = Math.abs(f.x - x); if (q < d) { d = q; b = f } } return b }
/** who stands with him: the tower, the archers on the roofs, the shadows and the guard */
function helpers(s) {
  s.shot -= DT; if ((s.tower || has(s, 'archer')) && s.shot <= 0) { const lv = s.tower + has(s, 'archer') * 1.5, from = s.blds.find((b) => b.type === 'tower' && b.hp > 0) || s.blds.find((b) => b.hp > 0), f = from && (near(s, from.x, 400, (q) => q.k === 6 && !q.boss) || near(s, from.x, 400, (q) => Math.abs(q.x - s.x) > 50)); s.shot = 3.7 - Math.min(2.2, lv * 0.42); if (f) { emit(s, 'bolt', { x0: from.x, x: f.x, t: 'tower' }); wound(s, f, 1 + (f.boss ? 0.2 : 0), Math.sign(f.x - from.x) || 1, 'arrow') } }
  for (const p of s.posts) { p.cd -= DT * (1 + has(s, 'rally') * 0.4); p.hit = Math.max(0, p.hit - DT); if (p.cd > 0) continue; const f = near(s, p.x, 26, (q) => q.st !== 'hop' && q.st !== 'fly'); if (!f) continue; p.cd = p.k === 'guard' ? 2.2 : 1.7; p.hit = 0.3; p.dir = Math.sign(f.x - p.x) || 1; emit(s, 'post', { x: p.x, d: p.dir, id: p.id }); if (f.k === 4 && !f.boss) f.stun = Math.max(f.stun, 1.4); else wound(s, f, 1, p.dir, 'arrow') }
}
function foes(s) {
  for (const f of s.foes) {
    if (f.hp <= 0 || s.over) continue; f.hit = Math.max(0, f.hit - DT); if (f.stun > 0 && f.st !== 'fly') { f.stun -= DT; if (!f.boss) continue } if (f.boss) { boss(s, f); continue }
    const dx = s.x - f.x, K = KINDS[f.k]; f.t = Math.max(0, f.t - DT)
    if (f.st === 'fly') {
      f.x += f.fd * FLY.v * DT; f.up = Math.sin((1 - f.t / FLY.t) * 3.14) * 20
      for (const q of s.foes) if (q.hp > 0 && q.st !== 'fly' && !f.got.includes(q.id) && Math.abs(q.x - f.x) < q.r + f.r + 3) { f.got.push(q.id); f.met++; s.bowled = (s.bowled || 0) + 1; count(s); emit(s, 'bowl', { x: q.x, n: f.met }); if (!q.boss) { q.stun = Math.max(q.stun, 0.6); q.at = q.st === 'burn' ? q.at : -1 } wound(s, q, FLY.dmg * power(s), f.fd, 'bowl') }
      if (f.t <= 0 || f.x < -24 || f.x > W + 24) { f.up = 0; f.st = 'hurt'; f.t = 0.5; if (f.met > 2) emit(s, 'strikeall', { x: f.x, n: f.met }); wound(s, f, f.x < -24 || f.x > W + 24 ? 99 : f.fn, f.fd, 'land') } continue }
    if (f.st === 'hop') { const u = 1 - f.t / 0.34; f.x = f.x0 + (f.x1 - f.x0) * u; f.up = Math.sin(u * 3.14) * 34; if (f.t <= 0) { f.st = 'hurt'; f.t = 0.28; f.up = 0 } continue }
    if (f.st === 'hurt' || f.st === 'rest') { if (f.t <= 0) f.st = 'walk'; continue }
    if (f.st === 'wind') { if (f.t <= 0) { f.st = 'rest'; f.t = 0.55; if (f.k === 5) { s.stones.push({ x: f.x, y: 18, x0: f.x, y0: 18, x1: s.x, t: 0, d: 0.95, by: f.id }); emit(s, 'sling', { x: f.x }) } else { emit(s, 'swing', { x: f.x, d: Math.sign(dx) }); if (Math.abs(dx) < f.r + 19) harm(s, K.dmg, f.x) } } continue }
    if (f.st === 'burn') { const b = s.blds[f.at]; if (!b || b.hp <= 0) { f.st = 'walk'; f.at = -1; continue } b.fire = Math.min(1, b.fire + DT / ((has(s, 'wall') ? 5.4 : 2.7) * (1 - s.hard * 0.12))); if (b.fire >= 1) { b.fire = 0; b.hp--; emit(s, b.hp > 0 ? 'burnt' : 'lost', { x: b.x, t: b.type }); if (!s.blds.some((q) => q.hp > 0)) { s.over = true; emit(s, 'over', { why: 'town' }) } } continue }
    f.dir = Math.sign(dx) || 1; const block = s.foes.some((q) => q !== f && q.hp > 0 && !q.boss && q.st !== 'hop' && (q.x - f.x) * f.dir > 0 && Math.abs(q.x - f.x) < 11 && Math.abs(q.x - s.x) < Math.abs(dx)), pace = f.v * DT * (block ? 0.25 : 1)
    if (f.k === 6) { if (f.at < 0 || s.blds[f.at].hp <= 0) { const l = s.blds.map((b, i) => i).filter((i) => s.blds[i].hp > 0); if (!l.length) return; l.sort((a, b) => Math.abs(s.blds[a].x - f.x) - Math.abs(s.blds[b].x - f.x)); f.at = l[Math.min(l.length - 1, rnd(s) < 0.7 ? 0 : 1)] } const q = s.blds[f.at].x + (f.p % 2 ? 9 : -9) - f.x; f.dir = Math.sign(q) || 1; if (Math.abs(q) < 3) { f.st = 'burn'; emit(s, 'torch', { x: f.x, i: f.at }) } else f.x += f.dir * f.v * DT; continue }
    if (f.k === 5 && Math.abs(dx) < 92 && f.x > 8 && f.x < W - 8) { if (Math.abs(dx) < 34) f.x = clamp(f.x - f.dir * f.v * 0.7 * DT, 8, W - 8); if (f.cool > 0) f.cool -= DT; else { f.st = 'wind'; f.t = 0.7; f.cool = 1.7 } continue }
    if (Math.abs(dx) < f.r + 12) { f.st = 'wind'; f.t = (f.k === 2 ? 0.85 : f.k === 4 ? 0.8 : f.k === 1 ? 0.48 : 0.6) * (1 - s.hard * 0.24) * (1 + s.kit.calm); emit(s, 'wind', { x: f.x, id: f.id }) } else f.x += f.dir * pace
  }
  s.foes = s.foes.filter((f) => f.hp > 0)
}
/** the leader: a red place he must leave, a clash of blades (arrows in a row), and its friends */
function boss(s, f) {
  const dx = s.x - f.x; f.t -= DT; if (s.key) return; if (f.stun > 0) return; f.dir = Math.sign(dx) || 1
  if (f.st === 'warn') { if (f.t <= 0) { const z = s.zones.shift(); f.st = 'rest'; f.t = 0.7; if (z) { f.x += clamp(z.x - f.x, -26, 26); const in0 = Math.abs(s.x - z.x) < z.r; emit(s, 'slam', { x: z.x, r: z.r, near: !in0 && Math.abs(s.x - z.x) < z.r + 14 }); if (in0) harm(s, 20, z.x) } } return }
  if (f.st === 'rest') { if (f.t <= 0) f.st = 'walk'; return }
  f.cool -= DT; if (Math.abs(dx) > f.r + 16) f.x += f.dir * f.v * DT
  if (f.cool <= 0 && Math.abs(dx) < 80) { f.n++; f.cool = 2.5 - s.hard * 0.5; const m = f.n % 3; if (m === 2) { const n = 3 + Math.min(2, Math.floor(f.n / 3)) + (s.hard > 0.7 ? 1 : 0); s.key = { l: Array.from({ length: n }, () => (rnd(s) < 0.5 ? -1 : 1)), i: 0, t: KEYT + 0.45 }; emit(s, 'clash', { x: (s.x + f.x) / 2, n }) } else { s.zones.push({ x: s.x, r: 34 + s.hard * 5, t: 0, d: 1.02 - s.hard * 0.14 }); f.st = 'warn'; f.t = 1.02 - s.hard * 0.14; emit(s, 'zone', { x: s.x }) } if (f.n % 4 === 0) { for (let i = 0; i < 3; i++) s.line.push({ t: s.clock + 0.3 + i * 0.5, k: pick(s, [0, 0, 1, 6]), side: i % 2 ? 1 : -1 }) } }
}
function clash(s) {
  const q = s.key, f = s.boss; q.t -= DT; const d = s.in.tap.shift(); if (d) { if (d === q.l[q.i]) { q.i++; q.t = KEYT; count(s); emit(s, 'key', { ok: true, i: q.i }); if (q.i >= q.l.length) { s.key = null; f.stun = 2.6; emit(s, 'broke', { x: f.x }) } } else { s.key = null; emit(s, 'key', { ok: false }); harm(s, 13, f.x); f.cool = 1.6 } } else if (q.t <= 0) { s.key = null; emit(s, 'key', { ok: false }); harm(s, 13, f.x); f.cool = 1.6 }
}
export function step(s) {
  if (s.over || s.phase !== 'play') return; s.t += DT; s.cd = Math.max(0, s.cd - DT); s.inv = Math.max(0, s.inv - DT); s.comboT -= DT; if (s.comboT <= 0 && s.combo) s.combo = 0
  if (s.go) { s.go.t += DT; const u = Math.min(1, s.go.t / s.go.d); s.x = s.go.x0 + (s.go.x1 - s.go.x0) * u; if (u >= 1) s.go = null } else if (s.in.hold && !s.key) { s.dir = s.in.hold; s.x = clamp(s.x + s.in.hold * (74 + has(s, 'feet') * 16) * DT, 4, W - 4) }
  for (const z of s.zones) z.t += DT
  if (s.key) { clash(s); return } if (s.in.bell) { s.in.bell = false; if (s.bell >= bellNeed(s)) ring(s) } if (s.cd <= 0 && s.in.tap.length) act(s, s.in.tap.shift()); if (s.in.tap.length > 1) s.in.tap.length = 1; if (s.over) return
  if (!s.line.length && !s.foes.length && !s.boss) { s.rest -= DT; if (s.rest <= 0) plan(s) } else if (s.wave) { s.clock += DT; while (s.line.length && s.line[0].t <= s.clock) { const q = s.line.shift(); if (q.boss) { const hp = 18 + s.wave * 3 + s.hard * 26; s.boss = { id: s.id++, k: 2, p: 0, boss: true, x: q.side < 0 ? -20 : W + 20, hp, max: hp, r: 19, st: 'walk', t: 0, v: 31, hit: 0, stun: 0, cool: 2, n: 0, at: -1, y: 1 }; s.foes.push(s.boss); emit(s, 'boss', { x: s.boss.x }) } else spawn(s, q.k, q.side) } }
  helpers(s); if (s.over) return; foes(s); if (s.over) return
  for (const q of s.stones) { q.t += DT; if (q.back) { const f = s.foes.find((z) => z.id === q.by), x = f ? f.x : q.x0 + Math.sign(q.x0 - s.x) * 70, u = q.t / q.d; q.x = q.x0 + (x - q.x0) * u; q.y = 20; if (u >= 1) { q.gone = true; if (f) wound(s, f, 3, Math.sign(f.x - s.x) || 1, 'counter') } } else { const u = q.t / q.d; q.x = q.x0 + (q.x1 - q.x0) * u; q.y = 16 + Math.sin(u * 3.14) * 34; if (u >= 1) { q.gone = true; emit(s, 'thud', { x: q.x }); if (Math.abs(q.x - s.x) < 13) harm(s, KINDS[5].dmg, q.x) } } }
  s.stones = s.stones.filter((q) => !q.gone)
  if (s.wave && !s.line.length && !s.foes.length && !s.boss && !s.over && s.done !== s.wave) { s.done = s.wave; s.rest = 0.8; s.hp = Math.min(s.max, s.hp + 10); emit(s, 'clear', { n: s.wave }); offerNow(s, BOONS, (k) => fits(s, k)) }
}
/** a test player; skill 0…1 = how soon and how rightly it sees */
export function bot(s, skill = 0.8) {
  if (s.phase === 'pick') { choose(s, int(s, s.offer.length)); return } s.bt = (s.bt || 0) - DT; if (s.bt > 0 || s.over) return; const wrong = rnd(s) > 0.8 + skill * 0.19, go = (d) => { s.in.tap = [wrong ? -d : d]; s.bt = 0.47 - skill * 0.29 }
  if (s.key) { go(s.key.l[s.key.i]); s.bt = 0.62 - skill * 0.3; return } const z = s.zones[0]; if (z && Math.abs(s.x - z.x) < z.r + 3) { const d = s.x > 330 ? -1 : s.x < 70 ? 1 : Math.sign(s.x - z.x) || (s.boss && s.boss.x > s.x ? -1 : 1); go(d); return }
  if (s.bell >= bellNeed(s) && (live(s).length > 4 || s.hp < s.max * 0.6 || s.boss)) { s.in.bell = true; s.bt = 0.3; return } const R = reachOf(s), l = live(s).filter((f) => f.st !== 'hop' && f.st !== 'fly'), st = s.stones.find((q) => !q.back && Math.abs(q.x - s.x) < R * 0.8 && q.y < 34); if (st) return go(Math.sign(st.x - s.x) || 1)
  const rank = (f) => (f.st === 'wind' ? 0 : 60) + Math.abs(f.x - s.x) + (f.k === 4 && f.st !== 'wind' && !f.boss ? 200 : 0), c = l.filter((f) => Math.abs(f.x - s.x) - f.r < R && !(f.k === 4 && !f.boss && f.st !== 'wind' && !(f.stun > 0))).sort((a, b) => rank(a) - rank(b))[0]; if (c) return go(Math.sign(c.x - s.x) || 1)
  const t = l.filter((f) => f.k === 6 && !f.boss).sort((a, b) => (a.st === 'burn' ? 0 : 1) - (b.st === 'burn' ? 0 : 1) || Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0]; if (t && !l.some((f) => f.k !== 6 && Math.abs(f.x - s.x) < 34)) return go(Math.sign(t.x - s.x)); if (Math.abs(s.x - 200) > 90 && !l.length) go(Math.sign(200 - s.x))
}
/** how a run went: he and the houses that are left */
export const townLeft = (s) => s.blds.reduce((a, b) => a + Math.max(0, b.hp), 0) / s.blds.reduce((a) => a + maxB(s), 0)
export const gradeRaid = (s) => ({ q: s.won ? 0.6 + 0.2 * clamp(s.hp / s.max, 0, 1) + 0.2 * townLeft(s) : 0.5 * clamp((s.wave - 1) / (s.waves + 1), 0, 1), lines: [s.won ? 'กันเมืองไว้ได้' : s.blds.some((b) => b.hp > 0) ? `ต้านได้ ${Math.max(0, s.wave - 1)} ระลอก` : 'บ้านในสนามถูกเผาหมด', `ล้ม ${s.kills} · สวนกลับ ${s.counters} · PERFECT ${s.perfects || 0} · คอมโบ ${s.best}`] })
