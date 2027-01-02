/** The round map in the corner (owner 30 Dec 2026: "ควรทำมินิแมพวงกลมไว้ด้านบนขวา", 31 Dec: true pictures instead of coloured squares): the place as it
 *  stands today (mappic.js), north up, he in the middle; ways out on the rim, monsters, people and things as pins, by night the windows shine. */
import { groundOf } from './ground'
import { still } from '../BattleScene'
import { picNow, sigOf, lights, pinsOf, PIN } from './mappic'
const { performance } = globalThis
const REACH = 12.5, Z = 12 // how many cells from the middle to the rim; pixels of the small picture for a cell
/** the middle of a way out, in px of the map */
export const doorAt = (m, e) => (e.side === 'N' ? [(e.at + 1) * 32, 30] : e.side === 'S' ? [(e.at + 1) * 32, m.py - 18] : e.side === 'W' ? [20, (e.at + 1) * 32] : [m.px - 20, (e.at + 1) * 32])
const TURN = { N: -Math.PI / 2, S: Math.PI / 2, W: Math.PI, E: 0 }
/** a pin of the sheet, sharp: whole screen pixels for each of its own */
export function pin(g, i, x, y, k) { const im = still('map_pins'); if (im) g.drawImage(im, (i % 6) * 28, Math.floor(i / 6) * 28, 28, 28, Math.round(x - 14 * k), Math.round(y - 14 * k), 28 * k, 28 * k) }
export const wedge = (g, X, Y, an, c, z, D) => { g.save(); g.translate(X, Y); g.rotate(an); for (const [col, e] of [['#160c26', 2 * D], [c, 0]]) { g.fillStyle = col; g.beginPath(); g.moveTo(z + e, 0); g.lineTo(-z * 0.8 - e * 0.6, -z - e * 0.8); g.lineTo(-z * 0.35, 0); g.lineTo(-z * 0.8 - e * 0.6, z + e * 0.8); g.closePath(); g.fill() } g.restore() }
export function radar(cv, s) {
  const m = s.m, D = s.dpr, px = Math.round(cv.clientWidth * D); if (!m || !px) return; if (cv.width !== px) { cv.width = px; cv.height = px }
  const g = cv.getContext('2d'), R = px / 2, rim = px * 0.41, k = rim / (REACH * 32), a = s.me, P = (x, y) => [R + (x - a.x) * k, R + (y - 10 - a.y) * k], t = performance.now() / 1000
  if (s.sigOf !== s.extra || s.sigEnts !== s.ents || s.sigBeds !== s.beds) { s.sigOf = s.extra; s.sigEnts = s.ents; s.sigBeds = s.beds; s.sig = sigOf(s) } // a new text only when a list is new
  const things = [...(s.extra || []), ...(s.ents || []).filter((e) => e.prop).map((e) => ({ k: e.prop, x: e.x, y: e.y }))], pic = picNow(m, Z, { things, beds: s.beds, flat: s.flat }, s.sig) || (s.lastMap === m.key ? s.lastPic : null); if (pic) { s.lastPic = pic; s.lastMap = m.key }
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, px, px); g.save(); g.beginPath(); g.arc(R, R, rim + 2 * D, 0, 7); g.clip(); g.fillStyle = groundOf(m).back; g.fillRect(0, 0, px, px); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
  const [ox, oy] = P(0, 10); if (pic) g.drawImage(pic, ox, oy, m.px * k, m.py * k)
  if (s.night) { g.fillStyle = 'rgba(12,14,66,.5)'; g.fillRect(0, 0, px, px); for (const o of lights(m, things)) { const [X, Y] = P(o.x, o.y - 12); if (Math.hypot(X - R, Y - R) > rim) continue; g.fillStyle = 'rgba(253,186,80,.3)'; g.fillRect(Math.round(X - 4 * D), Math.round(Y - 3 * D), 8 * D, 6 * D); g.fillStyle = '#fde68a'; g.fillRect(Math.round(X - 1.5 * D), Math.round(Y - D), 3 * D, 2 * D) } }
  const dot = (x, y, r, c) => { const [X, Y] = P(x, y); if (Math.hypot(X - R, Y - R) > rim) return; g.fillStyle = '#160c26'; g.fillRect(Math.round(X - r - D), Math.round(Y - r - D), Math.round(2 * r + 2 * D), Math.round(2 * r + 2 * D)); g.fillStyle = c; g.fillRect(Math.round(X - r), Math.round(Y - r), Math.round(2 * r), Math.round(2 * r)) }
  for (const e of s.ents) if (e.route && e.mark) dot(e.x,e.y,2*D,e.route==='event'?'#ffe474':'#77ebdb')
  for (const e of s.ents) if (e.gather != null) dot(e.x, e.y, 1.6 * D, '#86efac')
  for (const p of s.packs) if (p.kind === 'pack') dot(p.px, p.py, 2.3 * D, p.glow?.some(Boolean) ? '#67e8f9' : p.seen ? '#fb7185' : '#ef4444')
  for (const f of s.folk) if (PIN[f.place || f.npc] == null) dot(f.x, f.y, (f.mark ? 2.6 : 1.8) * D, f.mark ? '#fde047' : '#93c5fd')
  // pins: the ones that call are never covered, and those far away wait on the rim; the others only when they are near
  g.imageSmoothingEnabled = false; const z = Math.max(1, Math.round((14 * D) / 28 * (px / D > 130 ? 1.25 : 1))), l = pinsOf(s).sort((p, q) => !!p.hot - !!q.hot), survey = s.gear?.survey > Date.now()
  // people and houses are small marks here (the large map has their pins): green = ready, yellow = asks, red = waits to be played, gold = the rest
  const big = new Set([PIN.warp, PIN.camp, PIN.chest, PIN.boss, PIN.elite]), tone = { '✓': '#4ade80', '!': '#fde047', '★': '#f43f5e' }
  for (const p of l) if (!big.has(p.i) && !p.foe) { const r = (p.hot ? 3 : 1.8) * D, [X, Y] = P(p.x, p.y - 8), d = Math.hypot(X - R, Y - R), far = rim - 5 * D; if (d > far && (!p.hot || m.id === 'home')) continue; const q = d > far ? far / d : 1; g.fillStyle = '#160c26'; g.fillRect(Math.round(R + (X - R) * q - r - D), Math.round(R + (Y - R) * q - r - D), Math.round(2 * r + 2 * D), Math.round(2 * r + 2 * D)); g.fillStyle = tone[p.hot] || '#fbbf24'; g.fillRect(Math.round(R + (X - R) * q - r), Math.round(R + (Y - R) * q - r), Math.round(2 * r), Math.round(2 * r)) }
  for (const p of l) if (big.has(p.i) || p.foe) { const [X, Y] = P(p.x, p.y - 14), d = Math.hypot(X - R, Y - R), far = rim - 9 * D; if (d > far && !(survey && p.found) && !p.foe) continue; const q = d > far ? far / d : 1; g.globalAlpha = d > far ? 0.92 : 1; pin(g, p.i, R + (X - R) * q, R + (Y - R) * q, z); g.globalAlpha = 1 }
  g.restore()
  for (const o of s.doors || []) { const [x, y] = doorAt(m, o.e), [X, Y] = P(x, y), d = Math.hypot(X - R, Y - R), far = rim - 3 * D, q = d > far ? far / d : 1; wedge(g, R + (X - R) * q, R + (Y - R) * q, d > far ? Math.atan2(Y - R, X - R) : TURN[o.e.side], o.lock ? '#94a3b8' : '#4ade80', 5 * D, D) }
  const ring = still('map_ring'); if (ring) g.drawImage(ring, 0, 0, px, px)
  if (s.aim) { const [X, Y] = P(s.aim.x, s.aim.y), d = Math.hypot(X - R, Y - R), far = rim - 7 * D, q = d > far ? far / d : 1, x = R + (X - R) * q, y = R + (Y - R) * q - Math.abs(Math.sin(t * 3)) * 3 * D; g.fillStyle = '#160c26'; g.fillRect(Math.round(x - 5 * D), Math.round(y - 5 * D), 10 * D, 10 * D); g.fillStyle = '#fde047'; g.fillRect(Math.round(x - 3.5 * D), Math.round(y - 3.5 * D), 7 * D, 7 * D) }
  wedge(g, R, R, a.face ?? (a.d < 0 ? Math.PI : 0), '#fff7ed', 6.4 * D, D)
}
