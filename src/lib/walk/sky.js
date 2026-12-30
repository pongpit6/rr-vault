/**
 * The hour and the weather of the walked maps (owner 30 Dec 2026: "ทุก ๆ ฉาก … แต่ละช่วงเวลาในแต่ละแมพ … มันดูไร้ชีวิต เพราะไม่มีบรรยากาศใด ๆ").
 * Same clock as the rest of the app (lib/timeOfDay.js, Bangkok); one hour flows into the next over 20 minutes. Weather comes from the clock too: the same for every device, nothing saved.
 * Looks only: no rule of the hunt reads this file. How it is drawn: components/walk/life.js.
 */
import { todOf } from '../timeOfDay'
/** mul = the colour laid over the picture, warm = light added, dark = how deep the night, sun = strength and slant of the rays, lamp = how much windows and lamps shine, glint = light on the water */
export const HOURS = {
  morning: { mul: [255, 241, 222], warm: [255, 206, 130, 0.07], dark: 0, sun: 0.15, slant: 0.42, mist: 1, cloud: 0.35, lamp: 0.25, glint: [255, 246, 214] },
  day: { mul: [255, 255, 255], warm: [255, 250, 220, 0], dark: 0, sun: 0.05, slant: 0.18, mist: 0, cloud: 1, lamp: 0, glint: [255, 255, 255] },
  evening: { mul: [255, 205, 168], warm: [255, 120, 40, 0.09], dark: 0.06, sun: 0.15, slant: -0.55, mist: 0.15, cloud: 0.5, lamp: 0.8, glint: [255, 212, 140] },
  night: { mul: [172, 190, 245], warm: [120, 150, 255, 0.015], dark: 0.36, sun: 0.035, slant: -0.25, mist: 0.35, cloud: 0.4, lamp: 1, glint: [196, 216, 255] },
}
const mix = (a, b, u) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * u) : a + (b - a) * u)
/** the light of this minute. at: a date, or the name of an hour (tests, pictures) */
export function skyAt(at = new Date()) {
  const t = typeof at === 'string' ? { id: at, next: at, blend: 0 } : todOf(at), A = HOURS[t.id], B = HOURS[t.next] || A, u = t.blend, out = { id: u > 0.5 ? t.next : t.id }
  for (const k of Object.keys(A)) out[k] = mix(A[k], B[k], u); return out
}
/** chance of rain in one stretch of 24 minutes; the other lands have weather that is always there */
export const RAIN = { town: 0.16, meadow: 0.16, forest: 0.28, swamp: 0.34 }, SPELL = 24 * 60e3
const hash = (n) => { let x = (n ^ 0x9e3779b9) >>> 0; x = Math.imul(x ^ (x >>> 15), 0x85ebca6b) >>> 0; x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296 }
const KEY = { town: 1, meadow: 2, forest: 3, swamp: 4 }
/** 0 (dry) to 1: how hard it rains over a land now; comes and goes over 40 seconds, and stops well before the stretch is over */
export function rainAt(land, now = Date.now()) {
  const k = land || 'town', p = RAIN[k]; if (!p) return 0; const n = Math.floor(now / SPELL), r = hash(n * 16 + KEY[k]); if (r >= p) return 0
  const s = (now % SPELL) / 1000, len = 420 + hash(n * 16 + KEY[k] + 8) * 600, from = 60; return s < from || s > from + len ? 0 : Math.min(1, (s - from) / 40, (from + len - s) / 40) * (0.6 + 0.4 * hash(n + 77))
}
/** more snow at times */
export const snowAt = (now = Date.now()) => { const n = Math.floor(now / SPELL); return 0.55 + 0.45 * hash(n * 16 + 5) }
