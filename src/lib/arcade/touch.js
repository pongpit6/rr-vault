/**
 * One-thumb gestures for the arcade games (owner 22 Dec 2026: "ปุ่มมันกดยาก … มือเราไม่ได้อยู่ตรงนั้น").
 * The finger touches the game itself: tap, click (a quick tap that ended), hold, drag and flick. Positions are 0..1 of the
 * view; distances are measured against its shorter side, so a flick feels the same on every screen. Pure: time is passed in.
 */
export const FLICK = 0.085, FLICK_MS = 150, CLICK_MS = 260, SLOP = 0.05
export function makeGesture() {
  let d = null, out = {}
  const G = {
    down(x, y, t, ar = 1) { d = { x0: x, y0: y, x, y, t0: t, ar, trail: [[x, y, t]], flicks: 0, at: -1e9, moved: 0 }; out.tap = { x, y } },
    move(x, y, t) {
      if (!d) return
      d.x = x; d.y = y; d.trail.push([x, y, t]); while (d.trail.length > 2 && t - d.trail[0][2] > FLICK_MS) d.trail.shift()
      const sx = d.ar > 1 ? 1 : 1 / d.ar, sy = d.ar > 1 ? d.ar : 1 // ar = height / width: both axes in units of the shorter side
      d.moved = Math.max(d.moved, Math.hypot((x - d.x0) * sx, (y - d.y0) * sy))
      const [a, b] = d.trail[0], dx = (x - a) * sx, dy = (y - b) * sy
      if (Math.hypot(dx, dy) >= FLICK && t - d.at > 220) { d.at = t; d.flicks++; d.trail = [[x, y, t]]; out.flick = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down' }
    },
    up(t) { if (d && !d.flicks && t - d.t0 <= CLICK_MS && d.moved < SLOP) out.click = { x: d.x, y: d.y }; if (d) out.up = true; d = null },
    cancel() { d = null; out = {} },
    /** what happened since the last read, plus the finger that is still down */
    read(t) { const o = { ...out, on: !!d, pos: d && { x: d.x, y: d.y }, held: d && !d.flicks && d.moved < SLOP * 1.6 ? (t - d.t0) / 1000 : 0, flicks: d?.flicks || 0, age: d ? (t - d.t0) / 1000 : 0 }; out = {}; return o },
  }
  return G
}

/**
 * When did the finger really land? A click fires when the finger is lifted, and a handler can run a frame or two late, so the
 * browser's own time of the touch is used: ageOf = how many ms ago, touchedAt = when, on the Date.now() clock.
 */
export function ageOf(e, now = performance.now()) { const a = e?.timeStamp > 0 ? now - e.timeStamp : 0; return a > 0 && a < 400 ? a : 0 }
export const touchedAt = (e) => Date.now() - ageOf(e)
/** what is seen on a phone is a little older than the clock: a press counts for the best moment of the last LAG_MS */
export const LAG_MS = 90
export function bestMoment(ms, miss, lag = LAG_MS) { let b = ms, d = Infinity; for (let k = 0; k <= lag; k += 10) { const t = Math.max(0, ms - k), v = miss(t); if (v < d - 1e-9) { d = v; b = t } } return b }
