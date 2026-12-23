/**
 * When a game may be interrupted by a word (owner 23 Dec 2026: "กำลังจะต้องกดพอดี แต่ศัพท์ขึ้นมา"). true = nothing has to be pressed
 * for about a second. A game that never rests is never interrupted. Pure: reads the state, changes nothing.
 */
export const CALM = {
  siege: (s) => !s.foes.some((f) => f.hp > 0 && f.x < 78) && !(s.plan[0] && s.plan[0].at - s.t < 0.8),
  boss: (s) => !s.act && s.wait > 0.75 && !s.bolts.length && !s.waves.length && !s.zones.length,
  dungeon: (s) => !s.ghosts.some((g) => Math.hypot(g.x - s.x, g.y - s.y) < 4.5) && !s.spikes.some((p) => Math.hypot(p.x - s.x, p.y - s.y) < 1.4),
  forge: (s) => { const n = s.notes.find((x) => !x.g); return !n || n.t - s.t > 0.95 },
  garden: (s) => s.cells.every((c) => !c.k || c.life - c.t > 3),
  caravan: (s) => { const t = s.things.find((x) => !x.done && x.k !== 'loot' && x.z > s.z); return s.y === 0 && (!t || t.z - s.z > 25) },
  shop: (s) => !s.deal && s.seats.every((c) => !c || c.life - c.t > 3),
  sky: (s) => s.wave > 0 && !s.foes.length && !s.orbs.length && !s.bul.length,
  pinball: (s) => s.balls.length === 1 && s.balls[0].lane && !(s.charge > 0),
}
/** fights that never rest: their word comes before the start instead */
export const BEFORE = ['duel', 'angler', 'ring']
export const calmNow = (game, s) => { try { return !s.over && !!CALM[game]?.(s) } catch { return false } }
