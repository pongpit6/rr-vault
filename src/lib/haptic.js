/** A short buzz with the sounds that have weight (Android only; iPhone browsers have no such command). Own switch in Settings, on by default inside games. */
const MS = { hook: 18, snap: 45, strain: 10, chop: 14, catch: [20, 30, 40], hit_good: 20, hit_perfect: [30, 30, 45], parry: [25, 25, 40], growl_big: 30, fanfare: [20, 40, 20, 40, 60], fanfare_big: [30, 50, 30, 50, 80], flare: 24, hit: 12, slash: 12, clash: 18, crit: 28, boom: 34, hurt: 40, kill: 18, block: 16, perfect: 16, rumble: 30, levelup: [18, 40, 26], win: [20, 50, 20, 50, 40], fail: [50, 60, 50], error: [20, 40, 20], drop: 14, bite: [30, 40, 30] }
let at = 0
export function buzz(name, on) {
  const p = MS[name]; if (!p || !on) return
  try { const t = performance.now(); if (t - at < 90 || !navigator.vibrate || !matchMedia('(pointer: coarse)').matches) return; at = t; navigator.vibrate(p) } catch { /* no haptics */ }
}
export const BUZZ = MS
