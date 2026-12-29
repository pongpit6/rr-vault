/**
 * Walking the land behind the Gate. Ground is drawn once from corner tiles, everything standing on it is sorted by its
 * foot, so one can walk behind a tree; houses, chests and people cannot be walked through. Names stand in their own layer
 * above everything and show when he is near. Partners follow in his steps, spaced by distance. Hold a finger (or the mouse) to walk towards it, tap a place to go there around
 * things, tap a person or thing to go and use it; arrows or WASD and E on a keyboard. Positions live in refs; React only
 * draws what changes. Between the roofs he hangs on his kite where the wind blows (lib/dg/wind.js); a tap on another roof flies there if the wind goes that way. On ice he slides until something stops him (lib/dg/maps.js slide); a button takes him back to the shore. What the things do is the parent's business (GameTab): onUse(ent), onTouch(ent), onLeave(exit).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Mon, Cel, standSize } from './shared'
import { artTop } from './art'
import Life from './Life'
import Hero from './Hero'
import { CELL, PROP, MAPS, build, tile, walkable, exitAt, exitSpot, findPath, tidal, icy, slide, cellAt, midOf, iceReach } from '../../lib/dg/maps'
import { beltAt, beltDir, isFast, firm, struck, hammerAt, clear, PACE, rideStep, sway, trunkBox, inTrunk, SLOW, FAST, LEAN } from '../../lib/dg/works'
import { zones, ridePlan, hint } from '../../lib/dg/zones'
import { inLight } from '../../lib/dg/light'
import { railsOf, spotAt, board, pump, against, turnBack, roll, ahead, TOP, BEATS, NEED } from '../../lib/dg/rails'
import { launch, rollBall, aimDots, PULL } from '../../lib/dg/snowball'
import { MARKS } from '../../lib/dg/decor'
import { lanesOf, takeOff, atEdge, begin, glide, follow, lean, trip, wayBy, ready, isVoid, fanHint, roofAt } from '../../lib/dg/wind'
import { zoomOf, halfOf } from './Field'
import { sfx } from '../../lib/sfx'
import * as fx from '../../lib/fx'
import { motionOn } from '../../lib/juice'

const WALK = 138, RUN = PACE, img0 = {}
const pic = (n) => (img0[n] ??= new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `./sprites/${n}.png` }))

/** grounds of the later lands: public/sprites/dw_g_*.png, four textures of 64 px side by side */
const INSIDE = new Set(['works', 'twin', 'glass', 'train'])
export async function paint(cv, m, grown) {
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false
  if (m.set === 'roof') return roofs(g, m, await pic('dw_roofs'), m.plaza && await pic('dw_t_plaza'))
  if (INSIDE.has(m.set)) return halls(g, m, await pic(`dw_g_${m.set}`), m.seas && await pic('dw_t_water'), (m.set === 'train' || m.planks) && await pic('dw_roofs'))
  const [base, water, stone, ice] = await Promise.all([m.set !== 'roof' && pic(`dw_t_${m.set}`), (m.water || m.seas) && pic(m.seas ? 'dw_t_sea' : 'dw_t_water'), (m.plaza) && pic('dw_t_plaza'), m.ice && pic('dw_ice')]); if (!base && m.set !== 'roof') return
  if (INSIDE.has(m.set)) return
  const put = (t, i, x, y) => g.drawImage(t, (i % 4) * 32, (i >> 2) * 32, 32, 32, x * 32, y * 32, 32, 32)
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { put(base, tile(m.low, x, y), x, y); const s = tile(m.stone, x, y), w = tile(m.wet, x, y); if (stone && s < 15) put(stone, s, x, y); if (water && w < 15) put(water, w, x, y) }
  // small marks so that large lawns do not look like wallpaper
  let r = m.seed * 131; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647 }
  const col = m.set === 'cave' ? ['#4b5a78', '#333f58'] : m.set === 'deep' ? ['#167a68', '#0b3f3b'] : m.set === 'sand' ? ['#eccb7d', '#fff3c4'] : m.set === 'snow' ? ['#c9dcf0', '#ffffff'] : ['#5fbf56', '#2f7d3a']
  for (let i = 0; i < m.w * m.h * 0.9; i++) { const x = rnd() * m.px, y = rnd() * m.py; if ((m.g[y >> 5]?.[x >> 5] === '.') === (m.set === 'cave')) continue; g.fillStyle = col[i % 2]; if (m.set === 'cave') g.fillRect(x | 0, y | 0, 3, 1); else { g.fillRect(x | 0, y | 0, 1, 3); g.fillRect((x | 0) + 2, (y | 0) + 1, 1, 2) } }
  if (ice) frost(g, m, ice, rnd)
  marks(g, m, await pic('dw_marks16')); if (m.rails) rails(g, m)
  if (m.id === 'town' && grown < 2) { g.fillStyle = '#3f7d46'; for (let i = 0; i < 90; i++) { const x = 360 + rnd() * 400, y = 200 + rnd() * 330; g.fillRect(x | 0, y | 0, 2, 5); g.fillRect((x | 0) + 3, (y | 0) + 2, 1, 3) } }
}

/** quiet things flat on the ground: leaves, pebbles, shells, hollows in the snow; only where the whole mark lies on one kind of ground */
function marks(g, m, tex) {
  const K = MARKS[m.set]; if (!tex || !K) return; let r = m.seed * 977 + 13; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647 }, at = (x, y) => m.g[Math.floor(y / 32)]?.[Math.floor(x / 32)], put = []
  for (let i = 0; i < (m.w * m.h) / 3; i++) {
    const x = rnd() * m.px, y = rnd() * m.py, q = rnd(), f = rnd(), c = at(x, y), L = K[c]; if (!L || put.some(([a, b]) => Math.abs(a - x) < 74 && Math.abs(b - y) < 46)) continue
    if (![[-24, -17], [24, -17], [-24, 17], [24, 17], [0, -17], [0, 17]].every(([a, b]) => at(x + a, y + b) === c) || (m.set !== 'cave' && tile(m.low, Math.floor(x / 32), Math.floor(y / 32)) % 15 !== 0)) continue
    const k = L[Math.floor(q * L.length)]; put.push([x, y]); g.save(); g.translate(Math.round(x), Math.round(y)); if (f < 0.5) g.scale(-1, 1); g.globalAlpha = c === '#' || c === 'i' ? 0.6 : 0.85; g.drawImage(tex, (k % 8) * 48, (k >> 3) * 34, 48, 34, -24, -17, 48, 34); g.restore()
  }
}
/** the old rails: gravel, sleepers, two rails; planks and posts over the water */
function rails(g, m) {
  const T = railsOf(m); let r = m.seed * 313; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647 }, wet = (x, y) => '~='.includes(m.g[Math.floor(y / 32)]?.[Math.floor(x / 32)]), box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h) }
  const along = (st, f) => T.E.forEach((e, i) => { for (let u = 0; u <= e.len; u += st) f(spotAt(T, i, u), u, e) })
  along(5, (q) => { for (let k = 0; k < 2; k++) { const o = (rnd() - 0.5) * 34, x = q.x - q.dy * o, y = q.y + q.dx * o * 0.9; if (!wet(x, y)) box(['#6b5a48', '#8a7459', '#554636', '#9c8a70'][Math.floor(rnd() * 4)], x, y, rnd() < 0.4 ? 3 : 2, 2) } })
  along(11, (q) => { const h = Math.abs(q.dx) > 0.8, v = Math.abs(q.dy) > 0.8, w = wet(q.x, q.y); if (w) { box('rgba(8,30,60,.4)', q.x - 16, q.y + 10, 32, 6) }
    if (h) { box('#2e1d14', q.x - 3, q.y - 14, 6, 29); box('#6b452c', q.x - 2, q.y - 13, 4, 26); box('#8f6240', q.x - 2, q.y - 13, 1, 26) } else if (v) { box('#2e1d14', q.x - 15, q.y - 3, 30, 6); box('#6b452c', q.x - 14, q.y - 2, 28, 4); box('#8f6240', q.x - 14, q.y - 2, 28, 1) } else for (let k = -14; k <= 14; k += 2) { box('#2e1d14', q.x - q.dy * k - 3, q.y + q.dx * k * 0.95 - 2, 6, 5) }
    if (!h && !v) for (let k = -13; k <= 13; k += 2) box('#6b452c', q.x - q.dy * k - 2, q.y + q.dx * k * 0.95 - 1, 4, 3) })
  for (const o of [-8, 8]) { along(1.5, (q) => box('#231a1c', q.x - q.dy * o - 2, q.y + q.dx * o * 0.95 - 1, 4, 4)); along(1.5, (q) => box('#8a5a44', q.x - q.dy * o - 1, q.y + q.dx * o * 0.95 - 1, 2, 2)); along(1.5, (q, u) => { if (Math.floor(u / 9) % 5) box('#c9b8ac', q.x - q.dy * o - 1, q.y + q.dx * o * 0.95 - 1, 2, 1) }) }
  along(26, (q) => { if (rnd() < 0.45 && !wet(q.x, q.y)) { const o = (rnd() - 0.5) * 26, x = q.x - q.dy * o, y = q.y + q.dx * o; for (let k = 0; k < 4; k++) box(['#3f8f45', '#5fb75a', '#2f6e3a'][k % 3], x + k * 2 - 4, y - 3 - (k % 3), 2, 4 + (k % 3)) } })
}

/** factory, village, library and train: floors from one sheet, fronts under walls and floors, edges over the pit */
function halls(g, m, tex, water, tin) {
  if (!tex) return
  const T = m.set === 'train', K = m.set === 'works', V = m.set === 'twin', c = (x, y) => m.g[y]?.[x], floor = (q) => q !== undefined && !'vw'.includes(q), box = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h) }
  const cell = (i, x, y, X = x, Y = y, t = tex) => g.drawImage(t, i * 64 + (((X % 2) + 2) % 2) * 32, (((Y % 2) + 2) % 2) * 32, 32, 32, x * 32, y * 32, 32, 32), then = V && !m.high
  let r = m.seed * 77; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647 }
  g.clearRect(0, 0, m.px, m.py)
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const q = c(x, y), X = x * 32, Y = y * 32
    if (q === 'v') {
      let k = 0; for (let j = 1; j <= 3; j++) if (floor(c(x, y - j))) { k = j; break }
      if (T) { if (k && k < 3) { cell(2, x, y, x, k - 1); box(`rgba(6,10,20,${k === 1 ? 0.25 : 0.45})`, X, Y, 32, 32); if (k === 2) box('#05070c', X, Y + 27, 32, 5) } continue }
      cell(3, x, y); if (k) { g.globalAlpha = k === 3 ? 0.5 : 1; cell(2, x, y, x, k - 1); g.globalAlpha = 1; box(`rgba(16,6,8,${[0.3, 0.55, 0.7][k - 1]})`, X, Y, 32, 32); if (k === 1) box('rgba(0,0,0,.4)', X, Y, 32, 6) } continue
    }
    if (q === 'w' || q === 'p') {
      const d = floor(c(x, y + 1)) || c(x, y + 1) === 'p' ? 1 : floor(c(x, y + 2)) ? 2 : 0
      if (q === 'p') { cell(0, x, y); box('rgba(120,190,255,.34)', X, Y, 32, 32); box('#d8a94a', X, Y, 32, 3); box('#d8a94a', X, Y + 29, 32, 3); box('rgba(255,255,255,.55)', X + 6, Y + 6, 3, 16); box('rgba(255,255,255,.35)', X + 12, Y + 10, 2, 14); continue }
      if (T || K) { cell(2, x, y); if (K && y === 0) box('rgba(10,4,8,.45)', X, Y, 32, 32) } else if (d) { cell(2, x, y, x, d === 1 ? 1 : 0); if (d === 2) box('#6b4423', X, Y, 32, 4) } else { box('#150e22', X, Y, 32, 32); box('#1e1530', X + 2, Y + 2, 28, 28) }
      continue
    }
    if (V) { cell(q === ',' ? (then ? 3 : 1) : then ? 2 : 0, x, y); if (q === '=') cell(1, x, y, x, y, tin); continue }
    if (m.id === 'top') { if (q === ',') cell(1, x, y); else { cell(0, x, y, x, y, tin); box('rgba(20,60,52,.55)', X, Y, 32, 32) } continue }
    if (T && q === ',') { const up = c(x, y - 1) === ',', dn = c(x, y + 1) === ',', side = c(x - 1, y) === ',' || c(x + 1, y) === ','; if (side && (!up || !dn)) g.drawImage(tex, (x % 2) * 32, up ? 32 : 0, 32, 32, X, Y, 32, 32); else g.drawImage(tex, (x % 2) * 32, 16, 32, 32, X, Y, 32, 32); continue }
    cell(q === ',' ? 1 : q === 'n' ? 3 : T ? 1 : 0, x, y)
    if (q === 'n') for (let i = 0; i < 2; i++) if (rnd() < 0.5) { const s = rnd() < 0.18 ? 2 : 1, a = X + Math.floor(rnd() * 28) + 1, b = Y + Math.floor(rnd() * 28) + 1; box(['#ffffff', '#fde68a', '#bfdbfe'][Math.floor(rnd() * 3)], a, b, s, s) }
  }
  if (V) {
    if (water) for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const w = tile(m.wet, x, y); if (w < 15 && c(x, y) !== '=') g.drawImage(water, (w % 4) * 32, (w >> 2) * 32, 32, 32, x * 32, y * 32, 32, 32) }
    // grass grows over the edge of the road
    const col = then ? ['#8fc257', '#6fa544'] : ['#8f9a80', '#76826c']
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { if (c(x, y) !== ',') continue; const X = x * 32, Y = y * 32; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const o = c(x + i, y + j); if (o !== '.' && o !== 'h') continue; for (let k = 0; k < 32; k += 4) { const d = 2 + Math.floor(rnd() * 4); g.fillStyle = col[0]; if (i) g.fillRect(i < 0 ? X : X + 32 - d, Y + k, d, 4); else g.fillRect(X + k, j < 0 ? Y : Y + 32 - d, 4, d); if (rnd() < 0.4) { g.fillStyle = col[1]; if (i) g.fillRect(i < 0 ? X + d : X + 31 - d, Y + k, 1, 3); else g.fillRect(X + k, j < 0 ? Y + d : Y + 31 - d, 3, 1) } } } }
    // what is a way in the other time shows as a thin trace
    const o = build(m.id, m.high ? 0 : 1); g.fillStyle = then ? 'rgba(90,80,70,.5)' : 'rgba(255,214,140,.75)'
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (o.g[y][x] === '=' && c(x, y) !== '=') for (let k = 2; k < 32; k += 8) { g.fillRect(x * 32 + k, y * 32 + 6, 3, 2); g.fillRect(x * 32 + k + 2, y * 32 + 24, 3, 2) }
    return
  }
  // shadow under walls, rails over the pit
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const q = c(x, y); if (!floor(q) || q === 'b') continue; const X = x * 32, Y = y * 32, pit = (i, j) => c(x + i, y + j) === 'v', wall = (i, j) => 'wp'.includes(c(x + i, y + j) ?? 'w')
    if (c(x, y - 1) === 'w') { box('rgba(0,0,0,.34)', X, Y, 32, 5); box('rgba(0,0,0,.16)', X, Y + 5, 32, 5) }
    if (!T && wall(-1, 0)) box('rgba(0,0,0,.26)', X, Y, 4, 32); if (!T && wall(1, 0)) box('rgba(0,0,0,.26)', X + 28, Y, 4, 32); if (!T && c(x, y + 1) === 'w') box('rgba(0,0,0,.3)', X, Y + 28, 32, 4)
    const [a, b, e] = T ? ['#d8a94a', '#7a5320', '#1c1410'] : ['#c98a3a', '#7d4a1c', '#1a1216']
    if (pit(0, -1)) { box(e, X, Y, 32, 5); box(b, X, Y, 32, 4); box(a, X, Y, 32, 1) } if (pit(0, 1)) { box(e, X, Y + 26, 32, 6); box(b, X, Y + 27, 32, 4); box(a, X, Y + 27, 32, 1) }
    if (pit(-1, 0)) { box(e, X, Y, 5, 32); box(b, X, Y, 4, 32); box(a, X, Y, 1, 32) } if (pit(1, 0)) { box(e, X + 27, Y, 5, 32); box(b, X + 28, Y, 4, 32); box(a, X + 30, Y, 1, 32) }
  }
}

/** the city on the roofs: far below the lights of the streets, house fronts under the edge of every roof, tin and planks on top */
function roofs(g, m, tex, stone) {
  if (!tex) return
  const c = (x, y) => m.g[y]?.[x] ?? 'v', solid = (x, y) => c(x, y) !== 'v', inR = (x, y) => m.roofs.some(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h), cell = (i, x, y, X = x, Y = y) => g.drawImage(tex, i * 64 + (((X % 2) + 2) % 2) * 32, (((Y % 2) + 2) % 2) * 32, 32, 32, x * 32, y * 32, 32, 32), box = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h) }
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (solid(x, y)) continue; cell(3, x, y); box('rgba(16,12,40,.34)', x * 32, y * 32, 32, 32)
    let k = 0; for (let j = 1; j <= 3; j++) if (solid(x, y - j)) { k = j; break }
    if (k && inR(x, y - k)) { g.globalAlpha = k === 3 ? 0.55 : 1; cell(2, x, y, x, k - 1); g.globalAlpha = 1; const G = g.createLinearGradient(0, y * 32, 0, y * 32 + 32), a = [0.18, 0.4, 0.62][k - 1], b = [0.4, 0.62, 1][k - 1]; G.addColorStop(0, `rgba(24,17,52,${a})`); G.addColorStop(1, `rgba(28,22,60,${k === 3 ? 0 : b})`); g.fillStyle = G; g.fillRect(x * 32, y * 32, 32, 32); if (k === 1) box('rgba(10,6,24,.5)', x * 32, y * 32, 32, 7) } else if (k === 1) box('rgba(10,6,24,.32)', x * 32, y * 32, 32, 12)
  }
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const q = c(x, y); if (q === 'v') continue; const plank = q === ',', X = x * 32, Y = y * 32; cell(plank ? 1 : 0, x, y); if (!plank) box('rgba(255,244,214,.05)', X, Y, 32, 32)
    if (plank) { for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const o = c(x + i, y + j); if (o === ',' || o === 'v') continue; box('#33201a', i > 0 ? X + 30 : X, j > 0 ? Y + 30 : Y, i ? 2 : 32, j ? 2 : 32) } }
  }
  if (stone) for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const s = tile(m.stone, x, y); if (s < 15) g.drawImage(stone, (s % 4) * 32, (s >> 2) * 32, 32, 32, x * 32, y * 32, 32, 32) }
  // the edge of every roof: a low wall with a light top; planks over the gap get a rope instead
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (!solid(x, y)) continue; const X = x * 32, Y = y * 32, R = inR(x, y), v = (i, j) => !solid(x + i, y + j) && x + i >= 0 && y + j >= 0 && x + i < m.w && y + j < m.h
    if (!R) { for (const s of [-1, 1]) if (v(s, 0) || v(0, s)) { const h = v(s, 0); if (h) { box('#2b1a14', s < 0 ? X : X + 28, Y, 4, 32); box('#d9b36c', s < 0 ? X + 1 : X + 29, Y, 2, 32); box('#6b4426', s < 0 ? X - 1 : X + 27, Y + 4, 6, 9) } else { box('#2b1a14', X, s < 0 ? Y : Y + 28, 32, 4); box('#d9b36c', X, s < 0 ? Y + 1 : Y + 29, 32, 2); box('#6b4426', X + 6, s < 0 ? Y - 4 : Y + 24, 5, 9) } } continue }
    if (v(0, -1)) { box('#1f2530', X, Y, 32, 6); box('#9aa39a', X, Y, 32, 4); box('#d8ddcf', X, Y, 32, 1) }
    if (v(-1, 0)) { box('#1f2530', X, Y, 6, 32); box('#8b958d', X, Y, 4, 32); box('#c6cdbf', X, Y, 1, 32) }
    if (v(1, 0)) { box('#1f2530', X + 26, Y, 6, 32); box('#7a837d', X + 28, Y, 4, 32) }
    if (v(0, 1)) { box('#1f2530', X, Y + 25, 32, 7); box('#aab3a7', X, Y + 26, 32, 4); box('#dfe4d6', X, Y + 26, 32, 1); box('#5b625f', X, Y + 30, 32, 2) }
  }
}

/** frozen water, cell by cell, so that what looks slippery is slippery: bank in shadow above, white lip around, long glints */
function frost(g, m, ice, rnd) {
  const is = (x, y) => m.g[y]?.[x] === 'i', cave = m.set === 'cave', lip = cave ? '#dff3ff' : '#ffffff', shade = cave ? '#2f5f86' : '#4f9fc9'
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { if (!is(x, y)) continue; const f = Math.floor(rnd() * 4); g.save(); g.translate(x * 32 + 16, y * 32 + 16); g.scale(f & 1 ? -1 : 1, f & 2 ? -1 : 1); g.drawImage(ice, -16, -16, 32, 32); g.restore() }
  g.globalAlpha = 0.5; g.fillStyle = '#ffffff'
  for (let i = 0; i < m.w * m.h / 9; i++) { const x = Math.floor(rnd() * m.w), y = Math.floor(rnd() * m.h), n = 5 + Math.floor(rnd() * 9); if (!is(x, y) || !is(x + 1, y) || !is(x, y - 1) || !is(x + 1, y - 1)) continue; for (let k = 0; k < n; k++) { g.fillRect(x * 32 + 6 + k * 2, y * 32 + 24 - k * 2, 3, 2); if (n > 8) g.fillRect(x * 32 + 14 + k * 2, y * 32 + 26 - k * 2, 2, 2) } }
  g.globalAlpha = 1
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (!is(x, y)) continue; const X = x * 32, Y = y * 32, up = !is(x, y - 1), dn = !is(x, y + 1), lf = !is(x - 1, y), rt = !is(x + 1, y)
    for (let k = 0; k < 32; k += 4) { const b = 2 + Math.floor(rnd() * 3); if (up) { g.fillStyle = shade; g.globalAlpha = 0.75; g.fillRect(X + k, Y, 4, b + 5); g.globalAlpha = 1; g.fillStyle = lip; g.fillRect(X + k, Y, 4, b) } if (dn) { g.fillStyle = lip; g.fillRect(X + k, Y + 32 - b, 4, b) } if (lf) { g.fillStyle = shade; g.globalAlpha = 0.4; g.fillRect(X, Y + k, b + 2, 4); g.globalAlpha = 1; g.fillStyle = lip; g.fillRect(X, Y + k, b, 4) } if (rt) { g.fillStyle = lip; g.fillRect(X + 32 - b, Y + k, b, 4) } }
  }
}

/** things that move in the wind, and soft ones that rustle when somebody walks through */
const SWAY = { oak: 1, pine: 1, palm: 1, deeptree: 1, snowpine: 1, bush: 2, duneg: 3, kelp: 3, reeds: 3, flowers: 3 }, SOFT = new Set(['flowers', 'duneg', 'kelp', 'bush', 'reeds'])
/** the ground something stands on, as a closed place for feet (cells): props by their foot, chests and people small */
const solidOf = (e) => {
  let f = null
  if (e.prop && !e.low && PROP[e.prop]?.[2]) f = [PROP[e.prop][2] * (e.k || 1), PROP[e.prop][3] * (e.k || 1)]
  else if (e.solid) f = e.solid; else if (e.chest) f = [13, 10]; else if (e.type === 'person') f = [9, 6]
  return f && { x: e.x / 32, y: (e.y - f[1] / 2 + 4.5) / 32, w: (f[0] * 2 + 14) / 32, h: (f[1] + 9) / 32 }
}
/** order from back to front, two steps a pixel: a house counts from the middle of its base */
const depth = (y, prop, k = 1) => Math.round((y - (prop ? PROP[prop][3] * k * 0.55 : 0)) * 2)
const groundOf = (m, x, y) => { const c = m.g[Math.floor(y / 32)]?.[Math.floor(x / 32)]; return c === '=' ? 'wood' : c === 'i' ? 'ice' : m.set === 'snow' && c !== '#' ? 'snow' : m.set === 'roof' ? (c === ',' ? 'wood' : 'stone') : m.set === 'works' || m.id === 'top' || c === 'n' ? 'stone' : m.set === 'glass' || m.set === 'train' ? 'wood' : c === '#' || m.set === 'cave' ? 'stone' : m.set === 'sand' ? 'sand' : c === ',' ? 'dirt' : 'grass' }
const DUST = { grass: '#86c06c', dirt: '#c9a27a', sand: '#f3dfa8', stone: '#a8b0bd', wood: '#b98a55', snow: '#ffffff', ice: '#d8f3ff' }

/** the way the world is turned for this map: with the tide, or with the time of the village */
export default function WorldMap({ id, start, ents, team, book, img, look, stage, paused, fightAt, grown = 0, night, tick, gates, tide = 1, storm = false, load = null, floor = null, heaps = null, throws = null, railStep = 99, onRail, onSmash, onBall, kite = false, turned = null, swift = 1, aero = false, beams = null, turns = false, onSlide, onEdge, onLand, onUse, onPass, onTouch, onLeave, onStuck, api, target, children }) {
  const m = useMemo(() => build(id, tide), [id, tide]), ghost = useRef(null), was = useRef(null), root = useRef(null), world = useRef(null), cv = useRef(null), trace = useRef(null), heroEl = useRef(null), pets = useRef([]), els = useRef({}), tags = useRef({}), big = useRef({}), soft = useRef({}), all = useRef([]), darkEl = useRef(null), arrow = useRef(null), life = useRef(null)
  const [size, setSize] = useState({ w: 390, h: 640 }), [walk, setWalk] = useState(''), [dir, setDir] = useState('right'), [near0, setNear] = useState(null), near = near0 && ents.find((e) => e.key === near0.key && e.act), [adrift, setAdrift] = useState(false), [aim, setAim] = useState(null), rig = useRef(null), points = useRef(null), ballEl = useRef(null), dots = useRef(null)
  const fastMap = !!m.belts?.some((b) => b.fast), hams = useRef([]), trunkEls = useRef([])
  const z = size.w < 700 ? 1.4 : size.h < 620 ? 1.6 : 2
  const s = useRef(null); if (!s.current || s.current.id !== id || s.current.key !== start.key) s.current = { id, key: start.key, x: start.x, y: start.y, trail: Array.from({ length: 60 }, (_, i) => [start.x - Math.min(i * 4, 90), start.y]), run: 0, keys: {}, path: null, go: null, hold: null, wild: {}, safe: 1.4, cx: null, step: 0, v: 0, k: 1, punch: null, foot: 1 }
  const lanes = useMemo(() => lanesOf(m, turned || {}), [m, turned]), T = useMemo(() => railsOf(m), [m])
  const solid = useMemo(() => [...(gates || []), ...ents.map(solidOf).filter(Boolean)], [gates, ents])
  const L = useRef({}); L.current = { ents, paused, near, heaps, throws, onRail, onSmash, onBall, gates, solid, lanes, turned: turned || {}, railStep, era: tide, beams, turns, onUse, onPass, onTouch, onLeave, onStuck, onSlide, onEdge, onLand, kite, swift, aero, load, fightAt, target }
  useEffect(() => { const el = root.current, f = () => el.clientWidth && setSize({ w: el.clientWidth, h: el.clientHeight }); f(); const o = new ResizeObserver(f); o.observe(el); return () => o.disconnect() }, [])
  useEffect(() => {
    // the tide turns: the old shore fades over the new one, and nobody is left standing in the water
    const turned = was.current && was.current.id === m.id && was.current.high !== m.high; was.current = m
    if (turned) {
      const o = ghost.current, c = cv.current, a = s.current, r = c.width / m.px, q = z * (a.k || 1), M9 = 72 // only what is on the screen, and a little more
      const x0 = Math.max(0, Math.floor(-a.ox / q - M9)), y0 = Math.max(0, Math.floor(-a.oy / q - M9)), x1 = Math.min(m.px, Math.ceil((size.w - a.ox) / q + M9)), y1 = Math.min(m.py, Math.ceil((size.h - a.oy) / q + M9)), w9 = Math.max(1, x1 - x0), h9 = Math.max(1, y1 - y0)
      o.width = Math.round(w9 * r); o.height = Math.round(h9 * r); o.getContext('2d').drawImage(c, Math.round(x0 * r), Math.round(y0 * r), o.width, o.height, 0, 0, o.width, o.height); o.style.left = `${x0 * z}px`; o.style.top = `${y0 * z}px`; o.style.width = `${w9 * z}px`; o.style.height = `${h9 * z}px`
      o.classList.remove('go', 'wipe'); void o.offsetWidth; o.style.setProperty('--cx', `${(a.x - x0) * z}px`); o.style.setProperty('--cy', `${(a.y - 16 - y0) * z}px`); o.classList.add(m.twin ? 'wipe' : 'go')
      a.path = null; a.hold = null; for (const k in a.wild) if (!walkable(m, a.wild[k].x, a.wild[k].y)) delete a.wild[k]
      for (let d = 0; d < 90 && !walkable(m, a.x, a.y); d += 6) for (let i = 0; i < 12; i++) { const x = a.x + Math.cos(i / 1.91) * d, y = a.y + Math.sin(i / 1.91) * d; if (walkable(m, x, y)) { a.x = x; a.y = y; break } }
    }
    paint(cv.current, m, grown)
  }, [m, grown])
  // a fight has a floor of its own: what stands on it, or in front of it, steps back
  useEffect(() => {
    if (!fightAt) return; const half = halfOf(size.w, z) + 14, on = []
    const hide = (el, o) => { if (!el) return; el.dataset.fade = String(o); el.style.opacity = o; on.push(el) }
    m.things.forEach((o, i) => { const el = all.current[i], h = PROP[o.k][1], w = PROP[o.k][0] / 2; if (Math.abs(o.x - fightAt.x) > half + w || o.y < fightAt.y - 74 || o.y - h > fightAt.y + 58) return; hide(el, o.y > fightAt.y + 34 ? 0.16 : 0) })
    for (const e of L.current.ents) { if (e.key === fightAt.key) continue; const q = s.current.wild[e.key] || e; if (Math.abs(q.x - fightAt.x) < half + 20 && q.y > fightAt.y - 80 && q.y < fightAt.y + 90) hide(els.current[e.key], 0) }
    return () => on.forEach((el) => { delete el.dataset.fade; el.style.opacity = '' })
  }, [fightAt, m, size.w, z])
  /** punch: the camera leans in for a moment (big hits, finds) */
  api.current = { z, size, pet: () => pets.current[0], map: () => m, hidden: () => !!s.current.hid, hero: () => heroEl.current, el: (k) => els.current[k], at: () => { const a = s.current, f = a.cart?.foot || a.air?.from || a.fall?.from || (a.ride || a.flat ? a.firm : null); return f ? { x: f[0], y: f[1] } : { x: a.x, y: a.y } }, air: () => { const a = s.current; return a.air ? { x: a.x, y: a.y, lane: a.air.lane, t: a.air.t } : null }, rest: (t = 1.6) => { s.current.safe = t; s.current.path = null; s.current.hold = null }, goTo: (e) => walkTo(e), punch: (k = 1.12, ms = 320) => { s.current.punch = { k, t: performance.now(), ms } }, solids: () => L.current.solid, slideTo: (dx, dy) => { s.current.push = [dx, dy] }, home: () => goBack(), hop: (x, y) => { const a = s.current; a.x = x; a.y = y; a.sl = null; a.air = null; a.fall = null; a.ride = null; a.flat = null; a.fly = null; a.path = null; a.cart = null; a.cx = null; a.firm = [x, y] }, clk: (v) => { if (v != null) s.current.clk = v; return s.current.clk || 0 }, busy: () => { const a = s.current; return !!(a.air || a.fall || a.ride || a.flat || a.sl || a.cart || a.aim) }, board: (at) => getOn(at), off: () => getOff(), cart: () => { const c = s.current.cart; return c && { e: c.e, u: c.u, s: c.s, v: c.v, b: c.b, back: c.back, next: ahead(T, c, c.want, 99, 260) } }, pump: (d) => push(d), aim: (e) => { const a = s.current; if (a.ball || a.sl || a.cart) return; a.path = null; a.go = null; a.hold = null; a.aim = { x: e.x, y: e.y, key: e.key, p: null }; setAim(a.aim) }, throwBall: (px, py) => letGo(px, py), ball: () => s.current.ball && { x: s.current.ball.x, y: s.current.ball.y }, reach: (free) => [...L.current.ents.filter((e) => (e.act || e.type === 'person') && e.type !== 'deco'), ...m.exits.map((e) => { const [x, y] = exitSpot(m, e); return { key: `exit_${e.to}`, x, y } })].filter((e) => { if (m.air) { const to = [e.x, e.y + 10]; if (roofAt(m, s.current.x, s.current.y) !== roofAt(m, ...to)) return !L.current.kite || !fanHint(m, L.current.turned, [s.current.x, s.current.y], to) } if (fastMap) { const Z = zones(id, tide, L.current.turned, free ? L.current.gates.filter((q) => q.door == null) : L.current.gates.filter((q) => q.door == null)); return !Z.of(e.x, e.y + (e.type === 'person' ? 3 : e.reachY ?? 14)) || !ridePlan(id, { era: tide, st: L.current.turned, from: [s.current.x, s.current.y], to: [e.x, e.y + (e.type === 'person' ? 3 : e.reachY ?? 14)], gates: L.current.gates.filter((q) => q.door == null) }) } if (m.ice) { const S = iceReach(m, s.current.x, s.current.y, free ? L.current.gates : L.current.solid); return ![...S.keys()].some((j) => { const [x, y] = midOf(j % m.w, Math.floor(j / m.w)); return Math.hypot(e.x - x, (e.y - y) * 0.9 + (e.deep || 0)) < 48 + (e.wide || 0) }) } const p = findPath(m, [s.current.x, s.current.y], [e.x, e.y + (e.type === 'person' ? 3 : e.reachY ?? 14)], free ? L.current.gates : L.current.solid, 9000); if (!p) return true; const [x, y] = p.at(-1) || [s.current.x, s.current.y]; return Math.hypot(e.x - x, (e.y - y) * 0.9 + (e.deep || 0)) > 50 + (e.wide || 0) }).map((e) => e.key) }

  const punchIn = (k, ms) => { s.current.punch = { k, t: performance.now(), ms } }
  /** the hand car: on, a push, off again where a foot finds ground */
  const footBy = (x, y) => { for (const [i, j] of [[0, 28], [0, -20], [30, 6], [-30, 6], [0, 8], [0, 44], [0, -38]]) if (walkable(m, x + i, y + j, L.current.gates)) return [x + i, y + j]; return null }
  const getOn = (at) => { const a = s.current; if (a.cart || a.sl) return false; const c = board(T, at, L.current.railStep); if (!c) return false; const q = spotAt(T, c.e, c.u); Object.assign(a, { cart: c, path: null, go: null, hold: null, push: null, fly: null, v: 0, x: q.x, y: q.y }); c.foot = footBy(q.x, q.y) || [q.x, q.y]; c.want = null; sfx('step_wood'); setWalk('cart'); L.current.onRail?.('on'); return true }
  const getOff = () => { const a = s.current, c = a.cart; if (!c) return false; const p = c.v < 60 && footBy(a.x, a.y); if (!p) { c.stop = 1; return false } a.cart = null; a.v = 0; a.x = p[0]; a.y = p[1]; a.firm = [...p]; a.trail = a.trail.map(() => [...p]); a.safe = Math.max(a.safe, 1); setWalk(''); sfx('step_dirt'); L.current.onRail?.('off', { e: c.e, u: c.u }); return true }
  /** one push of the handle; d = where he points */
  const push = (d) => { const a = s.current, c = a.cart; if (!c) return; c.stop = 0; if (d && Math.hypot(...d) > 14) { c.want = d; if (against(T, c, d)) { if (c.v < 40) turnBack(c); else { c.slow = performance.now() + 420; return } } } const k = pump(c); c.tip = !c.tip; if (rig.current) { rig.current.dataset.tip = c.tip ? 1 : 0; rig.current.dataset.k = k; rig.current.classList.remove('go'); void rig.current.offsetWidth; rig.current.classList.add('go') } sfx(k === 'good' ? 'dash' : 'step_wood'); if (k === 'good') { c.row = (c.row || 0) + 1; if (c.row > 1) punchIn(1.02, 140) } else c.row = 0 }
  /** the snowball flies the other way */
  const letGo = (px, py) => { const a = s.current, q = a.aim; if (!q) return; a.aim = null; setAim(null); if (dots.current) dots.current.replaceChildren(); const b = launch(q.x, q.y - 6, px, py); if (!b) { sfx('tap'); return } a.ball = { ...b, key: q.key, t: performance.now() }; sfx('whoosh'); setTimeout(() => sfx('slide'), 90); punchIn(1.05, 200); L.current.onBall?.('go', q.key) }
  /** back to the last snow he stood on */
  const goBack = () => { const a = s.current; if (!a.shore || a.sl) return; a.path = null; a.go = null; a.hold = null; a.sl = { x: a.shore[0], y: a.shore[1], v: 420, back: true }; sfx('whoosh') }
  const walkTo = (e) => {
    const a = s.current; a.fly = null; a.wait = null; if (a.air || a.fall || a.ride || a.flat || a.cart || a.aim) return
    if (m.air && L.current.kite && !ready(m, L.current.turned)) { a.wait = e; return } // the ways are still being worked out: a moment
    if (fastMap) { // over the belts, one ride after the other
      const on = !e.key && beltAt(m, e.x, e.y) >= 0 && isFast(m, e.x, e.y), to = [e.x, e.y + (e.key ? (e.type === 'person' ? 3 : e.reachY ?? 14) : 0)], list = on ? null : ridePlan(id, { era: tide, st: L.current.turned, from: [a.x, a.y], to, gates: L.current.gates.filter((q) => q.door == null) })
      if (on) { const p = findPath(m, [a.x, a.y], [e.x, e.y], L.current.solid, 5000), q = p?.at(-1) || [a.x, a.y]; if (Math.hypot(q[0] - e.x, q[1] - e.y) < 90) { a.go = null; a.path = p?.length ? p : null; a.push = [e.x - q[0], e.y - q[1]]; a.pushT = 0 } return }
      if (list?.length) { a.fly = { list, e }; hopOn(); return }
      if (!list) { const h = hint(id, { era: tide, st: L.current.turned, from: [a.x, a.y], to, gates: L.current.gates.filter((q) => q.door == null), can: { turn: L.current.turns } }); if (h?.kind === 'ride') { a.fly = { list: [h], e: null }; hopOn() } else L.current.onEdge?.('lever'); return } // a lever is needed on the way: as far as the belts go now
    }
    if (m.air && L.current.kite) { // another roof: by the wind, if it blows that way
      const air = !e.key && isVoid(m, e.x, e.y + 5), pass = air && wayBy(m, L.current.turned, [a.x, a.y], [e.x, e.y]); if (pass) { a.fly = { list: [pass], e: null }; hopOn(); return } // a tap into the wind itself
      if (air) { L.current.onEdge?.('no'); return }
      const to = [e.x, e.y + (e.key ? (e.type === 'person' ? 3 : e.reachY ?? 14) : 0)], list = roofAt(m, ...to) ? trip(m, L.current.turned, [a.x, a.y], to) : null
      if (list?.length) { a.fly = { list: [...list], e }; hopOn(); return }
      if (!list) { L.current.onEdge?.('no'); return }
    }
    if (m.ice && icy(m, a.x, a.y)) { a.go = null; a.push = [e.x - a.x, e.y - a.y]; return }
    if (m.ice && !e.key && icy(m, e.x, e.y)) { // a tap on the ice: to the shore next to it, then on
      const p = findPath(m, [a.x, a.y], [e.x, e.y], L.current.solid), q = p?.at(-1) || [a.x, a.y]; if (Math.hypot(q[0] - e.x, q[1] - e.y) < 130 || Math.hypot(a.x - e.x, a.y - e.y) < 130) { a.go = null; a.path = p?.length ? p : null; a.push = [e.x - q[0], e.y - q[1]]; return }
    }
    a.push = null; walkOn(e)
  }
  /** to the edge where the next flight starts */
  const hopOn = () => { const a = s.current, w = a.fly.list[0], p = findPath(m, [a.x, a.y], w.at, L.current.solid, 5000); if (!p) { a.fly = null; L.current.onStuck?.(); return } a.go = null; a.push = null; a.path = p.length ? p : null; if (!p.length) { a.push = w.d; a.pushT = 0 } }
  const walkOn = (e) => { const a = s.current, by = e.type === 'person' || e.type === 'folk' || e.type === 'rematch' ? (a.x < e.x ? -34 : 34) : 0, p = findPath(m, [a.x, a.y], [e.x + by, e.y + (by ? 3 : e.reachY ?? 14)], L.current.solid); if (!p && (tidal(id) || m.ice)) L.current.onStuck?.(); a.go = e.key ? e : null; a.path = p?.length ? p : null; if (!p?.length && e.key && Math.hypot(e.x - a.x, e.y - a.y) < 70) { a.go = null; L.current.onUse(e) } }
  const spot = (ev) => { const r = root.current.getBoundingClientRect(), a = s.current, q = z * a.k; return [(ev.clientX - r.left - a.ox) / q, (ev.clientY - r.top - a.oy) / q] }
  const down = (ev) => { if (paused || ev.button > 0) return; if (s.current.aim) { root.current.setPointerCapture?.(ev.pointerId); s.current.aim.id = ev.pointerId; s.current.aim.p = spot({ clientX: ev.clientX, clientY: ev.clientY }); return } if (s.current.cart) { const p = spot({ clientX: ev.clientX, clientY: ev.clientY }), a = s.current; push([p[0] - a.x, p[1] - a.y]); a.hold = { c: { clientX: ev.clientX, clientY: ev.clientY }, t: performance.now(), id: ev.pointerId }; root.current.setPointerCapture?.(ev.pointerId); return } s.current.fly = null; s.current.wait = null; s.current.hold = { c: { clientX: ev.clientX, clientY: ev.clientY }, t: performance.now(), id: ev.pointerId }; s.current.go = null; root.current.setPointerCapture?.(ev.pointerId) }
  const move = (ev) => { const q = s.current.aim; if (q) { if (q.id === ev.pointerId) q.p = spot({ clientX: ev.clientX, clientY: ev.clientY }); return } const h = s.current.hold; if (h && h.id === ev.pointerId) h.c = { clientX: ev.clientX, clientY: ev.clientY } }
  const up = (ev) => { const a = s.current, h = a.hold; if (a.aim) { if (a.aim.id === ev.pointerId && a.aim.p) letGo(a.aim.p[0] - a.aim.x, a.aim.p[1] - (a.aim.y - 6)); return } if (!h || h.id !== ev.pointerId) return; a.hold = null; if (a.cart) return; if (performance.now() - h.t < 220 && !paused) { const p = spot(h.c); walkTo({ x: p[0], y: p[1], reachY: 0 }); fx.ring({ x: ev.clientX, y: ev.clientY }, { color: '#fde68a', r: 20, life: 320, width: 4, flat: 0.5 }) } }

  useEffect(() => {
    const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ShiftLeft: 'run', ShiftRight: 'run' }
    const dn = (e) => { if (L.current.paused || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = KEY[e.code]; if (s.current.aim) {
        // without a mouse: the arrows turn and stretch it, space lets go
        const q = s.current.aim; if (['Escape', 'KeyE'].includes(e.code)) { if (!e.repeat) { s.current.aim = null; setAim(null) } } else if (k && k !== 'run') { q.dir = (q.dir ?? 0) + (k === 'r' ? 0.09 : k === 'l' ? -0.09 : 0); q.pull = Math.max(30, Math.min(PULL, (q.pull ?? 84) + (k === 'u' ? 8 : k === 'd' ? -8 : 0))); q.p = [q.x - Math.cos(q.dir) * q.pull, q.y - 6 - Math.sin(q.dir) * q.pull] } else if (['Space', 'Enter'].includes(e.code)) { if (q.p && !e.repeat) api.current.throwBall(q.p[0] - q.x, q.p[1] - (q.y - 6)) } else return
        e.preventDefault(); return
      } if (s.current.cart && !e.repeat) { const d = { l: [-60, 0], r: [60, 0], u: [0, -60], d: [0, 60] }[k]; if (d) { s.current.keys[k] = performance.now(); api.current.pump(d); e.preventDefault(); return } if (['Space', 'Enter'].includes(e.code)) { api.current.pump(); e.preventDefault(); return } if (e.code === 'KeyE') { api.current.off(); e.preventDefault(); return } } if (k) { if (!s.current.keys[k]) s.current.keys[k] = performance.now(); if (k !== 'run') { s.current.path = null; s.current.go = null; s.current.fly = null; s.current.wait = null; s.current.push = null } e.preventDefault() } else if (['KeyE', 'Space', 'Enter'].includes(e.code) && !e.repeat && L.current.near) { e.preventDefault(); s.current.wait = null; L.current.onUse(L.current.near) } }
    const upk = (e) => { const k = KEY[e.code]; if (k) delete s.current.keys[k] }, off = () => { s.current.keys = {}; s.current.hold = null; if (s.current.aim) { s.current.aim = null; setAim(null) } }
    window.addEventListener('keydown', dn); window.addEventListener('keyup', upk); window.addEventListener('blur', off)
    return () => { window.removeEventListener('keydown', dn); window.removeEventListener('keyup', upk); window.removeEventListener('blur', off) }
  }, [])
  useEffect(() => { if (paused) { if (s.current.aim) { s.current.aim = null; setAim(null) } s.current.wait = null; s.current.hold = null; s.current.path = null; s.current.keys = {} } }, [paused])

  useEffect(() => {
    let raf, last = performance.now(), wasWalk = '', wasDir = 'right', wasNear = null, out = false; setNear(null); setWalk('')
    const place = (el, x, y, zz = 0) => { if (!el) return; el.style.transform = `translate3d(${(x * z).toFixed(1)}px, ${(y * z).toFixed(1)}px, 0)`; el.style.zIndex = Math.round(y * 2) + zz }
    const tracks = trace.current.getContext('2d'), wood = (m.region || 1) === 1 && !m.safe; let wash = 0
    const loop = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000), a = s.current, C = L.current, full = motionOn().full; last = t
      const scr = (x, y) => { const r = root.current.getBoundingClientRect(), q = z * a.k; return { x: r.left + a.ox + x * q, y: r.top + a.oy + y * q } }
      if (!C.paused && !C.fightAt && a.sl) {
        // on the ice: nothing to steer until he stops
        const q = a.sl, vx = q.x - a.x, vy = q.y - a.y, d = Math.hypot(vx, vy); q.v = Math.min(q.back ? 520 : 330, (q.v || 150) + 620 * dt); const st = Math.min(d, q.v * dt); a.v = q.v
        if (d > 0.5) { a.x += (vx / d) * st; a.y += (vy / d) * st; a.run += st; while (a.run >= 4) { a.run -= 4; a.trail.unshift([a.x, a.y]); a.trail.length = 60 } a.step += st; if (a.step > 22) { a.step = 0; if (full) fx.debris(scr(a.x, a.y - 2), { n: 2, colors: ['#ffffff', '#bfeaff'], speed: 90, size: 3, floor: 10 * z }); if (!q.back) { tracks.fillStyle = 'rgba(255,255,255,.75)'; tracks.fillRect(Math.round(a.x - 3), Math.round(a.y - 3), 2, 2); tracks.fillRect(Math.round(a.x + 3), Math.round(a.y - 1), 2, 2) } } }
        for (const e of C.ents) if (e.pass && Math.hypot(e.x - a.x, e.y - a.y) < 26) C.onPass?.(e)
        if (d - st < 0.5) { a.x = q.x; a.y = q.y; a.sl = null; a.v = 0; a.lock = q.dir ? q.dir.join() : null; a.slEnd = t; if (q.hit) { sfx('bump'); if (full) fx.debris(scr(a.x + q.dir[0] * 14, a.y - 10 + q.dir[1] * 12), { n: 7, colors: ['#ffffff', '#a5e3ff'], speed: 160, size: 4, floor: 16 * z }); } else if (!icy(m, a.x, a.y)) { sfx('step_snow'); if (full) fx.smoke(scr(a.x, a.y), { n: 6, r: 6, life: 460, spread: 40, alpha: 0.7, rise: 10, color: '#ffffff' }) } }
        const on = icy(m, a.x, a.y) && !a.sl; if (on !== a.adrift) { a.adrift = on; setAdrift(on) }
        const nd = q.dir?.[0] ? (q.dir[0] < 0 ? 'left' : 'right') : wasDir; if (nd !== wasDir) { wasDir = nd; setDir(nd) } if (wasWalk !== (a.sl ? 'slide' : '')) { wasWalk = a.sl ? 'slide' : ''; setWalk(wasWalk) }
        a.safe = Math.max(a.safe, 0.5)
      }
      if (!C.paused && !C.fightAt && a.air) {
        const q = a.air; let ix = (a.keys.r ? 1 : 0) - (a.keys.l ? 1 : 0), iy = (a.keys.d ? 1 : 0) - (a.keys.u ? 1 : 0), n = Math.hypot(ix, iy)
        if (n) { ix /= n; iy /= n; a.fly = null } else if (a.hold && t - a.hold.t > 90) [ix, iy] = lean(a, spot(a.hold.c)); else if (a.fly) [ix, iy] = follow(q, a.fly.list[0].aim, C.lanes)
        if (C.aero) q.lift = 1.14; const r = glide(m, C.lanes, q, [ix, iy], dt * (C.aero ? 1.02 : 1), C.solid), mv = Math.hypot(q.x - a.x, q.y - a.y); a.x = q.x; a.y = q.y; a.v = Math.hypot(q.vx, q.vy)
        a.run += mv; while (a.run >= 4) { a.run -= 4; a.trail.unshift([a.x, a.y]); a.trail.length = 60 }
        a.tilt = (a.tilt || 0) + (q.vx / 9 - (a.tilt || 0)) * Math.min(1, dt * 7); heroEl.current?.style.setProperty('--tilt', `${a.tilt.toFixed(1)}deg`)
        a.step += mv; if (a.step > 26) { a.step = 0; if (full) fx.smoke(scr(a.x - q.vx * 0.06, a.y - 20 - q.vy * 0.06), { n: 2, r: 3, life: 420, spread: 14, alpha: 0.5, rise: 0, color: '#ffffff' }) }
        if (q.bump) { sfx('bump'); punchIn(1.05, 160); if (full) fx.debris(scr(a.x, a.y - 16), { n: 6, colors: ['#94a3b8', '#e2e8f0'], speed: 150, size: 3, floor: 60 * z }) }
        if (q.swap) { sfx('whoosh'); punchIn(1.06, 220) }
        if (r === 'land') { a.air = null; a.v = 90; sfx('step_wood'); if (full) fx.smoke(scr(a.x, a.y), { n: 9, r: 6, life: 460, spread: 60, alpha: 0.6, rise: 8, color: '#cbd5c8' }); const f = a.fly; if (f) { f.list.shift(); if (f.list.length) hopOn(); else { a.fly = null; if (f.e) walkOn(f.e) } } C.onLand?.() }
        else if (r === 'fall') { a.air = null; a.fly = null; a.hold = null; a.path = null; a.push = null; a.fall = { from: q.from, t }; sfx('sink'); if (full) fx.smoke(scr(a.x, a.y - 12), { n: 8, r: 7, life: 600, spread: 40, alpha: 0.6, rise: -10, color: '#c7d2fe' }) }
        const nd = Math.abs(q.vx) > 20 ? (q.vx < 0 ? 'left' : 'right') : wasDir; if (nd !== wasDir) { wasDir = nd; setDir(nd) }
        a.safe = Math.max(a.safe, 0.9)
      }
      if (a.wait && !C.paused && ready(m, C.turned)) { const e = a.wait; a.wait = null; walkTo(e) }
      if (a.fall && t - a.fall.t > (full ? 520 : 120)) { [a.x, a.y] = a.fall.from; a.fall = null; a.v = 0; a.brink = -0.35; a.trail = a.trail.map(() => [a.x, a.y]); sfx('pickup'); if (full) fx.smoke(scr(a.x, a.y - 8), { n: 10, r: 7, life: 420, spread: 60, alpha: 0.7, color: '#ffffff' }); C.onEdge?.('fall') }
      const live = !C.paused && !C.fightAt
      if (live && a.cart) {
        const c = a.cart, ks = [(a.keys.r ? 1 : 0) - (a.keys.l ? 1 : 0), (a.keys.d ? 1 : 0) - (a.keys.u ? 1 : 0)], kd = ks[0] || ks[1] ? [ks[0] * 60, ks[1] * 60] : null, hd = a.hold && t - a.hold.t > 260 ? (() => { const p = spot(a.hold.c); return [p[0] - a.x, p[1] - a.y] })() : null, hold = kd || (hd && Math.hypot(...hd) > 14 ? hd : null)
        if (hold) c.want = hold
        const back = c.stop || c.slow > t || (hold && against(T, c, hold)), was = [a.x, a.y]
        if (hold && !back && c.b > BEATS * 1.35) push(hold) // the finger stays: he pumps by himself, not on the beat
        const o = roll(T, c, dt, { heaps: C.heaps || [], want: c.want, step: C.railStep, brake: back }), q = spotAt(T, c.e, c.u); a.x = q.x; a.y = q.y; a.v = c.v
        if (back && c.v < 12) { if (c.stop) getOff(); else if (hold || c.slow > t) { turnBack(c); c.slow = 0 } }
        if (o.smash) { sfx('boom'); sfx('hit'); punchIn(1.1, 260); if (full) fx.debris(scr(a.x, a.y - 10), { n: 24, colors: o.smash.k === 'logs' ? ['#8a5a34', '#5b3a22', '#6fae4f'] : ['#8b93a1', '#5d6472', '#b98a55'], speed: 380, size: 5, floor: 26 * z }); C.onSmash?.(o.smash) }
        if (o.bump) { sfx('bump'); sfx('hit'); punchIn(1.08, 240); if (full) fx.smoke(scr(a.x, a.y), { n: 9, r: 6, life: 420, spread: 60, alpha: 0.6, color: '#d8cfa8' }); C.onSmash?.(o.bump, true) }
        if (o.turn != null) { sfx('tick'); c.want = hold }
        const mv = Math.hypot(a.x - was[0], a.y - was[1]); a.run += mv; while (a.run >= 4) { a.run -= 4; a.trail.unshift([a.x, a.y]); a.trail.length = 60 }
        a.step += mv; if (a.step > 52) { a.step = 0; sfx('tick'); if (full && c.v > 240) fx.debris(scr(a.x - q.dx * c.s * 20, a.y), { n: 2, colors: ['#fdba74', '#fef08a'], speed: 130, size: 3, floor: 8 * z }) }
        const f9 = footBy(a.x, a.y); if (f9) c.foot = f9
        const h9 = Math.abs(q.dx) > 0.5, nd = h9 ? (q.dx * c.s * (c.back ? -1 : 1) < 0 ? 'left' : 'right') : wasDir; if (nd !== wasDir) { wasDir = nd; setDir(nd) } if (rig.current && rig.current._h !== h9) { rig.current._h = h9; rig.current.dataset.way = h9 ? 'h' : 'v' }
        if (points.current) { const n = ahead(T, c, c.want, C.railStep, 260), k = n ? `${Math.round(n.x)}:${n.pick}` : ''; points.current.style.display = n ? '' : 'none'; if (n && points.current._k !== k) { points.current._k = k; points.current.replaceChildren(...n.ways.map((w) => { const el = document.createElement('i'); el.className = w.e === n.pick ? 'on' : ''; el.textContent = '➤'; el.style.cssText = `left:${(n.x + w.d[0] * 46) * z}px;top:${(n.y + w.d[1] * 40) * z}px;rotate:${Math.atan2(w.d[1], w.d[0])}rad`; return el })) } if (!n) points.current._k = '' }
        const bar = root.current; bar.style.setProperty('--cv', (c.v / TOP).toFixed(3)); bar.style.setProperty('--cb', Math.min(1, c.b / BEATS).toFixed(3)); a.safe = Math.max(a.safe, 0.9)
        // whoever stands on the rails jumps aside
        if (c.v > 130) for (const e of C.ents) { if (e.type !== 'wild' || e.boss) continue; const w = a.wild[e.key]; if (w && Math.hypot(w.x - a.x, w.y - a.y) < 46 && !(w.leap > t)) { w.leap = t + 1200; const sd = (w.x - a.x) * -q.dy + (w.y - a.y) * q.dx > 0 ? 1 : -1, nx = w.x - q.dy * 58 * sd, ny = w.y + q.dx * 58 * sd; if (walkable(m, nx, ny, C.gates)) { w.x = nx; w.y = ny } w.t = 1.4; w.vx = w.vy = 0; sfx('rustle'); els.current[e.key]?.querySelector('.sp')?.animate?.([{ translate: '-50% 0' }, { translate: '-50% -26px' }, { translate: '-50% 0' }], { duration: 320 }) } }
        if (o.end != null) { if (hold && against(T, c, hold)) turnBack(c); else if (!getOff()) turnBack(c) }
      }
      if (a.aim) {
        const q = a.aim; if (q.p && dots.current) { let px = q.p[0] - q.x, py = q.p[1] - (q.y - 6); const d = Math.hypot(px, py), b = launch(q.x, q.y - 6, px, py), D = b ? aimDots(m, b) : []; while (dots.current.children.length < 11) dots.current.appendChild(document.createElement('i')); [...dots.current.children].forEach((el, i) => { const v = D[i]; el.style.display = v ? '' : 'none'; if (v) el.style.transform = `translate(${v[0] * z}px, ${v[1] * z}px) scale(${(size.w >= 1200 ? 1.35 : 1) - i * 0.05})` }); dots.current.style.setProperty('--p', Math.min(1, d / PULL).toFixed(2)) }
      }
      if (a.ball) {
        const b = a.ball, el = ballEl.current; if (live && !b.end) {
          const o = rollBall(m, b, dt, C.throws || []); b.turn = (b.turn || 0) + Math.hypot(b.vx, b.vy) * dt * 4.2 * (b.vx < 0 ? -1 : 1)
          if (o.bounce) { sfx('bump'); if (full) fx.smoke(scr(b.x, b.y), { n: 5, r: 5, life: 360, spread: 50, alpha: 0.7, color: '#ffffff' }) }
          for (const h of o.hit) { sfx('clash'); sfx('hit'); punchIn(1.08, 260); if (full) { fx.debris(scr(h.x, h.y - 18), { n: 20, colors: ['#ffffff', '#a5e3ff', '#5fb8e8'], speed: 340, size: 5, floor: 22 * z }) } C.onBall?.('hit', h.key) }
          for (const e of C.ents) { if (e.type !== 'wild' || e.boss) continue; const w = a.wild[e.key]; if (w && !(w.stun > a.clk) && Math.hypot(w.x - b.x, w.y - b.y) < b.r + 20 && Math.hypot(b.vx, b.vy) > 90) { w.stun = a.clk + 8; w.vx = w.vy = 0; w.seen = false; b.vx *= 0.7; b.vy *= 0.7; sfx('blip'); sfx('hit'); els.current[e.key]?.classList.add('lit'); els.current[e.key]?.classList.remove('saw'); C.onBall?.('stun', e.key) } }
          b.dust = (b.dust || 0) + dt; if (b.dust > 0.06) { b.dust = 0; tracks.fillStyle = 'rgba(120,160,200,.35)'; tracks.fillRect(Math.round(b.x - b.r * 0.5), Math.round(b.y - 1), Math.round(b.r), 3) }
          if (o.end) { b.end = t; if (full) fx.smoke(scr(b.x, b.y - 8), { n: 10, r: 8, life: 520, spread: 60, alpha: 0.8, color: '#ffffff' }); sfx('step_snow') }
        }
        if (el) { el.style.display = b.end ? 'none' : ''; el.style.transform = `translate3d(${(b.x * z).toFixed(1)}px, ${(b.y * z).toFixed(1)}px, 0)`; el.style.zIndex = Math.round(b.y * 2); el.firstChild.style.transform = `scale(${(b.r / 16).toFixed(2)}) rotate(${((b.turn || 0) % 360).toFixed(0)}deg)` }
        if (b.end && t - b.end > 900) { a.ball = null; C.onBall?.('done', b.key) }
      }
      if (live) a.clk = (a.clk || 0) + dt
      if (!a.firm) a.firm = [a.x, a.y]
      if (a.flat) { if (t - a.flat > (full ? 640 : 200)) { a.flat = 0; a.trail = a.trail.map(() => [...a.firm]); [a.x, a.y] = a.firm; a.safe = Math.max(a.safe, 1); sfx('pickup'); C.onEdge?.('flat'); heroEl.current?.classList.remove('flat') } }
      else if (live && !a.air && !a.fall && !a.sl && (m.belts || m.hammers || m.trunks || m.sway)) {
        const crush = () => { a.flat = t; a.ride = null; a.path = null; a.push = null; a.fly = null; a.go = null; a.hold = null; a.v = 0; sfx('hit'); sfx('boom'); punchIn(1.1, 260); heroEl.current?.classList.add('flat'); if (full) fx.smoke(scr(a.x, a.y), { n: 12, r: 8, life: 520, spread: 90, alpha: 0.7, color: '#e2e8f0' }) }
        const down = (d) => { a.ride = null; a.fall = { from: a.firm, t }; a.path = null; a.push = null; a.fly = null; a.go = null; a.hold = null; a.x += d[0] * 12; a.y += d[1] * 12; sfx('sink'); if (full) fx.smoke(scr(a.x, a.y - 10), { n: 8, r: 7, life: 600, spread: 40, alpha: 0.6, rise: -10, color: m.set === 'works' ? '#fdba74' : '#cbd5e1' }) }
        const pit = (x, y) => m.g[Math.floor((y - 5) / 32)]?.[Math.floor(x / 32)] === 'v'
        if (m.belts) {
          const i = beltAt(m, a.x, a.y), fast = i >= 0 && m.belts[i].fast
          if (fast && !a.ride && !a.off) { a.ride = { t, u: a.x, v: a.y }; a.path = null; a.push = null; a.pushT = 0; a.go = null; sfx('dash'); if (full) fx.smoke(scr(a.x, a.y), { n: 5, r: 5, life: 320, spread: 40, alpha: 0.5, color: '#cbd5e1' }) }
          if (!fast) a.off = false
          if (a.ride) {
            const R = rideStep(m, C.turned, a.x, a.y, dt, a.ride.d), d = R.d
            if (R.end === 'pit') down(d)
            else if (R.end) { a.x = R.x; a.y = R.y; a.ride = null; a.off = true; a.v = 90; sfx('step_stone'); if (full) fx.smoke(scr(a.x, a.y), { n: 6, r: 5, life: 380, spread: 50, alpha: 0.5, color: '#cbd5e1' }); const f = a.fly; if (f) { f.list.shift(); if (f.list.length) hopOn(); else { a.fly = null; if (f.e) walkOn(f.e) } } C.onLand?.() }
            else {
              a.x = R.x; a.y = R.y; a.ride.d = d; a.v = FAST; a.run += FAST * dt; while (a.run >= 4) { a.run -= 4; a.trail.unshift([a.x, a.y]); a.trail.length = 60 }
              a.step += FAST * dt; if (a.step > 30) { a.step = 0; if (full) fx.debris(scr(a.x - d[0] * 10, a.y - d[1] * 8), { n: 2, colors: ['#fdba74', '#fef08a'], speed: 110, size: 3, floor: 10 * z }) }
              const nd = d[0] ? (d[0] < 0 ? 'left' : 'right') : wasDir; if (nd !== wasDir) { wasDir = nd; setDir(nd) } a.safe = Math.max(a.safe, 0.9)
            }
          } else if (i >= 0) { const d = beltDir(m, C.turned, i), n = [a.x + d[0] * SLOW * dt, a.y + d[1] * SLOW * dt]; if (walkable(m, ...n, C.solid)) { [a.x, a.y] = n; a.cx = a.cx ?? null } else if (pit(a.x + d[0] * 15, a.y + d[1] * 15)) down(d) }
        }
        if (m.hammers && !a.flat && !a.fall && struck(m, a.x, a.y, a.clk)) crush()
        if (m.trunks && !a.flat) { const i = inTrunk(m, a.x, a.y, a.clk); if (i >= 0) { const b = trunkBox(m.trunks[i], a.clk), S = sway(a.clk), y = S.moving ? (S.lean > 0 ? b.y1 + 0.5 : b.y0 - 0.5) : Math.abs(a.y - b.y1) < Math.abs(a.y - b.y0) ? b.y1 + 0.5 : b.y0 - 0.5; if (walkable(m, a.x, y, C.gates)) { a.y = y; if (S.moving) { a.path = null; if (!a.shoved) { a.shoved = t; sfx('bump') } } } else crush() } else if (a.shoved && t - a.shoved > 500) a.shoved = 0 }
        if (m.sway && !a.flat) { const S = sway(a.clk); if (S.warn && a.rung !== S.warn) { a.rung = S.warn; sfx('alert'); C.onEdge?.('curve', S.warn) } if (!S.warn && !S.lean) a.rung = 0; if (S.lean) { const n = a.y + S.lean * LEAN * dt; if (walkable(m, a.x, n, C.solid) && inTrunk(m, a.x, n, a.clk) < 0) a.y = n } if (S.lean && !a.roll) { a.roll = 1; sfx('rumble') } if (!S.lean) a.roll = 0; root.current.style.transform = full && S.tilt ? `rotate(${(S.tilt * 1.3).toFixed(2)}deg) scale(1.035)` : '' }
        if (!a.ride && !a.flat && !a.fall && firm(m, a.x, a.y) && walkable(m, a.x, a.y, C.gates)) a.firm = [a.x, a.y]
      }
      // the machines themselves
      if (m.hammers) m.hammers.forEach((h, i) => { const el = hams.current[i]; if (!el) return; const q = hammerAt(h, a.clk || 0); if (el._s === q.s) return; const was0 = el._s; el._s = q.s; el.dataset.s = q.s; if (q.s === 'down' && was0) { const d = Math.hypot(h[0] * 32 - a.x, h[1] * 32 - a.y); if (d < 330 && live) { sfx('stamp'); if (d < 120) punchIn(1.025, 140); if (full) fx.smoke(scr(h[0] * 32, h[1] * 32), { n: 5, r: 6, life: 420, spread: 70, alpha: 0.55, color: '#ffffff' }) } } })
      if (m.trunks) m.trunks.forEach((q, i) => { const el = trunkEls.current[i]; if (el) { const b = trunkBox(q, a.clk || 0); el.style.transform = `translate3d(${(b.x * z).toFixed(1)}px, ${(b.y * z).toFixed(1)}px, 0)`; el.style.zIndex = Math.round(b.y * 2) } })
      if (!C.paused && !C.fightAt) {
        let dx = (a.keys.r ? 1 : 0) - (a.keys.l ? 1 : 0), dy = (a.keys.d ? 1 : 0) - (a.keys.u ? 1 : 0), since = 0
        if (dx || dy) since = t - Math.min(...['l', 'r', 'u', 'd'].map((k) => a.keys[k] || t))
        if (!dx && !dy && a.hold && t - a.hold.t > 160) { const p = spot(a.hold.c), vx = p[0] - a.x, vy = p[1] - a.y; if (Math.hypot(vx, vy) > 10) { dx = vx; dy = vy; a.path = null; since = Math.hypot(vx, vy) * z > 130 ? t - a.hold.t : 0 } } // the finger stays, the land moves under it
        if (a.lock && !(m.ice && icy(m, a.x, a.y))) { if (!dx && !dy) a.lock = null; else { const h = Math.abs(dx) >= Math.abs(dy); if ((h ? [Math.sign(dx), 0] : [0, Math.sign(dy)]).join() === a.lock) dx = dy = 0; else a.lock = null } } // ashore: he stands until the key is let go
        if (!dx && !dy && a.path) { const nigh = Math.max(6, a.v * dt * 0.6); while (a.path.length > 1 && Math.hypot(a.path[0][0] - a.x, a.path[0][1] - a.y) < nigh) a.path.shift(); const p = a.path[0], vx = p[0] - a.x, vy = p[1] - a.y; if (Math.hypot(vx, vy) < nigh) { a.path.shift(); if (!a.path.length) { a.path = null; if (a.fly) { a.push = a.fly.list[0].d; a.pushT = 0 } const g = a.go; a.go = null; if (g) { const e = C.ents.find((q) => q.key === g.key); if (e) C.onUse(e) } } } else { dx = vx; dy = vy; since = a.path.length > 9 ? 9999 : 0 } }
        if (!dx && !dy && !a.path && a.push) { const w = a.fly?.list[0]; [dx, dy] = w?.to ? [w.d[0] * 14 + (w.d[0] ? 0 : w.at[0] - a.x), w.d[1] * 14 + (w.d[1] ? 0 : w.at[1] - a.y)] : a.push; a.pushT = (a.pushT || 0) + dt; if (a.pushT > 1.3) { a.push = null; a.pushT = 0; a.fly = null } }
        const cold = m.ice && !a.sl && icy(m, a.x, a.y)
        if (a.air || a.fall || a.ride || a.flat || a.cart || a.aim) dx = dy = 0
        // on a way he was sent he waits in front of a hammer or a trunk instead of walking under it
        if ((dx || dy) && (m.hammers || m.trunks) && (a.path || (a.push && a.fly?.list[0]?.to))) {
          const w = !a.path && a.fly?.list[0]?.to ? a.fly.list[0] : null, on1 = w ? 0 : a.path.findIndex((p) => !firm(m, ...p)), off1 = w ? -1 : a.path.findIndex((p, i) => i > on1 && firm(m, ...p)), way = w ? [] : a.path.slice(0, off1 > 0 ? off1 + 1 : 60)
          const near = firm(m, a.x, a.y) && on1 >= 0 && (w || Math.hypot(a.path[on1][0] - a.x, a.path[on1][1] - a.y) < 60), slow = C.load?.slow ? (WALK * C.load.slow) / RUN : 1
          if (a.path) since = 9999 // he runs where something may come down
          if (near && !clear(m, C.turned, [a.x, a.y], way, { ride: w?.d, swift: C.swift * slow, v: a.v, margin: a.going ? 0.06 : 0.14 }, a.clk || 0)) { dx = dy = 0; since = 0; a.pushT = 0; a.going = false; a.held = (a.held || 0) + dt; if (a.held > 0.35 && !a.dots) { a.dots = 1; C.onEdge?.('wait') } if (a.held > 14) { a.path = null; a.push = null; a.fly = null; a.held = 0 } } else { a.going = near; a.held = 0; a.dots = 0 }
        }
        // at the edge of a roof: pushing on takes him into the wind, if there is one
        if (m.air && !a.air && !a.fall) {
          if ((dx || dy) && atEdge(m, a.x, a.y, dx, dy)) {
            a.brink = (a.brink || 0) + dt
            if (a.brink > 0.1) { const o = C.kite && takeOff(m, C.lanes, a.x, a.y, dx, dy); if (o) { a.air = begin(o); a.path = null; a.push = null; a.pushT = 0; a.brink = 0; a.go = null; a.tilt = 0; dx = dy = 0; sfx('whoosh'); setTimeout(() => sfx('wind'), 90); punchIn(1.07, 260); if (full) fx.smoke(scr(a.x, a.y), { n: 7, r: 6, life: 420, spread: 50, alpha: 0.6, color: '#ffffff' }) } else if (a.brink > 0.3) { a.brink = -1.6; C.onEdge?.(C.kite ? 'calm' : 'none') } }
          } else if (a.brink > 0) a.brink = 0; else if (a.brink < 0) a.brink = Math.min(0, a.brink + dt)
        }
        if (a.sl) { dx = dy = 0 } else if (cold) {
          const h = Math.abs(dx) >= Math.abs(dy), dir = dx || dy ? (h ? [Math.sign(dx), 0] : [0, Math.sign(dy)]) : null
          if (!dir) a.lock = null
          else if (a.lock !== dir.join() && !(a.hold && !a.push && a.slEnd && a.hold.t < a.slEnd)) { // after a stop: a new key or a new touch
            const [cx, cy] = cellAt(a.x, a.y), r = slide(m, cx, cy, dir[0], dir[1], C.solid); a.push = null; a.pushT = 0; a.path = null
            if (r.n) { const [x, y] = midOf(r.x, r.y); a.sl = { x, y, dir, hit: r.hit, v: 150 }; sfx('slide'); C.onSlide?.() } else { a.lock = dir.join(); sfx('bump') }
          }
          dx = dy = 0
        }
        const d = Math.hypot(dx, dy), on = d > 0, run = on && !C.load?.slow && (a.keys.run || since > 650); if (!a.air && !a.cart) a.v += ((on ? (run ? RUN : WALK * (C.load?.slow || 1)) * C.swift : 0) - a.v) * Math.min(1, dt * (on ? 9 : 16))
        if (on) {
          const v = a.v * dt, mx = (dx / d) * v, my = (dy / d) * v * 0.88, wall = walkable(m, a.x, a.y, C.solid) ? C.solid : C.gates, ok = (x, y) => walkable(m, x, y, wall) && !(m.trunks && inTrunk(m, x, y, a.clk || 0) >= 0); let moved = false
          if (ok(a.x + mx, a.y + my)) { a.x += mx; a.y += my; moved = true } else if (ok(a.x + mx, a.y) && Math.abs(mx) > 0.2) { a.x += mx; moved = true } else if (ok(a.x, a.y + my) && Math.abs(my) > 0.2) { a.y += my; moved = true }
          // a hand's breadth beside a doorway or a belt: he finds the opening himself
          if (!moved && (!dx || !dy || Math.abs(dx) > 3 * Math.abs(dy) || Math.abs(dy) > 3 * Math.abs(dx))) { const h = Math.abs(dx) > Math.abs(dy), sx = Math.sign(dx) * 10, sy = Math.sign(dy) * 10; for (const o of [4, -4, 8, -8, 12, -12, 16, -16]) if (h ? ok(a.x + sx, a.y + o) && ok(a.x, a.y + Math.sign(o) * v * 0.7) : ok(a.x + o, a.y + sy) && ok(a.x + Math.sign(o) * v * 0.7, a.y)) { if (h) a.y += Math.sign(o) * v * 0.7; else a.x += Math.sign(o) * v * 0.7; moved = true; break } }
          if (moved) {
            a.stuck = 0; if (m.ice) { if (icy(m, a.x, a.y)) { const h = Math.abs(dx) >= Math.abs(dy), dir = h ? [Math.sign(dx), 0] : [0, Math.sign(dy)], [cx, cy] = cellAt(a.x, a.y), r = slide(m, cx, cy, dir[0], dir[1], C.solid), [x, y] = midOf(r.x, r.y); a.sl = { x, y, dir, hit: r.hit, v: 170 }; a.path = null; a.push = null; a.pushT = 0; sfx('slide'); C.onSlide?.() } else a.shore = midOf(...cellAt(a.x, a.y)) }
            a.run += v; while (a.run >= 4) { a.run -= 4; a.trail.unshift([a.x, a.y]); a.trail.length = 60 }
            a.step += v; if (a.step > (run ? 40 : 30)) {
              a.step = 0; a.foot *= -1; const gr = groundOf(m, a.x, a.y); sfx(`step_${gr}`)
              if (gr === 'sand' || gr === 'dirt' || gr === 'snow') { tracks.fillStyle = gr === 'snow' ? 'rgba(92,128,170,.5)' : gr === 'sand' ? 'rgba(150,104,48,.42)' : 'rgba(78,44,22,.34)'; const h = Math.abs(dx) > Math.abs(dy); tracks.fillRect(Math.round(a.x + (h ? 0 : a.foot * 4) - 2), Math.round(a.y - 3 + (h ? a.foot * 2.5 : 0)), h ? 5 : 3, h ? 3 : 5) }
              if (full) fx.smoke(scr(a.x - Math.sign(dx) * 5, a.y - 1), { n: run ? 3 : 1, r: run ? 5 : 3.5, life: 420, spread: run ? 26 : 10, alpha: run ? 0.5 : 0.32, rise: 14, color: DUST[gr] })
            }
          } else if (a.path && (a.stuck = (a.stuck || 0) + dt) > 0.5) { a.path = null; a.stuck = 0 }
          const nd = Math.abs(dx) > 4 || Math.abs(dx) > Math.abs(dy) * 0.4 ? (dx < 0 ? 'left' : 'right') : wasDir; if (nd !== wasDir) { wasDir = nd; setDir(nd) }
          const e = exitAt(m, a.x, a.y); if (e && !out) { if (C.onLeave(e) === false) { a.path = null; a.go = null; a.push = null; a.hold = null; a.fly = null; a.x -= mx * 2; a.y -= my * 2 } else out = true }
          for (const k in soft.current) { const q = soft.current[k]; if (!q?.el) continue; const hit = Math.abs(q.o.x - a.x) < 24 && a.y > q.o.y - 22 && a.y < q.o.y + 10; if (hit && !q.on) { q.on = true; q.el.classList.remove('rus'); void q.el.offsetWidth; q.el.classList.add('rus'); sfx('rustle'); if (full) fx.debris(scr(q.o.x, q.o.y - 14), { n: 4, colors: m.set === 'sand' ? ['#d8b45c', '#a98238'] : ['#7fd06b', '#3f9a47', '#f6b7d2'], speed: 90, size: 3, floor: 24 * z }) } else if (!hit) q.on = false }
        }
        for (const e of C.ents) if (e.pass) { const p = e.move ? e.move(a.clk || 0) : e; if (p && Math.hypot(p.x - a.x, p.y - a.y) < 30) C.onPass?.(e) }
        const w = a.cart ? 'cart' : a.air ? 'air' : a.fall ? 'fall' : a.ride ? 'ride' : a.sl ? 'slide' : on ? (run ? 'run' : 'walk') : ''; if (w !== wasWalk) { wasWalk = w; setWalk(w) }
        a.safe = Math.max(0, a.safe - dt)
        // the forest: standing in the grass he is hard to see, and nobody has eyes in the back
        const hid = wood && !a.cart && a.v < RUN - 20 && Object.values(soft.current).some((q) => q?.el && Math.abs(q.o.x - a.x) < 24 && a.y > q.o.y - 26 && a.y < q.o.y + 12); if (hid !== a.hid) { a.hid = hid; heroEl.current?.classList.toggle('hid', hid) }
        // the wild ones wander about their place; those who saw him come closer; townsfolk keep a little distance to each other
        const bodies = C.ents.filter((e) => e.type === 'person' || e.type === 'folk')
        for (const e of C.ents) {
          if (e.type !== 'wild' && e.type !== 'folk') continue
          const q = (a.wild[e.key] ??= { x: e.from?.[0] ?? e.x, y: e.from?.[1] ?? e.y, d: Math.random() < 0.5 ? 1 : -1, t: Math.random() * 2, vx: 0, vy: 0, full: !!e.from, ht: e.from ? 0 : 3 + Math.random() * 16 }), far = Math.hypot(a.x - q.x, a.y - q.y)
          if (e.haul && haul(e, q, dt, C)) continue
          if (e.watch && (q.lt = (q.lt ?? 1.6) - dt) <= 0) { q.d *= -1; q.lt = 1.9 }
          const face = q.d < 0 ? 1 : -1, front = (a.x - q.x) * face > -8, sight = !wood ? 104 : e.asleep ? 0 : hid ? (q.seen ? 60 : 30) : q.seen ? 150 : front ? 116 : a.v > WALK + 20 ? 84 : 42, look = wood && e.type === 'wild' && !e.asleep && !e.calm && far < 190; q.sneak = wood && !q.seen && (e.asleep || hid || !front); if (q.stun) { if (q.stun > (a.clk || 0)) { q.sneak = true; q.vx = q.vy = 0; q.t = Math.max(q.t, 0.3); q.seen = false } else { q.stun = 0; els.current[e.key]?.classList.remove('lit') } } if (C.beams && e.type === 'wild') { const lit = inLight(C.beams, q.x, q.y); if (lit !== !!q.lit) { q.lit = lit; els.current[e.key]?.classList.toggle('lit', lit); if (lit && far < 260) sfx('graze') } if (lit) { q.sneak = true; q.vx = q.vy = 0; q.t = Math.max(q.t, 0.3); q.seen = false; els.current[e.key]?.classList.remove('saw') } }
          if (look !== q.look) { q.look = look; els.current[e.key]?.classList.toggle('look', look) }
          const seen = e.type === 'wild' && !e.calm && !q.lit && !q.stun && a.safe <= 0 && far < sight && Math.hypot(q.x - e.x, q.y - e.y) < 170; if (seen && !q.seen) { q.seen = true; q.t = 0.45; q.vx = q.vy = 0; els.current[e.key]?.classList.add('saw'); sfx('alert') } if (!seen && q.seen) { q.seen = false; els.current[e.key]?.classList.remove('saw') }
          q.t -= dt
          if (seen && q.t <= 0) { q.vx = (a.x - q.x) / far * 84; q.vy = (a.y - q.y) / far * 72 }
          else if (q.t <= 0) { const home = Math.hypot(e.x - q.x, e.y - q.y) > e.r * CELL, an = home ? Math.atan2(e.y - q.y, e.x - q.x) : Math.random() * 6.3, rest = Math.random() < 0.5; q.vx = rest ? 0 : Math.cos(an) * 28; q.vy = rest ? 0 : Math.sin(an) * 22; q.t = 0.8 + Math.random() * 1.8 }
          let px = 0, py = 0; if (e.type === 'folk' && far < 460) for (const o of [...bodies, { x: a.x, y: a.y, key: '' }]) { if (o.key === e.key) continue; const p = a.wild[o.key] || o, ux = q.x - p.x, uy = (q.y - p.y) * 1.5, g = Math.hypot(ux, uy); if (g < 62) { const f = (62 - g) * 1.6; px += (g < 1 ? Math.cos(e.x) : ux / g) * f; py += (g < 1 ? Math.sin(e.x) : uy / g) * f } }
          const nx = q.x + (q.vx + px) * dt, ny = q.y + (q.vy + py) * dt, block = e.type === 'wild' ? C.solid : walkable(m, q.x, q.y, C.solid) ? C.solid : []; if (!e.boss && walkable(m, nx, ny, block) && !(m.ice && icy(m, nx, ny)) && !(m.belts && beltAt(m, nx, ny) >= 0) && !(m.trunks && !firm(m, nx, ny))) { q.x = nx; q.y = ny } else if (!seen) q.t = 0
          if (e.type === 'folk' && !q.vx && far < 60) q.d = a.x > q.x ? -1 : 1; else if (Math.abs(q.vx) > 4) q.d = q.vx > 0 ? -1 : 1
          q.go = q.vx || q.vy ? 1 : 0
          if (e.type === 'wild' && a.safe <= 0 && far < 32) { a.safe = 9; a.path = null; a.hold = null; C.onTouch({ ...e, x: q.x, y: q.y, sneak: !!q.sneak }) }
        }
        let best = null, bd = 50; if (!a.air && !a.fall && !a.cart && !a.aim) for (const e of C.ents) { if (e.type === 'wild' || !e.act) continue; const q = e.type === 'folk' ? a.wild[e.key] || e : e, dd = Math.hypot(q.x - a.x, (q.y - a.y) * 0.9 + (e.deep || 0)) - (e.wide || 0), far = dd - (e.prio || 0); if (dd < 50 && far < bd) { bd = far; best = e } }
        if ((best?.key || null) !== wasNear) { els.current[wasNear]?.classList.remove('hot'); wasNear = best?.key || null; els.current[wasNear]?.classList.add('hot'); setNear(best) }
      } else a.v = 0
      place(heroEl.current, a.x, a.y)
      const taken = [[a.x, a.y]] // when he turns back they step aside instead of standing in one spot
      pets.current.forEach((el, i) => { if (!el) return; let [x, y] = a.trail[Math.min(59, 13 + i * 15)]; for (const [px, py] of taken) if (Math.hypot(x - px, (y - py) * 1.5) < 42) { const sd = (Math.abs(px - a.x) > 6 ? px > a.x : wasDir === 'left') ? 1 : -1, nx = [px + sd * 46, px - sd * (px === a.x ? 46 : 92)].find((v) => walkable(m, v, y, C.solid)); if (nx != null) x = nx } taken.push([x, y]); const q = (el._p ??= { x, y }); const ox = q.x; q.x += (x - q.x) * Math.min(1, dt * 10); q.y += (y - q.y) * Math.min(1, dt * 10); place(el, q.x, q.y, -1); const go = Math.hypot(x - q.x, y - q.y) > 0.6; if (go !== el._go) { el._go = go; el.classList.toggle('go', go) } const f = el.firstChild, dl = Math.abs(q.x - ox) > 0.2 ? q.x - ox : a.x - q.x; if (Math.abs(q.x - ox) > 0.2 || Math.abs(dl) > 8) f.style.transform = dl < 0 ? 'scaleX(-1)' : '' })
      for (const e of C.ents) if (e.move) { const p = e.move(a.clk || 0), el = els.current[e.key]; if (el) { el.style.display = p ? '' : 'none'; if (p) place(el, p.x, p.y) } }
      for (const e of C.ents) {
        const mov = e.type === 'wild' || e.type === 'folk', q = mov ? a.wild[e.key] || e : e, tag = tags.current[e.key]
        if (mov && a.wild[e.key]) { const el = els.current[e.key]; if (el && e.type === 'folk') { const off = Math.abs(q.x - a.x) > size.w / z / 2 + 90 || Math.abs(q.y - a.y) > size.h / z / 2 + 120; if (off !== el._off) { el._off = off; el.style.display = off ? 'none' : '' } if (off) { if (tag?._s) { tag._s = false; tag.classList.remove('on') } continue } } place(el, q.x, q.y); if (el && el._go !== q.go) { el._go = q.go; el.classList.toggle('go', !!q.go) } if (el && el._d !== q.d) { el._d = q.d; el.style.setProperty('--face', q.d < 0 ? 1 : -1) } const f = el?.querySelector('.flip'); if (f) f.style.transform = q.d < 0 ? 'scaleX(-1)' : '' }
        if (tag) { const h = e.sha ? (e.size || 56) * (1 - artTop(e.sha)) + 5 : e.top || 56, dd = Math.hypot(q.x - a.x, q.y - a.y), show = e.mark || dd < (e.type === 'lot' ? 150 : 84) || (e.boss && dd < 190); tag.style.transform = `translate3d(${(q.x * z).toFixed(1)}px, ${((q.y - h) * z).toFixed(1)}px, 0)`; if (tag._s !== !!show) { tag._s = !!show; tag.classList.toggle('on', !!show) } const nm = dd < (e.type === 'lot' ? 150 : 84) || e.boss; if (tag._n !== nm) { tag._n = nm; tag.classList.toggle('full', !!nm) } }
      }
      // camera: the hero in the middle, a little ahead of him, never past the edge of the land; in a fight close to the fight
      const f = C.fightAt; let want = f ? zoomOf(size.w) : a.air ? 0.94 : a.cart ? 0.95 : 1; if (a.punch) { const p = (t - a.punch.t) / a.punch.ms; if (p >= 1) a.punch = null; else want *= 1 + (a.punch.k - 1) * Math.sin(Math.min(1, p * 1.6) * Math.PI / 2) * (1 - p) * 1.6 }
      a.k += (want - a.k) * (1 - Math.exp(-dt * (a.punch ? 24 : 5))); if (Math.abs(a.k - 1) < 0.002 && want === 1) a.k = 1
      const K = z * a.k, lead = a.v > 60 && !f ? (wasDir === 'left' ? -1 : 1) * Math.min(26, a.v / 7) : 0; a.lead = (a.lead || 0) + (lead - (a.lead || 0)) * Math.min(1, dt * 2.2)
      const gx = f ? f.x : a.x + a.lead, gy = (f ? f.y : a.y) - (f ? -10 : 18), W = size.w, H = size.h, lim = (g, whole, view) => (whole * K <= view ? (view - whole * K) / 2 : Math.max(view - whole * K, Math.min(0, view / 2 - g * K)))
      const tx = lim(gx, m.px, W), ty = f ? Math.round(H * (W < 700 ? 0.42 : 0.46) - gy * K) : lim(gy, m.py, H); if (a.cx == null) { a.cx = tx; a.cy = ty } const e = 1 - Math.exp(-dt * (f || a.punch ? 7 : 9)); a.cx += (tx - a.cx) * e; a.cy += (ty - a.cy) * e; a.ox = Math.round(a.cx); a.oy = Math.round(a.cy)
      if (world.current) world.current.style.transform = `translate3d(${a.ox}px, ${a.oy}px, 0)${a.k === 1 ? '' : ` scale(${a.k.toFixed(4)})`}`
      if (darkEl.current) { darkEl.current.style.setProperty('--x', `${(gx * K + a.ox).toFixed(0)}px`); darkEl.current.style.setProperty('--y', `${((gy - 10) * K + a.oy).toFixed(0)}px`) }
      // a tree in front of him turns thin
      for (const k in big.current) { const b = big.current[k]; if (!b?.el) continue; const o = b.o, hid = !f && a.y < o.y - PROP[o.k][3] && a.y > o.y - PROP[o.k][1] - 6 && Math.abs(a.x - o.x) < PROP[o.k][0] / 2 + 6; if (hid !== b.hid && !b.el.dataset.fade) { b.hid = hid; b.el.style.opacity = hid ? 0.42 : 1 } }
      // breath in the cold
      if (m.set === 'snow' && full && t - (a.breath || 0) > 2600 && !f) { a.breath = t; fx.smoke(scr(a.x + (wasDir === 'left' ? -13 : 13), a.y - 34), { n: 3, r: 4, life: 900, spread: 10, alpha: 0.55, rise: 12, color: '#ffffff' }) }
      // footprints fade
      if (t - wash > 700) { wash = t; tracks.save(); tracks.globalCompositeOperation = 'destination-out'; tracks.fillStyle = 'rgba(0,0,0,.1)'; tracks.fillRect(Math.max(0, a.x - 500), Math.max(0, a.y - 400), 1000, 800); tracks.restore() }
      life.current?.(t, dt, { ox: a.ox, oy: a.oy, K, hx: a.x, hy: a.y, fight: !!f })
      // where the story goes on
      if (arrow.current) { const g = C.target; if (!g || C.fightAt) arrow.current.style.display = 'none'; else { const X = g.x * K + a.ox, Y = (g.y - (g.up || 56)) * K + a.oy, inside = X > 24 && X < W - 24 && Y > 96 && Y < H - 60, cx = Math.max(26, Math.min(W - 26, X)), cy = Math.max(104, Math.min(H - 74, Y)); arrow.current.style.display = ''; arrow.current.style.transform = `translate(${cx}px, ${cy}px)`; arrow.current.dataset.in = inside ? 1 : 0; arrow.current.firstChild.style.rotate = inside ? '90deg' : `${Math.atan2(Y - cy, X - cx)}rad` } }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop); const box = root.current; return () => { cancelAnimationFrame(raf); if (box) box.style.transform = '' }
  }, [m, z, size.w, size.h, start.key]) // eslint-disable-line react-hooks/exhaustive-deps

  /** somebody of the town with a load: from his place to the wagon and back, by a way that exists. True while he is on it */
  const haul = (e, q, dt, C) => {
    if (!q.way) { q.ht -= dt; if (q.ht > 0) return false; if (!q.went && !q.full && Object.values(s.current.wild).filter((o) => o.way || o.went).length > 2) { q.ht = 3 + Math.random() * 9; return false } const to = q.full || !q.went ? e.haul : [e.x, e.y]; q.full = !q.went; q.way = findPath(m, [q.x, q.y], to, C.solid, 1800); if (!q.way?.length) { q.way = null; q.went = false; q.full = false; q.ht = 20; els.current[e.key]?.classList.remove('full'); return false } els.current[e.key]?.classList.toggle('full', q.full) }
    const p = q.way[0], vx = p[0] - q.x, vy = p[1] - q.y, d = Math.hypot(vx, vy), v = (q.full ? 44 : 62) * dt; if (Math.hypot(s.current.x - q.x, s.current.y - q.y) < 30) { q.go = 0; return true }
    if (d <= v + 1) { q.x = p[0]; q.y = p[1]; q.way.shift(); if (!q.way.length) { q.way = null; if (q.full) { q.full = false; q.went = true; q.ht = 1.2; els.current[e.key]?.classList.remove('full') } else { q.went = false; q.ht = 14 + Math.random() * 26 } } } else { q.x += (vx / d) * v; q.y += (vy / d) * v }
    if (Math.abs(vx) > 3) q.d = vx > 0 ? -1 : 1; q.go = 1; q.vx = q.vy = 0; q.t = 1; return true
  }
  const thing = (o, i) => { const [w, h, foot0] = PROP[o.k], foot = o.k === 'icerock' ? 15 : foot0, hit = h > 80 ? big : SOFT.has(o.k) ? soft : null; return <span key={i} ref={(e) => { all.current[i] = e; if (hit) hit.current[i] = e ? { el: e, o } : null }} className={`dw-th ${SWAY[o.k] ? `sway s${SWAY[o.k]}` : ''}`} style={{ left: (o.x - w / 2) * z, top: (o.y - h + 4) * z, width: w * z, height: h * z, zIndex: depth(o.y, o.k) + (o.k === 'flowers' || o.k === 'buoy' ? -800 : 0), '--d': `${-((o.x * 7 + o.y * 13) % 50) / 10}s` }}>{foot > 0 && <i className="sh" style={{ '--w': `${Math.max(40, (foot * 2.5 * 100) / w)}%` }} />}<img src={`./sprites/dw_${o.k}.png`} alt="" draggable="false" /></span> }
  const sprite = (e) => {
    if (e.sha !== undefined) return <span className="flip"><Mon sha={e.sha} img={img} size={(e.size || 56) * z} right={e.right} /></span>
    if (e.prop) { const [w, h, foot] = PROP[e.prop]; return <>{foot > 0 && !e.low && <i className="sh" style={{ '--w': `${Math.max(40, (foot * 2.5 * 100) / w)}%` }} />}<img src={`./sprites/dw_${e.prop}.png`} alt="" draggable="false" className={`${e.off ? 'off' : ''} ${e.type === 'fan' ? 'fan' : ''}`} style={{ scale: e.flip ? '-1 1' : undefined, width: w * z * (e.k || 1), height: h * z * (e.k || 1), rotate: e.turn ? '90deg' : undefined }} /></> }
    if (e.chest) return <><i className="sh" style={{ '--w': '86%' }} /><img src={`./sprites/chest_${e.open ? 'open' : 'closed'}.png`} alt="" draggable="false" style={{ width: 34 * z, height: 34 * z }} /></>
    return e.node || null
  }
  const wet = useMemo(() => waves(m), [m])
  // what stands here in the other time shows as a thin shape
  const echo = useMemo(() => { if (!m.twin) return []; const o = build(id, tide ? 0 : 1), has = new Set(m.things.map((q) => `${q.x},${q.y}`)); return o.things.filter((q) => !q.wall && !has.has(`${q.x},${q.y}`) && (q.row || (MAPS[id].props || []).some((p) => p[3] && p[0] === q.k && p[1] * 32 === q.x))) }, [m, id, tide])
  useEffect(() => { heroEl.current?.classList.toggle('hid', false); s.current.hid = false; setAim(null) }, [id])
  return <div className={`dw-map ${m.set === 'roof' ? 'sky' : m.set === 'train' ? 'rails' : m.set === 'works' ? 'pit' : m.set === 'glass' ? 'night' : ''}`} ref={root} data-aim={aim ? 1 : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { s.current.hold = null; if (s.current.aim) s.current.aim.p = null; dots.current?.replaceChildren() }} data-testid="dw-map" data-map={id}>
    <div className="dw-world" ref={world} style={{ width: m.px * z, height: m.py * z }}>
      {m.set === 'train' && <i className="dw-rails" aria-hidden="true" style={{ backgroundSize: `${64 * z}px ${64 * z}px`, '--l': `${-192 * z}px`, animation: motionOn().full ? undefined : 'none' }} />}
      <canvas ref={cv} width={m.px} height={m.py} style={{ width: m.px * z, height: m.py * z }} />
      {wet && <i className="dw-waves" aria-hidden="true" style={{ maskImage: `url(${wet})`, WebkitMaskImage: `url(${wet})`, backgroundSize: `${96 * z}px ${64 * z}px` }} />}
      <canvas ref={ghost} className="ghost" aria-hidden="true" />
      <canvas ref={trace} width={m.px} height={m.py} aria-hidden="true" style={{ width: m.px * z, height: m.py * z }} />
      {(m.belts || []).map((b, i) => { const [x, y, w, h] = b.r, [dx, dy] = beltDir(m, turned || {}, i), wide = (dx ? h : w) * 32, long = (dx ? w : h) * 32; return <i key={`b${i}`} className="dw-belt" aria-hidden="true" style={{ left: (x + w / 2) * 32 * z, top: (y + h / 2) * 32 * z, width: wide * z, height: long * z, margin: `${(-long / 2) * z}px 0 0 ${(-wide / 2) * z}px`, rotate: `${dx > 0 ? 90 : dx < 0 ? -90 : dy > 0 ? 180 : 0}deg`, backgroundImage: `url(./sprites/dw_belt${b.fast ? 1 : 0}.png)`, backgroundSize: `${wide * z}px ${64 * z}px`, '--l': `${-64 * z}px`, '--t': `${64 / (b.fast ? FAST : SLOW)}s` }} /> })}
      {beams && <svg className="dw-beams" width={m.px * z} height={m.py * z} viewBox={`0 0 ${m.px} ${m.py}`} aria-hidden="true">{beams.segs.map(([a, b, c, d], i) => <g key={`${a},${b},${c},${d},${i}`}><line x1={a} y1={b - 8} x2={c} y2={d - 8} className="o" /><line x1={a} y1={b - 8} x2={c} y2={d - 8} className="i" /></g>)}</svg>}
      {echo.map((o, i) => <img key={`e${i}`} src={`./sprites/dw_${o.k}.png`} alt="" draggable="false" className="dw-echo" style={{ left: (o.x - PROP[o.k][0] / 2) * z, top: (o.y - PROP[o.k][1] + 4) * z, width: PROP[o.k][0] * z, height: PROP[o.k][1] * z }} />)}
      {(m.hammers || []).map((h, i) => <span key={`h${i}`} ref={(e) => { hams.current[i] = e }} className="dw-ham" data-s="up" style={{ left: (h[0] * 32 - PROP.hammer0[0] / 2) * z, top: (h[1] * 32 + 12 - PROP.hammer0[1]) * z, width: PROP.hammer0[0] * z, height: PROP.hammer0[1] * z, zIndex: Math.round((h[1] * 32 + 9) * 2) }}><i className="mark" /><img className="u" src="./sprites/dw_hammer0.png" alt="" draggable="false" /><img className="d" src="./sprites/dw_hammer1.png" alt="" draggable="false" /></span>)}
      {(m.trunks || []).map((q, i) => <span key={`t${i}`} ref={(e) => { trunkEls.current[i] = e }} className="dw-trunk">{Array.from({ length: q[3] || 1 }, (_, n) => <img key={n} src="./sprites/dw_trunk.png" alt="" draggable="false" style={{ width: 60 * z, height: 60 * z, left: -30 * z, top: (-(q[3] || 1) * 32 - 20 + n * 32) * z }} />)}</span>)}
      {(m.rafts || []).flatMap(([x, y, a]) => Array.from({ length: Math.ceil(a / 2) }, (_, i) => <img key={`r${x}${y}${i}`} src="./sprites/dw_raft.png" alt="" draggable="false" className={`dw-raft ${tide ? '' : 'sunk'}`} style={{ left: ((x + i * 2 + 1) * 32 - 34) * z, top: (y * 32 + 4) * z, width: 68 * z, height: 52 * z, '--n': i }} />))}
      {m.things.map(thing)}
      {ents.map((e) => <button key={e.key} type="button" ref={(el) => { els.current[e.key] = el }} className={`dw-ent ${e.type} ${e.off ? 'spent' : ''}`} style={e.type === 'wild' || e.type === 'folk' ? { display: fightAt?.key === e.key ? 'none' : undefined } : { visibility: fightAt?.key === e.key ? 'hidden' : undefined, transform: `translate3d(${e.x * z}px, ${e.y * z}px, 0)`, zIndex: depth(e.y, e.prop, e.k) + (e.low ? -600 : 0) }} onPointerDown={(v) => v.stopPropagation()} onClick={() => { if (!paused) { const q = s.current.wild[e.key]; walkTo(q ? { ...e, x: q.x, y: q.y } : e) } }} data-testid={`dw-e-${e.key}`} aria-label={e.th}>
        <span className="sp">{e.type === 'wild' && (m.region || 1) === 1 && !m.safe && <i className="dw-sight" />}{sprite(e)}{e.asleep && <i className="dw-zz">z</i>}{e.load != null && <Cel sheet="loads" i={e.load} k={z * 0.8} className="ld" />}</span></button>)}
      {!fightAt && team.map((u, i) => <span key={u.life.id} className={`dw-pet ${walk === 'air' ? 'air' : walk === 'fall' ? 'gone' : ''}`} ref={(el) => { pets.current[i] = el }}><span><Mon sha={book.art(u.key)} img={img} size={standSize(img[book.art(u.key)] || '', i ? 0.9 : 1) * z} right />{m.air && walk === 'air' && <img className="dw-kite sm" src="./sprites/dw_kite.png" alt="" draggable="false" style={{ width: 27 * z, height: 45 * z }} />}</span></span>)}
      <span className={`dw-me ${walk === 'air' ? 'air' : walk === 'fall' ? 'fall' : walk === 'ride' ? 'ride' : walk === 'cart' ? 'cart' : ''}`} ref={heroEl} data-testid="dw-hero" data-dir={dir} style={fightAt ? { visibility: 'hidden' } : undefined}>{walk === 'cart' && <span className="dw-rig" ref={rig} data-way="h" data-tip="0">{['car0', 'car1', 'carf0', 'carf1'].map((k) => <img key={k} className={k} src={`./sprites/dw_${k}.png`} alt="" draggable="false" style={{ width: PROP[k][0] * z, height: PROP[k][1] * z }} />)}</span>}<Hero look={look} stage={stage} size={64 * z} act={walk && walk !== 'slide' && walk !== 'ride' && walk !== 'cart' ? 'walk' : 'idle'} fast={walk === 'run'} className={walk === 'slide' ? 'sliding' : ''} face={dir} />{(walk === 'air' || (walk === 'fall' && m.air)) && <img className="dw-kite" src="./sprites/dw_kite.png" alt="" draggable="false" style={{ width: 49 * z, height: 81 * z }} />}{load && <span className={`dw-load ${load.kind}`} style={{ bottom: (load.kind === 'crate' ? 49 : 10) * z }} data-testid="dw-load">{load.node}</span>}</span>
      <div className="dw-points" ref={points} aria-hidden="true" style={{ display: 'none' }} />
      {m.balls && <span className="dw-ball" ref={ballEl} style={{ display: 'none' }} aria-hidden="true"><img src="./sprites/dw_ball.png" alt="" style={{ width: 34 * z, height: 33 * z, margin: `${-26 * z}px 0 0 ${-17 * z}px` }} /></span>}
      {aim && <div className="dw-aim" ref={dots} aria-hidden="true" />}
      {floor}
      {!fightAt && <div className="dw-names" aria-hidden="true">{ents.filter((e) => e.name || e.mark).map((e) => <span key={e.key} ref={(el) => { tags.current[e.key] = el }} className="dw-nm">{e.mark && <em className={e.mark}>{e.mark === 'ask' ? '!' : e.mark === 'done' ? '✓' : '…'}</em>}{e.name && <b>{e.name}</b>}</span>)}</div>}
      {fightAt && <i className="dw-dim" />}{children}
    </div>
    <Life m={m} size={size} night={night} api={life} storm={storm} lanes={m.air ? lanes : null} />
    {(m.dark || m.dim || night) && <div ref={darkEl} className={`dw-dark ${m.dark ? 'cave' : m.dim ? 'dim' : 'night'}`} aria-hidden="true" />}
    <div className="dw-arrow" ref={arrow} aria-hidden="true"><span>➤</span></div>
    {near && !paused && !fightAt && <button type="button" className="dw-use" onPointerDown={(e) => e.stopPropagation()} onClick={() => onUse(near)} data-testid="dw-use">{near.act}<kbd>E</kbd></button>}
    {walk === 'cart' && !paused && !fightAt && <div className="dw-cartbar" data-testid="dw-cartbar"><button type="button" className="off" onPointerDown={(e) => e.stopPropagation()} onClick={getOff} data-testid="dw-cartoff">ลงรถ</button><span className="v"><i /><em style={{ left: `${(NEED.logs / TOP) * 100}%` }}>🪵</em><em style={{ left: `${(NEED.rubble / TOP) * 100}%` }}>🪨</em></span><button type="button" className="pump" onPointerDown={(e) => { e.stopPropagation(); push() }} data-testid="dw-pump"><i />โยก!</button></div>}
    {aim && !paused && <div className="dw-aimhint" data-testid="dw-aimhint"><span>ลากถอยหลังแล้วปล่อย<small> หรือใช้ปุ่มลูกศรกับ Space</small></span><button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => { s.current.aim = null; setAim(null) }}>เลิก</button></div>}
    {adrift && !paused && !fightAt && <button type="button" className="dw-shore" onPointerDown={(e) => e.stopPropagation()} onClick={goBack} data-testid="dw-shore">↩ กลับฝั่ง</button>}
    <span hidden data-tick={tick} />
  </div>
}
/** a mask of the open water, two dots a cell: the moving light on it is drawn by CSS */
function waves(m) {
  if (typeof document === 'undefined' || !m.g.some((r) => r.includes('~'))) return null
  const c = document.createElement('canvas'); c.width = m.w * 2; c.height = m.h * 2; const x = c.getContext('2d'); x.fillStyle = '#000'
  const deep = (i, j) => { const q = m.g[j]?.[i]; return q === undefined || q === '~' || q === '=' }
  for (let j = 0; j < m.h * 2; j++) for (let i = 0; i < m.w * 2; i++) if (deep((i - 1) >> 1, (j - 1) >> 1) && deep((i + 1) >> 1, (j - 1) >> 1) && deep((i - 1) >> 1, (j + 1) >> 1) && deep((i + 1) >> 1, (j + 1) >> 1)) x.fillRect(i, j, 1, 1)
  return c.toDataURL()
}
