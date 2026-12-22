/** Caravan run: three tracks, jump and change lanes, pick up supplies, and choose at every fork — quiet road or rich road. */
import { base, emit, addCombo, clamp } from './kit.js'

export const HEARTS = 4
export function init(seed, { hard = 0 } = {}) {
  const s = Object.assign(base(seed, 55), { lane: 1, y: 0, vy: 0, z: 0, v: 24, hearts: HEARTS, inv: 0, loot: 0, lootAll: 0, hits: 0, things: [], forks: 0, rich: false, hard, slide: 0, laneX: 1 })
  let z = 55; const end = 24 * 55 + 420
  while (z < end) {
    const fork = Math.floor(z / 420) > Math.floor((z - 40) / 420)
    if (fork) { s.things.push({ k: 'fork', z, rich: s.r.int(2) ? 0 : 2 }); z += 60; continue }
    const block = s.r.int(3), k = s.r() < 0.55 ? 'rock' : s.r() < 0.55 ? 'log' : 'branch', two = s.r() < 0.25 + 0.1 * hard
    s.things.push({ k, z, lane: block }); if (two) s.things.push({ k: 'rock', z, lane: (block + 1 + s.r.int(2)) % 3 })
    const gl = (block + 1 + s.r.int(2)) % 3; if (s.r() < 0.75) for (let i = 0; i < 4; i++) s.things.push({ k: 'loot', z: z + 9 + i * 4.5, lane: gl, hi: s.r() < 0.12 })
    z += s.r.range(26, 38) - 2 * hard
  }
  s.things.sort((a, b) => a.z - b.z); return s
}
export function step(s, inp, dt) {
  if (s.over) return
  s.t += dt; s.inv = Math.max(0, s.inv - dt); s.slide = Math.max(0, s.slide - dt); s.v = 24 + s.t * 0.24; s.z += s.v * dt * (s.inv > 0.9 ? 0.45 : 1)
  if (inp.press.up || inp.press.left) { if (s.lane > 0) { s.lane--; emit(s, 'step') } } if (inp.press.down || inp.press.right) { if (s.lane < 2) { s.lane++; emit(s, 'step') } }
  if (inp.tap) { const l = clamp(Math.floor(((inp.tap.y - 0.4) / 0.55) * 3), 0, 2); if (inp.tap.y > 0.4 && l !== s.lane) { s.lane = l; emit(s, 'step') } else if (s.y === 0) { s.vy = 21; emit(s, 'jump') } }
  s.laneX += (s.lane - s.laneX) * Math.min(1, dt * 14)
  if (inp.press.a && s.y === 0) { s.vy = 21; emit(s, 'jump') } if (inp.press.b && s.y === 0) { s.slide = 0.65; emit(s, 'roll') } if (inp.hold.b && s.y === 0) s.slide = Math.max(s.slide, 0.12)
  if (s.vy || s.y) { s.y = Math.max(0, s.y + s.vy * dt); s.vy = s.y ? s.vy - 56 * dt : 0 }
  for (const t of s.things) {
    if (t.done || t.z > s.z + 2) continue
    if (t.k === 'fork') { t.done = true; s.forks++; s.rich = s.lane === t.rich; emit(s, 'fork', { rich: s.rich }); if (s.rich) for (const o of s.things) if (o.z > t.z && o.z < t.z + 330) { if (o.k === 'loot') o.gold = true } else continue; else for (const o of s.things) if (o.z > t.z && o.z < t.z + 330 && o.k !== 'loot' && o.k !== 'fork' && s.r() < 0.45) o.done = true; continue }
    if (t.z < s.z - 2) { t.done = true; if (t.k === 'loot') s.lootAll++; continue }
    if (t.lane !== s.lane || Math.abs(s.laneX - s.lane) > 0.45) continue
    if (t.k === 'loot') { t.done = true; s.lootAll++; s.loot++; addCombo(s); s.score += (t.gold ? 30 : 15) + Math.min(20, s.combo); emit(s, 'coin', { gold: t.gold }) }
    else if (s.inv <= 0 && !(t.k === 'log' && s.y > 1.1) && !(t.k === 'branch' && s.slide > 0)) { t.done = true; s.hearts--; s.hits++; s.combo = 0; s.inv = 1.3; emit(s, 'ouch'); if (s.hearts <= 0) { s.over = true; emit(s, 'down'); return } }
  }
  if (s.t >= s.dur) { s.over = true; s.home = true; emit(s, 'win') }
}
export const boost = (s) => { s.hearts = Math.min(HEARTS, s.hearts + 1); s.inv = 4; s.score += 100 }
export function result(s) { const l = s.loot / Math.max(1, s.lootAll); return { q: clamp((s.home ? 0.45 : 0.4 * (s.t / s.dur)) + 0.3 * (Math.max(0, s.hearts) / HEARTS) + 0.3 * Math.min(1, l * 1.35), 0, 1), score: s.score + (s.home ? 200 + s.hearts * 60 : 0), lines: [s.home ? 'ถึงที่หมาย' : 'รถเสียกลางทาง', `เสบียง ${s.loot}/${s.lootAll} · ชน ${s.hits}`] } }
export function bot(s, skill, rnd) {
  const press = {}, ahead = s.things.filter((t) => !t.done && t.z > s.z && t.z < s.z + 9 + 12 * skill), bad = (l) => ahead.find((t) => t.lane === l && t.k !== 'loot' && t.k !== 'fork'), b = bad(s.lane)
  if (b && b !== s.bb) { s.bb = b; s.bo = rnd() < 0.3 + skill * 0.69 }
  if (b && s.bo) { const near = b.z - s.z; if (b.k === 'log' && near < 7) press.a = 1; else if (b.k === 'branch' && near < 7) press.b = 1; else if (b.k === 'rock') { const o = [s.lane - 1, s.lane + 1].filter((l) => l >= 0 && l < 3 && !bad(l)); if (o.length) press[o[0] < s.lane ? 'up' : 'down'] = 1 } }
  else if (!b && rnd() < skill * 0.12) { const l = ahead.find((t) => t.k === 'loot'); if (l && l.lane !== s.lane && !bad(s.lane + Math.sign(l.lane - s.lane))) press[l.lane < s.lane ? 'up' : 'down'] = 1 }
  return { press }
}
