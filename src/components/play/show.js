/**
 * Game juice, second part (owner 26 Dec 2026, his points 1 to 6): the near miss, life bars that run after the blow, a boss at half its life, treasure
 * that shines by how much is in it, monsters that come in by kind, weather by land. Looks only, like juice.js: nothing here changes a number of a game.
 */
import { aura, bar, deathOf, img, text } from '../arcade/paint'
import { SHEETS } from '../../lib/spriteSheets'
import { sfx } from '../../lib/sfx'

/** everything these shows remember belongs to one run */
export const freshShow = (V) => { V.lb = V.halfs = V.arr = null; V.nearT = -9 }

/* ---------- 1. the near miss ---------- */
/** a blow has just missed him: a breath of slow motion and a word; at most once in a while, or it means nothing */
export function close(V, x, y, r, word = 'CLOSE!') {
  if (V.t - (V.nearT ?? -9) < 1.4) return false; V.nearT = V.t; const fx = V.fx; sfx('graze'); sfx('whoosh'); if (!V.calm) V.slow = Math.max(V.slow || 0, 0.2)
  fx.ring(x, y, { r, c: '#e0f2fe', w: 8, life: 0.45 }); fx.ring(x, y, { r: r * 0.6, c: '#67e8f9', w: 5, life: 0.35 }); fx.spark(x, y, { n: 12, sp: 200, colors: ['#e0f2fe', '#67e8f9'], life: 0.35, grav: 0, up: 0 }); fx.text(x, y - r * 0.9, word, { c: '#a5f3fc', size: 24, life: 0.9 }); return true
}

/* ---------- 2. life bars ---------- */
/** the life that was just lost stays pale for a moment, then runs down; the bar shakes with the blow, a boss's bar more. id = one bar */
export function life(g, V, id, x, y, w, h, p, c, { boss = false, lag = '#fff7d6', seg = 0 } = {}) {
  p = Math.max(0, Math.min(1, p)); const L = (V.lb ??= new Map()); let q = L.get(id); if (!q) { if (L.size > 200) L.clear(); L.set(id, (q = { v: p, p, s: 0, hold: 0, t: V.t })) }
  const dt = Math.max(0, Math.min(0.05, V.t - q.t)); q.t = V.t; if (p < q.p - 1e-4) { q.s = 0.26; q.hold = 0.24 } q.p = p; q.s = Math.max(0, q.s - dt); q.hold = Math.max(0, q.hold - dt); if (p >= q.v) q.v = p; else if (!q.hold) q.v = Math.max(p, q.v - dt * Math.max(0.35, (q.v - p) * 5))
  const sx = V.calm || !q.s ? 0 : Math.sin(V.t * 75) * (q.s / 0.26) * (boss ? 4.5 : 1.8); bar(g, x + sx, y, w, h, q.v, lag); g.fillStyle = q.s > 0.19 ? '#fff' : c; g.fillRect(x + sx, y, w * p, h); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x + sx, y, w * p, Math.max(1, h * 0.3)); if (seg) { g.fillStyle = '#0b1220'; for (let i = 1; i < seg; i++) g.fillRect(x + sx + (w * i) / seg - 1, y, 2, h) } return sx
}

/* ---------- 3. a boss at half its life ---------- */
/** its armour bursts; (x, y) = its middle, h = its height */
export function burstArmour(V, x, y, h, word = null) { const fx = V.fx; sfx('snap'); fx.gv('shieldshatter', x, y, h * 1.35, { life: 0.6 }); fx.gv('critflash', x, y, h * 1.1, { life: 0.4, delay: 0.08 }); fx.spark(x, y, { n: 34, sp: 420, size: 5, colors: ['#cbd5e1', '#94a3b8', '#fff', '#fca5a5'] }); fx.ring(x, y, { r: h * 1.1, c: '#f43f5e', w: 14, life: 0.6 }); fx.pow(16, 0.12); if (word) fx.text(Math.max(96, Math.min(V.w - 96, x)), Math.max(70, y - h * 0.75), word, { c: '#fca5a5', size: 26, life: 1.3 }) }
/** watches a boss that has no second form of its own; says once when it is half beaten, true from then on */
export function half(V, id, p, x, y, h) { const B = (V.halfs ??= {}); if (p > 0.5 || p <= 0) return false; if (!B[id]) { B[id] = 1; sfx('roar'); fx0(V).light('#ef4444', 0.35); if (!V.calm) V.slow = Math.max(V.slow || 0, 0.3); burstArmour(V, x, y, h, 'HALF DOWN!') } return true }
const fx0 = (V) => V.fx
/** how a wounded boss looks: red in beats */
export const sore = (V) => (V.calm || Math.sin(V.t * 6) > 0.35 ? '#ef4444' : null)
export const embers = (g, V, x, y, h) => { if (!V.calm) aura(g, 'burnsparks', x, y, h, V.t, { alpha: 0.45 }) }

/* ---------- 4. treasure ---------- */
export const TIERS = [{ c: '#fde68a', th: '' }, { c: '#38bdf8', th: 'NICE!' }, { c: '#c084fc', th: 'RARE!' }, { c: '#fde047', th: 'JACKPOT!' }]
/** a chest in the field opens: the fuller, the longer the light. c = a square of the field */
export function treasure(V, x, y, c, tier) { const T = TIERS[tier], fx = V.fx; fx.still('tk_chest', x, y + c * 0.4, c * (0.95 + tier * 0.12), { life: 0.9 + tier * 0.25 }); fx.rays(x, y - c * 0.1, { c: T.c, r: c * (0.9 + tier * 0.55), n: 8 + tier * 3, life: 0.7 + tier * 0.35 }); if (!tier) return; sfx(tier > 2 ? 'levelup' : 'perfect'); fx.ring(x, y, { r: c * (1 + tier * 0.4), c: T.c, w: 6 + tier * 3, life: 0.5 }); fx.text(x, y - c * 1.05, T.th, { c: T.c, size: 20 + tier * 5, life: 1.2, up: 26 }); if (tier > 1) { fx.gv('levelupglow', x, y + c * 0.45, c * 2, { life: 1, foot: true }); fx.light(T.c, 0.2 + tier * 0.06); if (!V.calm) V.slow = Math.max(V.slow || 0, 0.12 * tier) } }

/* ---------- 5. how a monster comes in ---------- */
/** spirits and flyers step out of a portal, heavy ones break out of the ground, soft ones fall from above, the rest leaps in */
export const arriveOf = (id) => ({ soul: 'portal', crumble: 'rise', melt: 'fall' })[deathOf(id)] || 'leap'
const ease = (u) => 1 - (1 - u) ** 3
/** draws one monster on its way in: u 0…1, (x, y) = its feet, h = its height, draw() = the monster as it always stands there */
export function pose(g, V, how, u, x, y, h, draw, dir = 1) {
  if (u >= 1 || V.calm) { draw(); return } u = Math.max(0, u); g.save()
  if (how === 'portal') { const im = img('gv/darkvortex'), sp = SHEETS['gv/darkvortex'], z = h * 1.25; if (im && sp) { const f = Math.min(sp.n - 1, Math.floor(u * sp.n)); g.drawImage(im, f * sp.w, 0, sp.w, sp.h, x - z / 2, y - h * 0.5 - z / 2, z, z) } const e = ease(Math.max(0, (u - 0.25) / 0.75)); g.globalAlpha *= Math.min(1, e * 1.6); g.translate(x, y - h * 0.4); g.scale(0.15 + 0.85 * e, 0.15 + 0.85 * e); g.rotate((1 - e) * 1.2); g.translate(-x, -(y - h * 0.4)); draw() }
  else if (how === 'rise') { g.beginPath(); g.rect(x - h * 2, y - h * 3, h * 4, h * 3 + h * 0.1); g.clip(); g.translate(Math.sin(V.t * 60) * (1 - u) * h * 0.04, h * (1 - ease(u))); draw() }
  else if (how === 'fall') { g.globalAlpha *= Math.min(1, u * 5); if (u < 0.75) { const q = u / 0.75; g.translate(0, -h * 2.4 * (1 - q * q)) } else { const s = Math.sin(((u - 0.75) / 0.25) * Math.PI) * 0.24; g.translate(x, y); g.scale(1 + s, 1 - s); g.translate(-x, -y) } draw() }
  else { g.globalAlpha *= Math.min(1, u * 4); g.translate(dir * h * 1.7 * (1 - u), -Math.sin(u * Math.PI) * h * 0.9); draw() }
  g.restore()
}
/** the mark on the ground a moment before */
export function mark(g, V, x, y, h) { const u = 0.5 + Math.sin(V.t * 26) * 0.5; g.save(); g.globalAlpha = 0.45 + u * 0.4; g.strokeStyle = '#ef4444'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, h * 0.42, h * 0.16, 0, 0, 7); g.stroke(); g.fillStyle = 'rgba(239,68,68,.25)'; g.fill(); text(g, '!', x, y - h * 0.4, h * 0.42, '#fde047'); g.restore() }
/** one of a room's monsters, from the moment it is first seen: mark, way in, dust. A boss scene holds it back */
export function enter(g, V, f, i, mon, x, y, h, draw) {
  if (V.calm) { draw(); return } const A = (V.arr ??= {}), q = (A[f] ??= { t: V.t + 0.05 + i * 0.07 }); if (V.intro) q.t = V.t + 0.05 + i * 0.07; const t = V.t - q.t; if (t > 0.62) { draw(); return } if (t < 0) return; if (t < 0.2) { mark(g, V, x, y, h); return }
  const how = arriveOf(mon); if (!q.on) { q.on = 1; if (how === 'rise') { V.fx.gv('rockeruption', x, y - h * 0.3, h * 1.1, { life: 0.45 }); V.fx.smoke(x, y, { n: 4, r: h * 0.12, spread: h * 0.7, c: '#a8a29e' }) } } const u = (t - 0.2) / 0.42; if (u > 0.75 && !q.off) { q.off = 1; if (how !== 'portal' && how !== 'rise') V.fx.smoke(x, y, { n: 3, r: h * 0.1, spread: h * 0.5 }) } pose(g, V, how, u, x, y, h, draw, i % 2 ? 1 : -1)
}
/** the hole in the air a wave comes out of; on 0…1 */
export function gate(g, V, x, y, z, on) { const im = img('gv/darkvortex'), sp = SHEETS['gv/darkvortex']; if (!im || !sp || on <= 0) return; const f = 3 + (Math.floor(V.t * 9) % 4); g.save(); g.globalAlpha *= 0.85 * Math.min(1, on); g.drawImage(im, f * sp.w, 0, sp.w, sp.h, x - z / 2, y - z / 2, z, z); g.restore() }

/* ---------- 6. weather ---------- */
/** n = how much of it · the colours are pale and thin on purpose: nobody may take rain for a shot or a leaf for a coin */
export const WEATHER = {
  meadow: { k: 'leaf', n: 20, c: ['#fbcfe8', '#fff', '#bbf7d0'], vx: 34, vy: 26 }, forest: { k: 'leaf', n: 26, c: ['#86efac', '#4ade80', '#a3e635'], vx: 22, vy: 34 }, mine: { k: 'mote', n: 30, c: ['#cbd5e1', '#94a3b8'], vx: 6, vy: 8 }, swamp: { k: 'rain', n: 60, c: ['#cfe8f5', '#9cc3da'], vx: -120, vy: 760 },
  desert: { k: 'sand', n: 40, c: ['#fff3c4', '#a8742a', '#fde68a'], vx: 420, vy: 22 }, snow: { k: 'flake', n: 60, c: ['#fff'], vx: -18, vy: 52 }, volcano: { k: 'ember', n: 38, c: ['#fb923c', '#fde047', '#ef4444'], vx: 14, vy: -58 }, shadow: { k: 'mote', n: 34, c: ['#c4b5fd', '#a78bfa'], vx: 8, vy: -14, flash: 11 },
}
/** much = 0…1, less where it could hide something */
export function weather(g, V, land, dt, much = 1) {
  const W = WEATHER[land]; if (!W || V.calm) return; const n = Math.round(W.n * much * Math.min(2.2, Math.max(1, Math.sqrt((V.w * V.h) / 330000)))); if (V.wxk !== land || V.wx?.length !== n) { V.wxk = land; V.wx = Array.from({ length: n }, (_, i) => [Math.random(), Math.random(), 0.5 + Math.random() * 0.7, i % W.c.length, Math.random() * 7]) } g.save()
  for (const q of V.wx) {
    q[0] += (W.vx * q[2] * dt) / V.w; q[1] += (W.vy * q[2] * dt) / V.h; if (q[0] > 1.05) q[0] = -0.05; if (q[0] < -0.05) q[0] = 1.05; if (q[1] > 1.04) { q[1] = -0.04; q[0] = Math.random() } if (q[1] < -0.04) { q[1] = 1.04; q[0] = Math.random() }
    const s = Math.sin(V.t * 1.8 + q[4]), x = q[0] * V.w + (W.k === 'rain' || W.k === 'sand' ? 0 : s * 14), y = q[1] * V.h, z = q[2]; g.fillStyle = g.strokeStyle = W.c[q[3]]
    if (W.k === 'rain') { g.globalAlpha = 0.5 * z; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4 * z, y - 25 * z); g.stroke() } else if (W.k === 'sand') { g.globalAlpha = 0.42 * z; g.fillRect(x, y, 34 * z, 2.5) }
    else if (W.k === 'leaf') { const a = Math.abs(s); g.globalAlpha = 0.35; g.fillStyle = '#0b1220'; g.fillRect(x + 1, y + 2, 3 + 7 * a * z, 5 * z); g.globalAlpha = 0.8; g.fillStyle = W.c[q[3]]; g.fillRect(x, y, 3 + 7 * a * z, 5 * z) }
    else if (W.k === 'flake') { const e = 4.4 * z; g.globalAlpha = 0.3; g.fillStyle = '#3b6d94'; g.fillRect(x - 1, y - 1, e + 2, e + 2); g.globalAlpha = 0.9; g.fillStyle = '#fff'; g.fillRect(x, y, e, e) } else if (W.k === 'ember') { g.globalAlpha = 0.22; g.fillRect(x - 2, y - 2, 4 * z + 4, 4 * z + 4); g.globalAlpha = 0.7 + 0.25 * s; g.fillRect(x, y, 4 * z, 4 * z) } else { g.globalAlpha = 0.16 + 0.1 * s; g.fillRect(x - 2, y - 2, 4 * z + 4, 4 * z + 4); g.globalAlpha = 0.45 + 0.3 * s; g.fillRect(x, y, 4 * z, 4 * z) }
  }
  // far lightning: one soft glow now and then, never a flicker
  if (W.flash) { const u = (V.t % W.flash) / 0.7; if (u < 1) { g.globalAlpha = 0.13 * Math.sin(u * Math.PI); g.fillStyle = '#c4b5fd'; g.fillRect(0, 0, V.w, V.h) } } g.restore()
}
