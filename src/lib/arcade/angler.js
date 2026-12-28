/** Giant fishing: aim the cast at the big shadow, ignore the nibbles, strike the real bite, then a tug of war: let it run, lift the rod
 * when it dives, bow the rod when it jumps, pull it the other way when it makes for a rock or a sunken branch (28 Dec 2026). Before the cast he picks a bait for the hour and the weather and a place and a depth to
 * throw to; in the fight the brake of the reel has three steps. */
import { base, emit, clamp } from './kit.js'

export const LINES = 3
/** seconds to pull it away from the rock */
export const SNAG = 1.05
/** when each bait works: hours or weather. The right one is taken sooner and with fewer nibbles */
export const BAITS = { worm: { th: 'ไส้เดือน', d: 'ฝนตก น้ำขุ่น', e: 'tro_worm' }, minnow: { th: 'ปลาซิว', d: 'กลางวันฟ้าใส', e: '🐟' }, spoon: { th: 'เหยื่อช้อน', d: 'เช้าตรู่ ลมแรง', e: '✨' }, glow: { th: 'เหยื่อเรืองแสง', d: 'กลางคืน หมอก', e: 'em_glow' } }
export const TIME = { dawn: { th: 'เช้าตรู่', e: 'em_dawn', z: 0.25, mood: 'jump' }, day: { th: 'กลางวัน', e: 'em_day', z: 0.75, mood: 'run' }, night: { th: 'กลางคืน', e: 'em_night', z: 0.45, mood: 'dive' } }
export const SKYS = { clear: { th: 'ฟ้าใส', e: 'em_day' }, rain: { th: 'ฝนตก', e: 'em_rain' }, wind: { th: 'ลมแรง', e: '🍃' }, fog: { th: 'หมอก', e: 'em_fog' } }
export const likes = (time, wx) => (wx === 'rain' ? 'worm' : wx === 'fog' || time === 'night' ? 'glow' : wx === 'wind' || time === 'dawn' ? 'spoon' : 'minnow')
/** three places on the water: weeds bite fast and tangle, the deep hole is slow and tires the fish */
export const PLACES = [{ th: 'กอบัว', d: 'กินไว แต่สายพันง่าย', to: 38 }, { th: 'น้ำเปิด', d: 'กลาง ๆ', to: 68 }, { th: 'วังลึก', d: 'รอนาน แต่ปลาหมดแรงไว', to: 101 }]
export const placeOf = (x) => PLACES.findIndex((p) => x < p.to)
export const DRAG = [{ th: 'หลวม', pull: 0.74, reel: 0.72 }, { th: 'กลาง', pull: 1, reel: 1 }, { th: 'แน่น', pull: 1.22, reel: 1.34 }]
/** law: { drift, nib, moods, pull, tell } — the water of a stage · kit: rod, more line, a stronger arm */
export function init(seed, { hard = 0, kit = {}, law = {}, stage = false, hour = null } = {}) {
  const s = Object.assign(base(seed, 100), { mode: 'aim', aim: 30, hard, big: { x: 62, v: 7 }, small: [{ x: 20, v: -6 }, { x: 85, v: 5 }], lines: LINES, T: 50, dist: 100, stam: 100, act: null, wait: 0, dips: [], hookQ: 0, snap: 0, slack: 0, landed: false, jumps: 0, cast: 0, law, stage, form: 1, full: Math.max(1, LINES + (kit.life || 0) + (kit.guard || 0)), strong: kit.boons?.strong ? 0.8 : 1, arm: (1 + (kit.pow || 0) * 0.6) * (kit.boons?.swift ? 1.18 : 1), ease: 1 + (kit.calm || 0) * 1.5 })
  const h = hour ?? s.r.int(24); s.time = h >= 5 && h < 9 ? 'dawn' : h >= 9 && h < 18 ? 'day' : 'night'; s.wx = s.r.pick(['clear', 'clear', 'rain', 'wind', 'fog']); s.like = likes(s.time, s.wx); s.bait = 'minnow'; s.z = 0.5; s.big.z = TIME[s.time].z; s.drag = 1; s.place = 1
  const N = kit.boons || {}; if (N.nose) s.bait = s.like; s.quiet = N.quiet || 0; s.scent = N.scent || 0; s.brake = N.brake || 0
  s.lines = s.full; if (kit.first) s.head = 12 * kit.first; if (stage) s.dur = 130
  return s
}
const back = (s, lose) => { s.mode = 'aim'; s.wait = 0; s.act = null; s.T = 50; if (lose) { s.lines--; emit(s, 'snap'); if (s.lines <= 0) { s.over = true; emit(s, 'end') } } }
export function step(s, inp, dt) {
  if (s.over) return
  s.t += dt
  for (const f of [s.big, ...s.small]) { f.x += f.v * dt * (f === s.big ? 1 + 0.15 * s.hard : 1); if (f.x < 12 || f.x > 90) { f.v = Math.abs(f.v) * (f.x < 12 ? 1 : -1); f.x = clamp(f.x, 12, 90) } if (s.r() < dt * 0.25) f.v *= -1 }
  s.big.z = clamp(TIME[s.time].z + Math.sin(s.t * 0.5) * 0.14, 0.1, 0.9); if (s.mode !== 'float' && (inp.press.d || inp.press.dn)) { const n = inp.press.dn ? (s.drag + 1) % 3 : inp.press.d - 1; if (s.drag !== n) { s.drag = n; emit(s, 'drag', { n }) } }
  if (s.mode === 'aim') {
    if (inp.press.bait) { const l = Object.keys(BAITS), k = !BAITS[inp.press.bait] ? l[(l.indexOf(s.bait) + 1) % l.length] : inp.press.bait; s.bait = k; emit(s, 'bait', { b: k }) }
    { const y = inp.hold.up ? -1 : inp.hold.b ? 1 : 0; if (y) s.z = clamp(s.z + y * 0.7 * dt, 0.05, 0.95) } if (inp.castY != null) s.z = clamp(inp.castY, 0.05, 0.95)
    if (inp.drag) s.aim += clamp(inp.drag.x * 100 - s.aim, -90 * dt, 90 * dt); s.aim = clamp(s.aim + inp.x * 46 * dt, 8, 94)
    if (inp.cast != null) s.aim = clamp(inp.cast, 8, 94)
    if (inp.press.a || inp.cast != null) { const deepOff = Math.abs(s.z - s.big.z), good = s.bait === s.like, d = Math.abs(s.aim - s.big.x) + deepOff * 26; s.place = placeOf(s.aim); s.good = good; s.off = deepOff; s.mode = 'float'; s.wait = 0; s.cast = s.aim; s.near = d; const lead = (1 + Math.min(4, d / 9)) * [0.75, 1, 1.3][s.place] * (good ? 0.8 : 1.35), n = Math.max(0, s.r.int(2 + Math.min(1, s.hard)) + (s.law.nib || 0) + (good ? -1 : 1) - s.quiet); s.dips = Array.from({ length: n }, (_, i) => ({ t: lead + i * s.r.range(0.7, 1.1), real: false })); s.dips.push({ t: lead + n * 0.95 + s.r.range(0.3, 0.9), real: true }); s.big.v = Math.sign(s.aim - s.big.x || 1) * 7; emit(s, 'cast', { x: s.aim, good, z: s.z }) }
  } else if (s.mode === 'float') {
    s.wait += dt; const cur = s.dips.find((d) => !d.done && s.wait >= d.t); if (cur && !cur.on) { cur.on = true; emit(s, cur.real ? 'bite' : 'nibble', { x: s.cast }) }
    if (cur && s.wait > cur.t + (cur.real ? 0.62 - 0.05 * s.hard : 0.28)) { cur.done = true; if (cur.real) { emit(s, 'miss'); back(s, false) } }
    if (inp.press.a) { if (cur?.real) { const q = 1 - (s.wait - cur.t) / 0.62; s.hookQ = q; if (s.good) emit(s, 'loved'); s.mode = 'fight'; s.form = 1; s.dist = 100 - 12 * q - (s.head || 0); s.stam = 100 - (s.place === 2 ? 14 : 0) - (s.good ? 8 + 10 * s.scent : 0); s.T = 50; s.wait = 1; s.big.x = s.cast; emit(s, 'hook', { q }); s.score += Math.round(100 * q) } else { emit(s, 'miss'); back(s, false) } }
  } else {
    // the tug of war
    const h = !!inp.hold.a, tired = 1 - s.stam / 100, A = s.act; s.wait -= dt
    let pull = 0; const D = DRAG[s.drag]
    if (A) {
      A.t += dt; const on = A.t > A.tell
      if (A.k === 'run' && on) { pull = (52 + 4 * s.hard) * s.strong * (s.law.pull || 1); s.dist += 6 * dt }
      if (A.k === 'dive' && on) { if (inp.press.up && !A.done) { A.done = true; s.jumps++; s.stam -= 15; s.score += 110; emit(s, 'lift') } pull = A.done ? 0 : (42 + 3 * s.hard) * s.strong * (s.law.pull || 1); if (!A.done && s.place === 0 && A.t > A.tell + 0.75 && !A.weed) { A.weed = true; s.T += 14; emit(s, 'weed') } if (!A.done) s.big.x = clamp(s.big.x + A.dir * 10 * dt, 14, 88) }
      if (A.k === 'jump' && on && !A.done) { const u = (A.t - A.tell) / 0.75; if (inp.press.b && u > 0.25 && u < 0.85) { A.done = true; s.jumps++; s.stam -= 17; s.T = 52; s.score += 120; emit(s, 'bow') } else if (u >= 1) { A.done = true; s.T += 38; emit(s, 'thrash') } }
      if (A.k === 'snag' && on && !A.done) { const u = (A.t - A.tell) / SNAG, away = A.dir < 0 ? inp.press.sr || inp.x > 0.4 : inp.press.sl || inp.x < -0.4; s.big.x = clamp(s.big.x + A.dir * 16 * dt, 10, 94); if (away) { A.done = true; s.jumps++; s.steers = (s.steers || 0) + 1; s.stam -= 16; s.T = Math.min(s.T, 62); s.score += 120; emit(s, 'steer', { dir: -A.dir }) } else if (u >= 1) { A.done = true; s.T += 34; s.dist += 7; emit(s, 'rock', { dir: A.dir }) } }
      if (A.t > A.tell + A.d) { s.act = null; s.wait = s.r.range(0.7, 1.5) + tired * 0.8 }
    } else if (s.wait <= 0) { const k = s.r.pick(s.law.moods || ['run', 'run', 'dive', 'jump']); { const own = TIME[s.time].mood; if (s.r() < 0.22) s.next = own } const m = s.next || (s.r() < 0.2 ? 'snag' : k); s.act = { k: m, t: 0, tell: Math.max(0.3, 0.6 - 0.05 * s.hard - (s.form > 1 ? 0.06 : 0)) * s.ease * (s.law.tell || 1), d: m === 'jump' ? 0.8 : m === 'snag' ? SNAG + 0.1 : s.r.range(1.2, 2.1), dir: s.r() < 0.5 ? -1 : 1 }; if (s.next === 'jump') s.act.d = 0.8; s.next = null; emit(s, 'tell', { a: s.act.k, dir: s.act.dir }) }
    if (A?.k === 'run' && A.t > A.tell && s.drag === 0) s.dist += 3 * dt; s.T = clamp(s.T + ((h ? 44 : -52) + pull) * (((h ? 44 : -52) + pull) > 0 ? (s.drag === 2 && s.brake ? 1.08 : D.pull) : 1) * dt, 0, 100); const good = s.T > 32 && s.T < 80
    if (h) { s.dist -= (good ? 6.2 : 2.4) * D.reel * s.arm * (1 + tired * 0.8) * dt; if (s.stage && s.form === 1 && s.dist < 42) { s.form = 2; s.stam = Math.min(100, s.stam + 40); s.dist += 10; s.act = null; s.wait = 0.5; emit(s, 'rage') } if (good) { s.stam -= 3.4 * dt; s.score += 20 * dt } } if (s.dist < 100 && !h && s.T < 20) s.dist += 3 * dt; if (s.law.drift && s.dist < 100) s.dist += s.law.drift * dt
    s.stam = Math.max(0, s.stam); s.dist = Math.min(110, s.dist); s.snap = s.T >= 97 ? s.snap + dt : 0; s.slack = s.T <= 3 ? s.slack + dt : 0
    if (s.snap > 0.3) back(s, true); else if (s.slack > 1.6) { s.slack = 0; s.dist += 14; emit(s, 'loose') }
    if (s.dist <= 0) { s.landed = true; s.over = true; s.score += 500 + s.lines * 150 + Math.round(Math.max(0, s.dur - s.t) * 6); emit(s, 'land') }
  }
  if (!s.over && s.t >= s.dur) { s.over = true; emit(s, 'end') }
}
export const boost = (s) => { if (s.mode === 'fight') { s.stam = Math.max(0, s.stam - 25); s.dist = Math.max(1, s.dist - 10); s.T = 55 } else s.lines = Math.min(s.full, s.lines + 1) }
export function result(s) { const q = s.landed ? 0.6 + 0.2 * Math.min(1, s.lines / LINES) + 0.2 * clamp((s.dur - s.t) / 55, 0, 1) : s.mode === 'fight' ? 0.35 * (1 - clamp(s.dist, 0, 100) / 100) + 0.1 : 0.05; return { q: clamp(q, 0, 1), won: s.landed, landed: s.landed, score: Math.round(s.score), lines: [s.landed ? 'ลากขึ้นฝั่งได้!' : 'มันหนีไปได้', `สายเหลือ ${s.lines}/${s.full} · รับจังหวะ ${s.jumps}`, `${TIME[s.time].th} ${SKYS[s.wx].th} · ปลาชอบ${BAITS[s.like].th}`] } }
export function bot(s, skill, rnd) {
  const press = {}, hold = {}; let x = 0; if (s.mode === 'aim' && s.bn !== s.lines) { s.bn = s.lines; if (rnd() < skill) press.bait = s.like } if (s.mode === 'fight' && rnd() < skill * 0.06) press.d = s.stam < 45 && !s.act ? 3 : s.act?.k === 'run' ? 1 : 2
  if (s.mode === 'aim') { const d = s.big.x - s.aim; if (Math.abs(d) > 3 + (1 - skill) * 20) x = Math.sign(d); else { press.a = 1; return { press, hold, x, castY: clamp(s.big.z + (rnd() - 0.5) * (1.1 - skill), 0.05, 0.95) } } }
  else if (s.mode === 'float') { const c = s.dips.find((d) => !d.done && d.on); if (c && c !== s.bc) { s.bc = c; s.bo = rnd() < (c.real ? 0.35 + skill * 0.63 : (1 - skill) * 0.35); s.bd = s.wait + 0.12 + (1 - skill) * 0.25 } if (c && s.bo && s.wait > s.bd) press.a = 1 }
  else { const A = s.act; if (A && A !== s.ba) { s.ba = A; s.bok = rnd() < 0.25 + skill * 0.74 } const on = A && A.t > A.tell * 0.7, hi = 72 - (1 - skill) * -14; hold.a = s.T < (s.bh ? hi : 46) && !(on && A.k === 'run' && s.bok && s.T > 48); s.bh = hold.a; if (on && s.bok) { if (A.k === 'dive' && !A.done && A.t - A.tell > 0.3 - 0.2 * skill) press.up = 1; if (A.k === 'jump' && A.t - A.tell > 0.32) press.b = 1; if (A.k === 'snag' && !A.done && A.t - A.tell > 0.35 - 0.2 * skill) press[A.dir < 0 ? 'sr' : 'sl'] = 1 } }
  return { press, hold, x }
}
