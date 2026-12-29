/**
 * Where he stands when the game is opened again (29 Dec 2026). Levers, mirrors, doors and the time are never saved: after a
 * reload they are as at first. So a place behind a shut door, in a wall of this time, on a belt or cut off from every way
 * out is no place to begin; then it is the first way in of the same map that is. Pure.
 */
import { MAPS, build, walkable, exitSpot, shutGates, findPath } from './maps.js'
import { doorGates } from './light.js'
import { isFast, firm } from './works.js'
import { explore, zones, hasMachines } from './zones.js'
import { leversTurn, mirrorsTurn, canFlip } from './world.js'

/** the time a map shows first: the village begins in the present, the coast keeps its tide */
export const firstEra = (map, w) => (MAPS[map].twin ? 1 : w.tide)
export function canStart(g, p) {
  const M = MAPS[p.m], era = firstEra(p.m, g.w), m = build(p.m, era), gates = shutGates(p.m, g.w)
  if (!walkable(m, p.x, p.y, [...gates, ...(M.doors ? doorGates(m, {}) : [])]) || (m.belts && isFast(m, p.x, p.y)) || ((m.hammers || m.trunks) && !firm(m, p.x, p.y))) return false
  if (m.rails && !m.exits.some((e) => findPath(m, [p.x, p.y], exitSpot(m, e), gates, 9000))) return false // a clearing that only the hand car reaches
  if (!hasMachines(p.m)) return true
  const outs = m.exits.map((e) => exitSpot(m, e)), can = { turn: M.mirrors ? mirrorsTurn(g) : leversTurn(g), flip: canFlip(g) }
  return !!explore(p.m, { era, from: [p.x, p.y], gates, can, stop: (n) => { const Z = zones(p.m, n.era, n.st, gates); return outs.some((o) => Z.of(...o) === n.zone) } }).hit
}
/** the newest of the places kept that he can begin at, or a way into that map, or null */
export function startAt(g, kept) {
  const p = kept.filter((q) => q && MAPS[q.m]).sort((a, b) => (b.t || 0) - (a.t || 0))[0]; if (!p) return null
  if (canStart(g, p)) return p
  const m = build(p.m, firstEra(p.m, g.w)), off = { W: [40, 0], E: [-40, 0], N: [0, 50], S: [0, -50] }
  return m.exits.map((e) => { const [x, y] = exitSpot(m, e), [i, j] = off[e.side]; return { m: p.m, x: x + i, y: y + j } }).find((q) => canStart(g, q)) || null
}
