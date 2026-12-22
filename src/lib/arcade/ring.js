/**
 * สังเวียนมอน, the fight: two teams of three on three lanes and one in reserve. They strike by themselves; the player taps one whose
 * bar is full to use its skill, drags one to another lane (they trade places), and taps when the red ring closes to guard.
 * Elements in a circle, two skills close together count as a link. opt = { me: [fighter ×1–4], foe: [fighter ×1–4], hard }.
 */
import { base, emit, clamp } from './kit.js'

export const LANES = 3, DUR = 120, WIND = 1.15, PERFECT = 0.34, LINK = 1.4
const BEATS = { leaf: 'water', water: 'fire', fire: 'leaf' }
const edge = (a, b) => (BEATS[a] === b ? 1.35 : BEATS[b] === a ? 0.75 : 1)
const unit = (f, i, side) => ({ ...f, i, side, hp: f.max, lane: i < LANES ? i : -1, x: i < LANES ? 1 : 0, t: 0.6 + i * 0.22, en: side ? 15 : 25, shield: 0, slow: 0, poison: 0, pd: 0, ps: 0, stun: 0, hide: 0, sure: 0, rage: 0, taunt: 0, lunge: 0, flash: 0, swap: 0, down: false, cast: null, dealt: 0, casts: 0 })
export function init(seed, { me = [], foe = [], hard = 0 } = {}) {
  const demo = (id, el) => ({ id, name: id, lv: 5, el, ar: 'B', magic: false, max: 330, atk: 19, def: 3, res: 3, gap: 1.6, charge: 9, crit: 0.06, sk: 1, glow: 0 })
  const A = me.length ? me : [demo('slime_g', 'leaf'), { ...demo('rabbit', 'fire'), ar: 'S' }, { ...demo('mushroom', 'water'), ar: 'C' }], B = foe.length ? foe : [demo('bee', 'water'), { ...demo('boar', 'leaf'), ar: 'R' }, { ...demo('crow', 'fire'), ar: 'S' }].map((f) => ({ ...f, atk: 23.5, max: 390 }))
  return Object.assign(base(seed, DUR), { me: A.slice(0, 4).map((f, i) => unit(f, i, 0)), foe: B.slice(0, 4).map((f, i) => unit(f, i, 1)), hard, guardT: 0, guardCd: 0, link: 0, links: 0, guards: 0, perfects: 0, win: null, zone: null, shots: [] })
}
export const inLane = (l, k) => l.find((u) => u.lane === k && !u.down)
const team = (s, u) => (u.side ? s.foe : s.me), other = (s, u) => (u.side ? s.me : s.foe)
/** who it strikes: a taunting one first, then its own lane, else the nearest standing one */
function target(s, u) { const o = other(s, u).filter((x) => x.lane >= 0 && !x.down); return o.find((x) => x.taunt > 0) || inLane(o, u.lane) || o.sort((a, b) => Math.abs(a.lane - u.lane) - Math.abs(b.lane - u.lane))[0] || null }
function deal(s, u, t, n, { kind = 'hit', el = true, from = u } = {}) {
  if (!t || t.down) return 0
  if (t.hide > 0) { emit(s, 'miss', { side: t.side, lane: t.lane }); return 0 }
  let d = n * (el ? edge(from.el, t.el) : 1) * (1 - ((from.magic ? t.res : t.def) - 3) * 0.06) * (t.taunt > 0 ? 0.6 : 1); const crit = kind !== 'dot' && (u.sure > 0 || s.r() < u.crit); if (crit) { d *= 1.6; u.sure = 0 }
  if (t.side === 0 && kind === 'skill' && s.guardT > 0) { const p = s.perfect; d *= p ? 0.12 : 0.45; if (p) { s.perfects++; from.stun = Math.max(from.stun, 1.3); from.en = 0 } s.guards++; emit(s, 'guarded', { p, lane: t.lane, side: 0 }) }
  if (t.shield > 0) { const a = Math.min(t.shield, d); t.shield -= a; d -= a; if (a > 0) emit(s, 'shieldhit', { side: t.side, lane: t.lane }) }
  t.hp = Math.max(0, t.hp - d); t.flash = 0.1; from.dealt += d; t.en = Math.min(100, t.en + 2.2); if (d >= 1) emit(s, 'dmg', { side: t.side, lane: t.lane, n: Math.round(d), crit, el: el ? edge(from.el, t.el) : 1, kind }); if (from.side === 0) s.score += Math.round(d)
  if (t.hp <= 0) faint(s, t); return d
}
function faint(s, t) {
  t.down = true; const k = t.lane; emit(s, 'faint', { side: t.side, lane: k, id: t.id }); t.lane = -2; t.cast = null
  const r = team(s, t).find((x) => x.lane === -1 && !x.down); if (r) { r.lane = k; r.x = 0; r.t = 0.9; r.en = Math.max(r.en, 40); emit(s, 'enter', { side: r.side, lane: k, id: r.id }) }
  if (!team(s, t).some((x) => !x.down)) { s.over = true; s.win = t.side === 1; emit(s, s.win ? 'won' : 'lostall') }
}
/** the skill itself, by archetype */
function fire(s, u) {
  u.en = 0; u.cast = null; u.casts++; u.lunge = 0.35; let k = u.sk * (s.link > 0 && u.side === 0 ? 1.3 : 1) * (u.rage > 0 ? 1.25 : 1); if (u.side === 0) { if (s.link > 0) { s.links++; emit(s, 'link', { n: s.links }) } s.link = LINK }
  const T = target(s, u), all = other(s, u).filter((x) => x.lane >= 0 && !x.down), mates = team(s, u).filter((x) => x.lane >= 0 && !x.down), A = u.atk * k, sk = { kind: 'skill' }; emit(s, 'skill', { side: u.side, lane: u.lane, ar: u.ar, id: u.id, to: T?.lane ?? u.lane })
  if (u.ar === 'B') { deal(s, u, T, A * 1.7, sk); deal(s, u, T, A * 1.7, sk) }
  else if (u.ar === 'S') for (let i = 0; i < 5; i++) deal(s, u, target(s, u), A * 0.78, sk)
  else if (u.ar === 'R') { deal(s, u, T, A * 3.3, sk); if (T && !T.down) T.stun = Math.max(T.stun, 1.1) }
  else if (u.ar === 'T') for (const m of mates) { m.shield = Math.max(m.shield, u.max * 0.17 * k); m.sh = 6 }
  else if (u.ar === 'C') for (const t of all) deal(s, u, t, A * 1.35, sk)
  else if (u.ar === 'P') { const m = [...mates].sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; const n = Math.min(m.max - m.hp, m.max * 0.26 * k); m.hp += n; m.poison = 0; emit(s, 'heal', { side: m.side, lane: m.lane, n: Math.round(n) }); for (const q of mates) if (q !== m) q.hp = Math.min(q.max, q.hp + q.max * 0.05 * k) }
  else if (u.ar === 'X') { deal(s, u, T, A * 0.9, sk); if (T && !T.down) { T.poison = 6; T.pd = A * 0.62; T.pf = u; T.slow = 5 } }
  else if (u.ar === 'E') { u.hide = 3; u.sure = 1; u.t = 0; u.rage = Math.max(u.rage, 3) }
  else if (u.ar === 'G') { for (const t of all) deal(s, u, t, A * 0.85, sk); u.taunt = 5 }
  else for (const m of mates) m.rage = Math.max(m.rage, 7.5)
}
const HITS = { B: 1, S: 1, R: 1, C: 3, X: 1, G: 3 }
/** use the skill of one's own monster */
export function useSkill(s, u) { if (!u || u.down || u.lane < 0 || u.en < 100 || u.stun > 0) return false; fire(s, u); return true }
export function trade(s, u, k) { if (!u || u.down || u.lane < 0 || k < 0 || k >= LANES || k === u.lane) return false; const o = inLane(s.me, k), a = u.lane; u.lane = k; u.swap = 0.25; if (o) { o.lane = a; o.swap = 0.25 } emit(s, 'trade', { from: a, to: k }); return true }

export function step(s, inp, dt) {
  if (s.over) return
  s.t += dt; for (const k of ['guardT', 'guardCd', 'link']) s[k] = Math.max(0, s[k] - dt)
  // the player: skill = index, move = [index, lane], guard
  if (inp.skill != null) useSkill(s, s.me[inp.skill]); if (inp.move) trade(s, s.me[inp.move[0]], inp.move[1])
  const P = inp.press || {}; for (let k = 0; k < LANES; k++) if (P[`n${k}`]) { const u = inLane(s.me, k); if (!useSkill(s, u)) emit(s, 'notyet', { lane: k }) }
  for (const [k, a, b] of [['q', 0, 1], ['w', 1, 2]]) if (P[k]) trade(s, inLane(s.me, a) || inLane(s.me, b), inLane(s.me, a) ? b : a)
  if ((inp.guard || P.a) && s.guardCd <= 0) { const c = s.foe.filter((u) => u.cast && HITS[u.ar]).sort((a, b) => b.cast.t - a.cast.t)[0]; s.guardT = 0.48; s.guardCd = 0.55; s.perfect = !!c && c.cast.t >= WIND - PERFECT; emit(s, 'guard', { p: s.perfect }) }
  for (const u of [...s.me, ...s.foe]) {
    if (u.down || s.over) continue; for (const k of ['slow', 'stun', 'hide', 'rage', 'taunt', 'lunge', 'flash', 'swap']) u[k] = Math.max(0, u[k] - dt); if (u.sh) { u.sh = Math.max(0, u.sh - dt); if (!u.sh) u.shield = 0 }
    if (u.lane < 0) continue
    u.x = Math.min(1, u.x + dt * 2.4)
    if (u.poison > 0) { const a = Math.ceil(u.poison); u.poison = Math.max(0, u.poison - dt); if (Math.ceil(u.poison) < a) deal(s, u.pf || u, u, u.pd, { kind: 'dot', el: false, from: u.pf || u }); if (u.down) continue }
    if (u.stun > 0) continue
    if (u.cast) { u.cast.t += dt; if (u.cast.t >= WIND) fire(s, u); continue }
    u.en = Math.min(100, u.en + u.charge * dt * (u.side ? 1.05 + s.hard * 0.1 : 1))
    if (u.side && u.en >= 100) { if (!s.foe.some((x) => x.cast && x.cast.t < 0.7) && s.t > 4) { u.cast = { t: 0, hit: HITS[u.ar] || 0, lane: target(s, u)?.lane ?? u.lane }; emit(s, 'wind', { lane: u.lane, ar: u.ar, id: u.id, danger: !!HITS[u.ar] }) } }
    u.t -= dt * (u.slow > 0 ? 0.6 : 1)
    if (u.t <= 0) { const T = target(s, u); u.t = u.gap * (u.side ? 0.93 : 1); if (T) { u.lunge = 0.22; emit(s, 'swing', { side: u.side, lane: u.lane, to: T.lane, magic: u.magic }); deal(s, u, T, u.atk * s.r.range(0.9, 1.1) * (u.rage > 0 ? 1.25 : 1) * (T.lane === u.lane ? 1 : 0.7)); u.en = Math.min(100, u.en + 4) } }
  }
  if (!s.over && s.t >= DUR) { const h = (l) => l.reduce((a, u) => a + u.hp / u.max, 0) / l.length; s.over = true; s.win = h(s.me) > h(s.foe); emit(s, 'end') }
}
export const boost = (s) => { for (const u of s.me) if (!u.down) { u.en = 100; u.hp = Math.min(u.max, u.hp + u.max * 0.15) } }
export function result(s) {
  const lost = s.me.filter((u) => u.down).length, hp = s.me.reduce((a, u) => a + u.hp / u.max, 0) / Math.max(1, s.me.length), foe = s.foe.reduce((a, u) => a + u.hp / u.max, 0) / Math.max(1, s.foe.length)
  const q = s.win ? clamp(0.62 + 0.38 * hp, 0, 1) : clamp(0.5 * (1 - foe), 0, 0.5)
  return { q, win: !!s.win, lost, time: Math.round(s.t), score: s.score + (s.win ? 2000 + Math.round(hp * 2000) : 0), lines: [s.win ? `ชนะใน ${Math.round(s.t)} วินาที` : 'ยังไม่ผ่าน ลองสลับเลนหรือเลี้ยงเพิ่มก่อน', `ปัดป้อง ${s.guards} (พอดี ${s.perfects}) · ประสาน ${s.links}`] }
}
/** the bot: guards by reflex, spends skills with sense and moves to a better match-up */
export function bot(s, skill, rnd) {
  const out = { press: {} }, c = s.foe.filter((u) => u.cast && HITS[u.ar]).sort((a, b) => b.cast.t - a.cast.t)[0]; if (c) { if (c.bk !== c.casts) { c.bk = c.casts; c.bt = rnd() < 0.2 + skill * 0.75 ? WIND - (rnd() < skill ? 0.2 : 0.38) : 9 } if (c.cast.t >= c.bt) out.guard = 1 }
  if (s.t < (s.bn || 0)) return out; s.bn = s.t + 0.25 + (1 - skill) * 1.2
  const up = s.me.filter((u) => u.lane >= 0 && !u.down), rd = up.filter((u) => u.en >= 100 && !u.stun)
  const wise = rd.filter((u) => (u.ar === 'P' ? up.some((m) => m.hp < m.max * 0.7) : u.ar === 'T' ? up.some((m) => m.hp < m.max * 0.85) : true)); if (wise.length && (skill < 0.5 || wise.length > 1 || s.link > 0 || rnd() < 0.4)) out.skill = wise[0].i
  else if (rnd() < skill * 0.5) { const sc = (l) => l.reduce((a, u) => { const f = inLane(s.foe, u.k); return a + (f ? edge(u.u.el, f.el) - edge(f.el, u.u.el) : 0) }, 0), now = sc(up.map((u) => ({ u, k: u.lane }))); let best = null; for (const u of up) for (let k = 0; k < 3; k++) if (k !== u.lane) { const o = inLane(s.me, k), v = sc(up.map((q) => ({ u: q, k: q === u ? k : q === o ? u.lane : q.lane }))); if (v > now + 0.3 && (!best || v > best.v)) best = { v, m: [u.i, k] } } if (best) out.move = best.m }
  return out
}
