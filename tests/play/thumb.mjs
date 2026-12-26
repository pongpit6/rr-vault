/** A person at the wheel of the kart, for the checks: he sees late, moves his thumb only so fast and shakes a little. late = frames, shake 0…0.4.
 *  The drift is asked for as the screen does it (viewKart.js hand): the wheel held right over for a moment. */
export const person = (K) => (late, shake, plan = true) => {
  const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), q = []; let f = 0, full = 0
  return (s) => {
    const k = K.me(s), T = K.trackOf(s.track), i = s.in; if (s.count > 0) { i.hold = s.count < 0.6; return }
    const j = (k.i + Math.round((9 + k.v * 0.45) / T.step)) % T.n; let tx = T.x[j], ty = T.y[j]; if (k.cut != null) { const c = Math.min(T.cut.n - 1, k.cut + 8); tx = T.cut.x[c]; ty = T.cut.y[c] }
    const d = wrap(Math.atan2(ty - k.y, tx - k.x) - Math.atan2(k.vy + Math.sin(k.a) * 8, k.vx + Math.cos(k.a) * 8)), c = (T.c[(k.i + Math.round((k.v * (late / 60 + 0.12)) / T.step)) % T.n] * k.v * k.v) / K.HOLD; q.push(d * 1.25); const seen = q.length > late ? q.shift() : 0
    const want = Math.max(-1.25, Math.min(1.25, seen + (k.cut == null ? c * (1 - shake * 0.8) : 0) + Math.sin(s.t * 3.1) * shake)); f += Math.max(-0.12, Math.min(0.12, want - f)); i.steer = Math.max(-1, Math.min(1, f)); const a = Math.abs(i.steer)
    if (a >= 0.97) full += 1 / 60; else if (a < 0.45) full = 0; if (full > 0.17 && plan) i.drift = true; if (i.drift && (a < 0.3 || (k.drift && Math.sign(i.steer) !== k.drift))) { i.drift = false; full = 0 } i.use = !!k.item && Math.floor(s.t * 2) % 5 === 0
  }
}
