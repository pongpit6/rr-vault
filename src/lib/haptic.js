/** A short buzz with the sounds that have weight (Android only; iPhone browsers have no such command). Own switch in Settings, on by default inside games. */
const MS = { hit: 12, slash: 12, clash: 18, crit: 28, boom: 34, hurt: 40, kill: 18, block: 16, perfect: 16, rumble: 30, levelup: [18, 40, 26], win: [20, 50, 20, 50, 40], fail: [50, 60, 50], error: [20, 40, 20], drop: 14, bite: [30, 40, 30] }
let at = 0
export function buzz(name, on) {
  const p = MS[name]; if (!p || !on) return
  try { const t = performance.now(); if (t - at < 90 || !navigator.vibrate || !matchMedia('(pointer: coarse)').matches) return; at = t; navigator.vibrate(p) } catch { /* no haptics */ }
}
export const BUZZ = MS
