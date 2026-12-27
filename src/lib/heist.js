/**
 * Moonlight Heist and what it gives (owner 27 Dec 2026). The rules are in play/sneak.js. A win may drop equipment shards by the rule of every game
 * (DECISION_LOG #105, no daily limit), and the first chest brought back each day warms the heart of the villager it belongs to. No FIAT, no GOLD.
 */
import { shardsOf, giveAll, LANDS } from './bench'
import { GIVER_BY_MAP } from './npcQuest'
import { warm } from './hearts'
import { tally } from './feast'

const RANK = { S: 5, A: 4, B: 3, C: 2, D: 1 }
export const heistOf = (f) => ({ best: {}, won: 0, day: null, ...(f?.heist || {}) })
export const ownerOf = (map) => GIVER_BY_MAP[map] || 'npc_farmer'
/** is there still a heart to earn today */
export const heartOpen = (f, day) => heistOf(f).day !== day
export const nextDen = (f, open) => { const b = heistOf(f).best, l = LANDS.filter((m) => open.includes(m)); return l.find((m) => !b[m]) || l.at(-1) || 'meadow' }
/** the end of a run → { f, shards, total, heart } (heart = the villager whose heart it warmed, or null) */
export function heistDone(f, { map, won, grade }, day, rnd = Math.random) {
  const h = heistOf(f), shards = shardsOf({ won, grade, stage: true, map }, rnd), heart = won && h.day !== day ? ownerOf(map) : null; let out = tally(shards ? giveAll(f, { shards }) : f, 'games', day)
  if (won) out = { ...out, heist: { ...h, won: h.won + 1, day, best: { ...h.best, [map]: (RANK[grade] || 0) > (RANK[h.best[map]] || 0) ? grade : h.best[map] || grade } } }; if (heart) out = warm(out, heart)
  return { f: out, shards, total: out.eq?.shards || 0, heart }
}
