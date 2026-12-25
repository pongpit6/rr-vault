/**
 * When a game may be interrupted by a word (owner 23 Dec 2026: "กำลังจะต้องกดพอดี แต่ศัพท์ขึ้นมา"). true = nothing has to be pressed
 * for about a second. A game that never rests is never interrupted. Pure: reads the state, changes nothing.
 */
export const CALM = {
  sky: (s) => s.wave > 0 && !s.foes.length && !s.orbs.length && !s.bul.length,
  pinball: (s) => s.balls.length === 1 && s.balls[0].lane && !(s.charge > 0),
}
/** fights that never rest: their word comes before the start instead */
export const BEFORE = ['angler']
export const calmNow = (game, s) => { try { return !s.over && !!CALM[game]?.(s) } catch { return false } }
