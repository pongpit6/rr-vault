/** ของที่ระลึกจากบอส (owner 22 Dec 2026): a stone statue of any map boss you have beaten stands on the town street. Looks only. */
import { MAPS, bossOf } from './farmData'
import { nmOf, NM_STARS } from './nightmare'
export const SOUV_MAX = 3
export const SOUVENIRS = MAPS.map((m) => ({ id: bossOf(m).id, map: m.id, name: `รูปปั้น${bossOf(m).name}` }))
export const souvOwned = (f, s) => (f?.bossKills?.[s.map] || 0) > 0
/** five nightmare stars on that map turn the stone to gold */
export const souvGold = (f, s) => (nmOf(f).best[s.map] || 0) >= NM_STARS
export const souvOn = (f) => (f?.souv || []).map((id) => SOUVENIRS.find((s) => s.id === id)).filter((s) => s && souvOwned(f, s)).slice(0, SOUV_MAX)
export function souvToggle(f, id) { const on = souvOn(f).map((s) => s.id), s = SOUVENIRS.find((x) => x.id === id); if (!s || !souvOwned(f, s)) return on; return on.includes(id) ? on.filter((x) => x !== id) : [...on, id].slice(-SOUV_MAX) }
