/**
 * Colour comes back to a land (owner 27 Dec 2026, round four): a new land looks pale; every win brings some of it back, the first fall of its
 * boss the rest, and from then on flowers for every boss. Read from the wins that are counted anyway; it changes nothing and is kept nowhere.
 */
import { BOSS_AFTER } from './farmData'

const COLOURS = { meadow: ['red', 'yellow', 'pink', 'white'], forest: ['purple', 'blue', 'white'], mine: ['blue', 'purple'], swamp: ['pink', 'purple', 'yellow'], desert: ['orange', 'red', 'yellow'], snow: ['white', 'blue'], volcano: ['red', 'orange'], shadow: ['purple', 'white', 'pink'], core: ['blue', 'rainbow'] }
export const BLOOMS = 18, FULL = 10
/** p = colour 0…1 · n = how many flowers stand · pct = both together, in hundred parts */
export function lifeOf(f, id) {
  const boss = f?.bossKills?.[id] || 0, win = f?.kills?.[id] || 0, p = Math.min(1, (Math.min(1, win / BOSS_AFTER) * 0.7) + (boss ? 0.3 : 0)), b = Math.min(1, boss / FULL)
  return { p, n: Math.round(p * 4 + b * (BLOOMS - 4)), pct: Math.floor((p * 0.6 + b * 0.4) * 100 + 1e-9) }
}
export const livesOf = (f, ids) => Object.fromEntries(ids.map((i) => [i, lifeOf(f, i)]))
/** where flower i of a land stands (0…1 across, 0…1 of the strip of ground) and which one it is; always the same */
export function flowerOf(id, i) { const h = (k) => { const v = Math.sin((i + 1) * 91.7 + k * 47.3 + id.length * 13.1 + id.charCodeAt(0)) * 43758.5453; return v - Math.floor(v) }, c = COLOURS[id] || COLOURS.meadow; return { x: ((i * 0.618 + h(1) * 0.05) % 1) * 0.96 + 0.02, y: h(2), s: `flower_${c[i % c.length]}_${['single', 'star', 'double'][Math.floor(h(3) * 3)]}`, z: 0.8 + h(4) * 0.45 } }
