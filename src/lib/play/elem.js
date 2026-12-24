/** the three elements of the raised monsters: each beats the next (ring.js shows them, the fight uses them) */
const BEATS = { leaf: 'water', water: 'fire', fire: 'leaf' }
export const edge = (a, b) => (BEATS[a] === b ? 1.35 : BEATS[b] === a ? 0.75 : 1)
