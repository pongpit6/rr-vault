/** Raid boss: move, jump, roll and parry through telegraphed attacks; parries and hits fill the armour gauge, a broken boss takes double. */
import { base, emit, addCombo, clamp } from './kit.js'

export const HP = 250, HEARTS = 6
const G = 330, JUMP = 118
/** which attacks each stance prefers */
const DECK = { guard: ['slam', 'sweep', 'bolt'], rage: ['charge', 'slam', 'sweep', 'charge'], charge: ['charge', 'bolt', 'rain'], summon: ['rain', 'bolt', 'slam'], recover: ['sweep', 'slam', 'bolt'] }
export function init(seed, { stance = 'guard', phase = 1 } = {}) {
  return Object.assign(base(seed, 90), { stance, phase0: phase, hp: HP, brk: 0, stun: 0, hearts: HEARTS, x: 25, y: 0, vy: 0, dir: 1, roll: 0, rollCd: 0, inv: 0, par: 0, parCd: 0, atk: 0, chain: 0, chainT: 0, ult: 0, bx: 76, bdir: -1, act: null, wait: 1.6, zones: [], waves: [], bolts: [], dealt: 0, parries: 0, hits: 0 })
}
export const phaseOf = (s) => (s.hp > HP * 0.66 ? 1 : s.hp > HP * 0.33 ? 2 : 3)
const pace = (s) => [1, 0.86, 0.74][phaseOf(s) - 1]
function dmg(s, n, kind) { const k = s.stun > 0 ? 2 : 1, d = n * k; s.hp = Math.max(0, s.hp - d); s.dealt += d; s.ult = Math.min(100, s.ult + n * 1.1); s.score += Math.round(d * 10 * (1 + Math.min(10, s.combo) * 0.1)); addCombo(s); emit(s, 'bhit', { x: s.bx, n: Math.round(d * 10) / 10, kind, crit: k > 1 }) }
function crack(s, n) { if (s.stun > 0) return; s.brk += n; if (s.brk >= 100) { s.brk = 0; s.stun = 4.2; s.act = null; s.wait = 1; s.zones = []; emit(s, 'break', { x: s.bx }) } }
/** something touched the hero: a parry turns it back, a roll slips through, else a heart is lost */
function touch(s, kind, parry = true) {
  if (s.inv > 0 || s.roll > 0) return 'dodge'
  if (parry && s.par > 0) { s.parries++; s.par = 0; s.parCd = 0.1; s.inv = 0.35; s.ult = Math.min(100, s.ult + 14); s.score += 40; addCombo(s, 2); emit(s, 'parry', { x: s.x, y: s.y }); crack(s, 24); return 'parry' }
  s.hearts--; s.hits++; s.combo = 0; s.inv = 1.2; s.vy = 60; emit(s, 'ouch', { x: s.x, kind }); if (s.hearts <= 0) { s.over = true; emit(s, 'down') } return 'hit'
}
export function step(s, inp, dt) {
  if (s.over) return
  s.t += dt; for (const k of ['roll', 'rollCd', 'inv', 'par', 'parCd', 'atk', 'chainT']) s[k] = Math.max(0, s[k] - dt)
  // hero
  if (inp.x && s.roll <= 0) s.dir = Math.sign(inp.x)
  s.x = clamp(s.x + (s.roll > 0 ? s.dir * 88 : inp.x * 46) * dt, 4, 96)
  if (inp.press.b && s.y === 0) { s.vy = JUMP; emit(s, 'jump') }
  if (s.vy || s.y) { s.y = Math.max(0, s.y + s.vy * dt); s.vy = s.y ? s.vy - G * dt : 0 }
  if (inp.press.c && s.rollCd <= 0) { s.roll = 0.34; s.rollCd = 0.75; if (inp.x) s.dir = Math.sign(inp.x); emit(s, 'roll') }
  if (inp.press.d && s.parCd <= 0) { s.par = 0.24; s.parCd = 0.62; emit(s, 'guard', { x: s.x }) }
  if ((inp.press.a || (inp.hold.a && Math.abs(s.bx - s.x) < 17)) && s.atk <= 0 && s.roll <= 0) { // held (or on a phone): he swings by himself whenever the boss is in reach
    s.chain = s.chainT > 0 ? (s.chain + 1) % 3 : 0; s.atk = [0.24, 0.24, 0.42][s.chain]; s.chainT = 0.7
    const hit = Math.abs(s.bx - s.x) < 17; if (hit) s.dir = Math.sign(s.bx - s.x) || 1
    emit(s, 'swing', { x: s.x, n: s.chain, hit }); if (hit) { dmg(s, [1, 1, 2][s.chain], 'cut'); crack(s, [2, 2, 5][s.chain]) }
  }
  if (inp.press.e && s.ult >= 100) { s.ult = 0; s.inv = Math.max(s.inv, 1); emit(s, 'ult'); dmg(s, 24, 'ult'); crack(s, 30) }
  // boss
  if (s.stun > 0) { s.stun -= dt; if (s.stun <= 0) emit(s, 'wake') }
  else if (!s.act) {
    s.wait -= dt; const gap = s.x - s.bx; if (Math.abs(gap) > 22) s.bx += Math.sign(gap) * 9 * dt; s.bdir = Math.sign(gap) || s.bdir
    if (s.wait <= 0) {
      const deck = [...(DECK[s.stance] || DECK.guard), ...(phaseOf(s) > 1 ? ['rain'] : []), ...(phaseOf(s) > 2 ? ['charge', 'bolt'] : [])]; let k = s.r.pick(deck); if (k === s.last) k = s.r.pick(deck); s.last = k
      const w = { slam: 0.95, sweep: 0.75, charge: 0.85, bolt: 0.65, rain: 0.9 }[k] * pace(s) + 0.1
      s.act = { k, t: 0, w, done: false, x: s.x, n: 0 }; emit(s, 'tell', { a: k })
      if (k === 'slam') s.zones.push({ x: clamp(s.x, 8, 92), r: 12, t: 0, w })
      if (k === 'rain') { const n = 3 + phaseOf(s); for (let i = 0; i < n; i++) s.zones.push({ x: i ? s.r.range(6, 94) : s.x, r: 7.5, t: -i * 0.22, w }) }
    }
  } else {
    const a = s.act; a.t += dt
    if (a.t >= a.w) {
      if (a.k === 'sweep' && !a.done) { a.done = true; emit(s, 'stomp', { x: s.bx }); s.waves.push({ x: s.bx, v: -58 / pace(s) ** 0.5 }, { x: s.bx, v: 58 / pace(s) ** 0.5 }) }
      if (a.k === 'bolt') { const n = 2 + phaseOf(s); if (a.n < n && a.t > a.w + a.n * 0.42 * pace(s)) { a.n++; s.bolts.push({ x: s.bx, y: 7, v: Math.sign(s.x - s.bx || -1) * 62 }); emit(s, 'cast', { x: s.bx }) } if (a.n >= n) a.done = true }
      if (a.k === 'charge') { if (!a.dir) { a.dir = Math.sign(a.x - s.bx) || -1; s.bdir = a.dir; emit(s, 'dash') } s.bx += a.dir * 96 * dt; if (!a.hit && Math.abs(s.bx - s.x) < 8 && s.y < 16) { const r = touch(s, 'charge'); if (r !== 'dodge') a.hit = true; if (r === 'parry') { dmg(s, 3, 'parry'); a.done = true } } if (s.bx < 9 || s.bx > 91) { s.bx = clamp(s.bx, 9, 91); a.done = true } }
      if ((a.k === 'slam' || a.k === 'rain') && a.t > a.w + 0.3) a.done = true
    }
    if (a.done) { s.act = null; s.wait = 0.95 * pace(s) + s.r() * 0.4 }
  }
  for (const z of s.zones) { z.t += dt; if (z.t >= z.w && !z.done) { z.done = true; emit(s, 'boom', { x: z.x, r: z.r }); if (Math.abs(z.x - s.x) < z.r + 1.5 && s.y < 26) { if (touch(s, 'zone') === 'parry') dmg(s, 2, 'parry') } } }
  s.zones = s.zones.filter((z) => z.t < z.w + 0.25)
  for (const w of s.waves) { w.x += w.v * dt; if (!w.hit && Math.abs(w.x - s.x) < 3 && s.y < 9) { w.hit = true; touch(s, 'wave', false) } }
  s.waves = s.waves.filter((w) => w.x > -4 && w.x < 104)
  for (const b of s.bolts) { b.x += b.v * dt; if (b.back) { if (Math.abs(b.x - s.bx) < 7) { b.gone = true; dmg(s, 3, 'back'); crack(s, 10) } } else if (Math.abs(b.x - s.x) < 4 && s.y < 14) { const r = touch(s, 'bolt'); if (r === 'parry') { b.back = true; b.v *= -1.5 } else if (r === 'hit') b.gone = true } }
  s.bolts = s.bolts.filter((b) => !b.gone && b.x > -5 && b.x < 105)
  if (s.hp <= 0 || s.t >= s.dur) { s.over = true; emit(s, s.hp <= 0 ? 'slain' : 'end') }
}
export const boost = (s) => { s.ult = 100; s.hearts = Math.min(HEARTS, s.hearts + 1); crack(s, 40) }
export function result(s) { const q = clamp(0.65 * (1 - s.hp / HP) + 0.35 * (Math.max(0, s.hearts) / HEARTS) * Math.min(1, (HP - s.hp) / (HP / 2)), 0, 1); return { q, score: s.score + Math.max(0, s.hearts) * 100, lines: [`ลดพลังบอส ${Math.round(100 - (100 * s.hp) / HP)}%`, `ปัดป้อง ${s.parries} · โดนตี ${s.hits}`] } }
export function bot(s, skill, rnd) {
  const press = {}, hold = {}; let x = 0
  const bolt = s.bolts.find((b) => !b.back && Math.abs(b.x - s.x) < 13), wave = s.waves.find((w) => Math.abs(w.x - s.x) < 9 && Math.sign(s.x - w.x) === Math.sign(w.v)), zone = s.zones.find((z) => Math.abs(z.x - s.x) < z.r + 3 && z.w - z.t < 0.55), ch = s.act?.k === 'charge' && s.act.t > s.act.w && Math.abs(s.bx - s.x) < 20
  const id = bolt ? 'b' + bolt.x.toFixed(0)[0] : wave ? 'w' : zone ? 'z' + zone.x : ch ? 'c' : ''
  if (id !== s.bid) { s.bid = id; s.bok = rnd() < 0.15 + skill * 0.82 }
  if (id && s.bok) { if (bolt && Math.abs(bolt.x - s.x) < 9) press.d = 1; if (wave && Math.abs(wave.x - s.x) < 8) press.b = 1; if (zone) { x = s.x > zone.x || s.x < 12 ? 1 : -1; if (zone.w - zone.t < 0.3) press.c = 1 } if (ch && Math.abs(s.bx - s.x) < 16) press.d = 1 } else { const g = s.bx - s.x; if (Math.abs(g) > 13) x = Math.sign(g); hold.a = Math.abs(g) < 17 && rnd() < 0.35 + skill * 0.65 }
  if (s.ult >= 100 && rnd() < skill) press.e = 1
  return { press, hold, x }
}
