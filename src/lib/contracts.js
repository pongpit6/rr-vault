/**
 * สัญญากิลด์ (guild contracts, from GPT's Guild Contracts "field mode"): every week the guild offers 3 contracts,
 * each asking for kills of one monster personality (combatStats.js) anywhere. One contract at a time; an accepted one
 * never expires and can be dropped. Progress is the growth of the kill book (farm.dex + farm.glowDex) since acceptance,
 * so it needs no event log and can never be counted twice. Rewards are modest FIAT and materials, never GOLD or shards.
 */
import { ARCH, MON_ARCH } from './combatStats'
import { MAPS } from './farmData'

export const CONTRACT_SIZES = [
  { n: 15, fiat: 120, items: { mcrystal: 1 }, name: 'สัญญาเล็ก' },
  { n: 30, fiat: 250, items: { mcrystal: 2 }, name: 'สัญญากลาง' },
  { n: 60, fiat: 500, items: { mcrystal: 2, page: 1 }, name: 'สัญญาใหญ่' },
]
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return h >>> 0 }
/** monster ids of one personality in the maps given */
export const monsOfArch = (arch, maps = MAPS) => maps.flatMap((m) => m.mons).filter((x) => MON_ARCH[x.id] === arch).map((x) => x.id)
/** this week's three offers: different personalities that have at least 2 monsters in the open maps, one of each size */
export function contractOffers(week, openMaps) {
  const archs = Object.keys(ARCH).filter((a) => monsOfArch(a, openMaps).length >= 2)
  if (!archs.length) return []
  const pick = [...archs].sort((a, b) => hash(week + a) - hash(week + b)).slice(0, 3)
  return pick.map((arch, i) => ({ id: `ct_${week}_${i}`, week, arch, ...CONTRACT_SIZES[i], mons: monsOfArch(arch, openMaps) }))
}
const killsOf = (farm, ids) => ids.reduce((t, id) => t + (farm.dex?.[id] || 0) + (farm.glowDex?.[id] || 0), 0)
/** the record kept when a contract is accepted: which monsters count and the kill book at that moment */
export const acceptRecord = (offer, farm) => ({ id: offer.id, arch: offer.arch, n: offer.n, fiat: offer.fiat, items: offer.items, name: offer.name, mons: offer.mons, base: killsOf(farm, offer.mons), at: new Date().toISOString() })
export const contractProgress = (c, farm) => (c ? Math.min(c.n, Math.max(0, killsOf(farm, c.mons) - c.base)) : 0)
