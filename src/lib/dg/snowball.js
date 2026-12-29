/**
 * The big snowball of the snow lands (29 Dec 2026): pulled back like a slingshot, it rolls far on ice and soon stops in snow,
 * grows on its way, comes back from walls and breaks what is meant to break. Pure; the screen only draws it.
 */
import { icy } from './maps.js'
export const PULL = 118, SPEED = 640, R0 = 12, RMAX = 22, HIT = 110
/** a pull (from the ball to the finger, map px) becomes a throw the other way; short pulls are no throw */
export const launch = (x, y, px, py) => { const d = Math.hypot(px, py); if (d < 16) return null; const v = (Math.min(d, PULL) / PULL) * SPEED; return { x, y, vx: (-px / d) * v, vy: (-py / d) * v, r: R0, run: 0 } }
const solid = (m, x, y) => x < 14 || y < 22 || x > m.px - 14 || y > m.py - 10 || m.block[Math.floor((y - 5) / 16)]?.[Math.floor(x / 16)] !== 0
/**
 * On for dt seconds in steps of at most 5 px. things: [{ key, x, y, w }] that it can hit, each once.
 * Returns { hit: [things], bounce: how often, end: true when it lies still }.
 */
export function rollBall(m, b, dt, things = []) {
  const out = { hit: [], bounce: 0, end: false }; let v = Math.hypot(b.vx, b.vy), left = v * dt
  const slow = icy(m, b.x, b.y) ? 46 : 205
  while (left > 0.01 && v > 1) {
    const st = Math.min(5, left), ux = b.vx / v, uy = b.vy / v, k = b.r * 0.62; left -= st
    let nx = b.x + ux * st, ny = b.y + uy * st
    if (solid(m, nx + Math.sign(ux) * k, b.y)) { b.vx *= -0.74; b.vy *= 0.94; nx = b.x; out.bounce++ }
    if (solid(m, b.x, ny + Math.sign(uy) * k * 0.7)) { b.vy *= -0.74; b.vx *= 0.94; ny = b.y; out.bounce++ }
    b.x = nx; b.y = ny; b.run += st; b.r = Math.min(RMAX, R0 + b.run / 62); v = Math.hypot(b.vx, b.vy)
    for (const t of things) if (v > HIT && !b.was?.includes(t.key) && Math.hypot(t.x - b.x, (t.y - b.y) * 1.25) < b.r + (t.w || 13)) { b.was = [...(b.was || []), t.key]; out.hit.push(t); b.vx *= 0.8; b.vy *= 0.8; v *= 0.8 }
  }
  const n = Math.max(0, v - slow * dt); if (v > 0) { b.vx *= n / v; b.vy *= n / v } if (n < 22) out.end = true
  return out
}
/** where a throw would go: dots every 24 px of its way for the screen, past the first wall only a little */
export function aimDots(m, b0, n = 11) { const b = { ...b0 }, d = []; let last = 0, after = 0; for (let i = 0; i < 400 && d.length < n && after < 4; i++) { const r = rollBall(m, b, 1 / 120); if (r.bounce) after ||= 1; if (b.run - last >= 24) { last = b.run; d.push([b.x, b.y]); if (after) after++ } if (r.end) break } return d }
