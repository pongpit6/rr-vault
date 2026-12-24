/**
 * The new kind of game (owner 24 Dec 2026: the short tests "do not feel like games"). No clock that ends a run, a choice in
 * every run, "again" at one tap. Rules are plain modules without React, canvas or Math.random: state is data only, so a bot
 * can copy it and look ahead (tests/check-play.mjs). Events for sound and sparks go to s.ev; the screen reads and clears them.
 */
export const DT = 1 / 60
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export function seedOf(v) { let h = 2166136261; const s = String(v); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
/** the next random number of a run, kept in the state itself */
export function rnd(s) { s.rs = (s.rs + 0x6d2b79f5) >>> 0; let t = s.rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
export const between = (s, a, b) => a + rnd(s) * (b - a)
export const int = (s, n) => Math.floor(rnd(s) * n)
export const pick = (s, l) => l[int(s, l.length)]
export const emit = (s, k, d = {}) => { s.ev.push({ ...d, k }) }
export const copy = (s) => JSON.parse(JSON.stringify({ ...s, ev: [] }))
/** three different gifts, none that is already full */
export function offer(s, all, n = 3) { const l = Object.keys(all).filter((k) => (s.boons[k] || 0) < (all[k].max || 99) && (!all[k].from || s.level() >= all[k].from)), o = []; while (o.length < n && l.length) o.push(l.splice(int(s, l.length), 1)[0]); return o }
