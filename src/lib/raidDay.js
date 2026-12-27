/**
 * The raids of today and his own hand in them (owner 27 Dec 2026). The guards still fight every raid by themselves (farm.defendRaid, drops unchanged);
 * going in himself is a game on top: a win may drop equipment shards like every other game (DECISION_LOG #105) and is marked on the raid.
 */
import { MAP_BY_ID } from './farmData'
import { bkNow } from './bkkDate'
import { frontLine } from './drill'
import { SHADOW_BY_ID } from './farm'
import { kitOf, shardsOf, giveAll } from './bench'

const isToday = (at, now) => bkNow(at).toDateString() === bkNow(now).toDateString()
export const raidsToday = (f, now = Date.now()) => (f?.raids || []).filter((r) => r.mons?.length && isToday(r.at, now)).sort((a, b) => (a.at < b.at ? 1 : -1))
/** the raid that waits for him: the newest of today he has not driven off himself */
export const liveRaid = (f, now = Date.now()) => raidsToday(f, now).find((r) => !r.hand) || null
/** the houses that stand in the field: the tower first, then the highest, one of a kind */
export function housesOf(plots) { const best = {}; for (const p of plots || []) if (p?.type && (best[p.type] || 0) < (p.lv || 1)) best[p.type] = p.lv || 1; return Object.entries(best).map(([type, lv]) => ({ type, lv })).sort((a, b) => (b.type === 'tower') - (a.type === 'tower') || b.lv - a.lv).slice(0, 4) }
/** what a defence is made of: the raid (or a drill in the land given), his town, who stands with him */
export function raidOpt(f, town, raid, map) {
  const land = raid?.map || map || 'meadow', tier = MAP_BY_ID[land]?.tier || 1, size = raid?.mons.length || 3, k = kitOf(f, 'raid')
  const posts = [...frontLine(f).map((id) => ({ id, k: 'shadow', th: SHADOW_BY_ID[id]?.name })), ...((town?.npcs || []).includes?.('guard') ? [{ id: 'guard', k: 'guard' }] : [])]
  return { waves: size >= 4 ? 4 : 3, hard: Math.round((Math.max(0, tier - 1) / 7 + (size - 3) * 0.07 + 0.1) * 100) / 100, blds: housesOf(town?.plots), tower: (town?.plots || []).find((p) => p?.type === 'tower')?.lv || 0, posts, kit: k }
}
/** the end of a defence → { f, shards, total }; id = the raid it was for, null = a drill */
export function raidDone(f, { id = null, map, won, grade }, rnd = Math.random) {
  const shards = shardsOf({ won, grade, stage: true, map }, rnd); let out = shards ? giveAll(f, { shards }) : f
  if (id && won) out = { ...out, raids: (out.raids || []).map((r) => (r.id === id ? { ...r, hand: grade } : r)) }
  return { f: out, shards, total: out.eq?.shards || 0 }
}
