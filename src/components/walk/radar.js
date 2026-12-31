/** The round map in the corner (owner 30 Dec 2026: "ควรทำมินิแมพวงกลมไว้ด้านบนขวา"): the ground as it lies, north up, he in the middle; ways out on the rim, monsters, camp fires, things to pick, people with a sign. */
import { groundOf } from './ground'
import { PROP } from '../../lib/walk/lands'
const Z = 4, REACH = 13.5 // pixels of the sheet for a cell; how many cells from the middle to the rim
const sheets = {}
/** the ground of a map in small: one square a cell, darker where something big stands */
export function chart(m) {
  if (sheets[m.id]) return sheets[m.id]; const c = document.createElement('canvas'), g = c.getContext('2d'), col = groundOf(m).map; c.width = m.w * Z; c.height = m.h * Z
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { g.fillStyle = col[m.g[y][x]] || col['.']; g.fillRect(x * Z, y * Z, Z, Z) }
  for (const o of m.things) { const p = PROP[o.k]; if (!p.a) continue; const w = Math.max(2, Math.round(p.a / 6)), h = Math.max(2, Math.round((p.b || 8) / 6)); g.fillStyle = 'rgba(10,6,24,.5)'; g.fillRect(Math.round((o.x / 32) * Z - w / 2), Math.round((o.y / 32) * Z - h), w, h) }
  return (sheets[m.id] = c)
}
/** the middle of a way out, in px of the map */
export const doorAt = (m, e) => (e.side === 'N' ? [(e.at + 1) * 32, 30] : e.side === 'S' ? [(e.at + 1) * 32, m.py - 18] : e.side === 'W' ? [20, (e.at + 1) * 32] : [m.px - 20, (e.at + 1) * 32])
const TURN = { N: -Math.PI / 2, S: Math.PI / 2, W: Math.PI, E: 0 }
export function radar(cv, s) {
  const m = s.m, D = s.dpr, px = Math.round(cv.clientWidth * D); if (!m || !px) return; if (cv.width !== px) { cv.width = px; cv.height = px }
  const g = cv.getContext('2d'), R = px / 2, k = (R - 5 * D) / (REACH * 32), a = s.me, P = (x, y) => [R + (x - a.x) * k, R + (y - 10 - a.y) * k]
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, px, px); g.save(); g.beginPath(); g.arc(R, R, R - 3 * D, 0, 7); g.clip(); g.fillStyle = groundOf(m).back; g.fillRect(0, 0, px, px); g.imageSmoothingEnabled = false
  const [ox, oy] = P(0, 10); g.drawImage(chart(m), ox, oy, m.px * k, m.py * k); if (s.night) { g.fillStyle = 'rgba(14,16,60,.34)'; g.fillRect(0, 0, px, px) }
  const dot = (x, y, r, c, line = '#160c26') => { const [X, Y] = P(x, y); if (Math.hypot(X - R, Y - R) > R - 2 * D) return; g.fillStyle = line; g.fillRect(Math.round(X - r - D), Math.round(Y - r - D), Math.round(2 * r + 2 * D), Math.round(2 * r + 2 * D)); g.fillStyle = c; g.fillRect(Math.round(X - r), Math.round(Y - r), Math.round(2 * r), Math.round(2 * r)) }
  for (const e of s.ents) { if (e.gather != null) dot(e.x, e.y, 1.6 * D, '#86efac'); else if (e.camp) dot(e.x, e.y, 2.6 * D, e.glow ? '#fb923c' : '#a8a29e'); else if (e.chest && e.act) dot(e.x, e.y, 2 * D, '#fde047'); else if (e.board) dot(e.x, e.y, 2.4 * D, '#fcd34d'); else if (e.warp) { dot(e.x, e.y, 3 * D, e.awake ? '#2dd4bf' : '#a8a29e'); dot(e.x, e.y, 1 * D, '#f0fdfa', '#0f766e') } }
  if (s.gear?.survey > Date.now()) for (const e of s.ents) if (e.chest && e.act) { const [X, Y] = P(e.x, e.y), d = Math.hypot(X - R, Y - R), far = R - 9 * D; if (d > far) { g.fillStyle = '#160c26'; const x = R + ((X - R) / d) * far, y = R + ((Y - R) / d) * far; g.fillRect(x - 4 * D, y - 4 * D, 8 * D, 8 * D); g.fillStyle = '#fde047'; g.fillRect(x - 2.6 * D, y - 2.6 * D, 5.2 * D, 5.2 * D) } }
  for (const f of s.folk) dot(f.x, f.y, (f.mark ? 2.6 : 1.8) * D, f.mark ? '#fde047' : '#93c5fd')
  for (const p of s.packs) { const gl = p.glow?.some(Boolean); dot(p.px, p.py, (p.kind === 'boss' ? 4 : p.kind === 'elite' ? 3.2 : 2.3) * D, gl ? '#67e8f9' : p.kind === 'boss' ? '#dc2626' : p.kind === 'elite' ? '#f97316' : '#f87171') }
  g.restore()
  g.lineWidth = 3 * D; g.strokeStyle = '#160c26'; g.beginPath(); g.arc(R, R, R - 2 * D, 0, 7); g.stroke(); g.lineWidth = 1.5 * D; g.strokeStyle = s.night ? '#93a5e8' : '#d9c38a'; g.beginPath(); g.arc(R, R, R - 3 * D, 0, 7); g.stroke()
  const wedge = (X, Y, an, c, z) => { g.save(); g.translate(X, Y); g.rotate(an); g.fillStyle = '#160c26'; g.beginPath(); g.moveTo(z + 2 * D, 0); g.lineTo(-z * 0.8 - D, -z - 1.5 * D); g.lineTo(-z * 0.8 - D, z + 1.5 * D); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(z, 0); g.lineTo(-z * 0.6, -z * 0.85); g.lineTo(-z * 0.6, z * 0.85); g.fill(); g.restore() }
  for (const o of s.doors || []) { const [x, y] = doorAt(m, o.e), [X, Y] = P(x, y), d = Math.hypot(X - R, Y - R), far = R - 8 * D, q = d > far ? far / d : 1; wedge(R + (X - R) * q, R + (Y - R) * q, d > far ? Math.atan2(Y - R, X - R) : TURN[o.e.side], o.lock ? '#94a3b8' : '#4ade80', 6 * D) }
  if (s.aim) { const [X, Y] = P(s.aim.x, s.aim.y), d = Math.hypot(X - R, Y - R), far = R - 8 * D, q = d > far ? far / d : 1; g.fillStyle = '#160c26'; const x = R + (X - R) * q, y = R + (Y - R) * q; g.beginPath(); g.arc(x, y, 5 * D, 0, 7); g.fill(); g.fillStyle = '#fde047'; g.beginPath(); g.arc(x, y, 3.4 * D, 0, 7); g.fill() }
  wedge(R, R, a.face ?? (a.d < 0 ? Math.PI : 0), '#fff7ed', 5.4 * D)
}
