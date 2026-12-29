/**
 * A word that waits for its turn (fight on the map, 29 Dec 2026). Between the word and the turn much can happen: the
 * partner falls, a reserve steps in, the Link is spent. So a word is checked again when its turn comes, by the same
 * conditions the engine will use (engine.js morph, swap, heal), and it is dropped when the one it was meant for is gone.
 * s: the state the engine gives · o: { t: 'A' | 'T', move, … }, for a new form also price, cost and from (who it was
 * said to), for a swap who (the one called in).
 */
export const legal = (s, o) => { const u = s.x?.team[0]; return o.move === 'heal' ? s.link >= 2 : o.move === 'swap' ? s.bench[o.reserve]?.[1] > 0 && s.bench[o.reserve][0] === o.who : o.move === 'form' ? !!u && s.team[0][1] > 0 && s.team[0][0] === o.from && s.link >= o.price && !u.used && !u.ttl && u.cap + Math.max(u.cost, o.cost) <= 25 : true }
/** the one it was meant for is gone: the word is void */
export const isVoid = (s, o) => (o.move === 'form' ? s.team[0][0] !== o.from || s.team[0][1] <= 0 || !!s.x?.team[0].used : o.move === 'swap' && s.bench[o.reserve]?.[0] !== o.who)
/** can the partner pay for a move now? */
export const paysFor = (s, move, prof) => move === 'guard' || s.team[0][3] + prof[s.team[0][0]][move].energy >= 0
/**
 * What comes now. When the engine asks for the guard it has counted the foe's turn already, so the intent it shows is of
 * the turn after: the blow in the air is the one that was announced before it (last: the state before this turn).
 * It asks for real hits only, so every question can be answered.
 */
export const incoming = (last, s) => { const k = last?.x?.foes[s.actor]?.intent; return !k || k === 'broken' ? 'attack' : k }
/** what the engine is told */
export const bare = (o) => { const p = { ...o }; for (const k of ['t', 'price', 'cost', 'from', 'who']) delete p[k]; return p }
