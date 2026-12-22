/**
 * Arcade kit (owner 22 Dec 2026: "อยากได้ฟีลลิ่งเหมือนเล่นเกมจริง ๆ"): every activity has a real-time game of 1–3 minutes.
 * A game is a pure module: init(seed, opt) → state, step(state, input, dt) mutates it, result(state) → { q 0..1, score,
 * lines }. No React, no canvas, no Math.random, so a bot can play thousands of rounds in a check (tests/check-arcade.mjs).
 * input: { x, y: −1..1 held direction, hold: { a… }, press: { a… } (one step only), tap: { x, y } | null (0..1 of the view),
 * drag: { x, y } | null }. A finger never reaches the rules directly: scenes.js turns gestures (touch.js) into these fields,
 * plus go (dungeon), cast (fishing), cell (garden) and auto (the hero steps in by himself). Events for sound and sparks go to s.ev and are read and cleared by the screen.
 */
export const DT = 1 / 60
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const lerp = (a, b, t) => a + (b - a) * t
export function rng(seed) {
  let h = 2166136261; const s = String(seed); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  let a = h >>> 0
  const f = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  f.int = (n) => Math.floor(f() * n); f.pick = (l) => l[Math.floor(f() * l.length)]; f.range = (x, y) => x + f() * (y - x)
  return f
}
export const NOINPUT = { x: 0, y: 0, hold: {}, press: {}, tap: null, drag: null }
export const base = (seed, dur) => ({ t: 0, dur, over: false, r: rng(seed), ev: [], score: 0, combo: 0, best: 0, boosts: 0 })
export const emit = (s, k, d = {}) => { s.ev.push({ ...d, k }) }
export function addCombo(s, n = 1) { s.combo += n; s.best = Math.max(s.best, s.combo) }
export const GRADES = [['S', 0.92], ['A', 0.78], ['B', 0.6], ['C', 0.35], ['D', 0]]
export const gradeOf = (q) => GRADES.find(([, v]) => q >= v)[0]
/** play a whole round with a bot: bot(s, skill, rnd) → input. Used by the balance checks. */
export function playBot(G, seed, opt, skill) {
  const s = G.init(seed, opt), rnd = rng(`bot:${seed}`); let n = 0
  while (!s.over && n++ < 60 * 200) { G.step(s, { ...NOINPUT, ...G.bot(s, skill, rnd) }, DT); s.ev.length = 0 }
  return { ...G.result(s), s }
}
