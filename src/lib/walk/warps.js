/**
 * The warp stones (owner 31 Dec 2026: "แท่นวาร์ปไว้แต่ละแมพ … แค่สำรวจครั้งแรกก็ถือว่าเป็นการเปิดใช้แล้ว"): one on every map near the way in. Setting foot on a map wakes its stone for good;
 * from any stone he may go to every other that is awake, free of charge. The level a land asks for still counts. Pure. farm.walk.wp = { map: 1 }
 */
import { CHAIN, MAPS, WARP } from './lands'
/** has he ever been there: his stone is written down, or an older save shows a camp fire, a beaten pack, a chest or something picked there */
export const been = (f, id) => {
  const w = f?.walk || {}; if (id === 'town') return true; if (id === 'home') return !!f?.land?.t; if (w.wp?.[id] || w.at?.map === id) return true; const m = MAPS[id]
  return (m.camps || []).some((c) => w.camps?.[c[0]]) || [w.sp, w.gt].some((o) => Object.keys(o || {}).some((k) => k.startsWith(`${id}:`))) || ['chests', 'seeds', 'sights'].some((k) => (m[k] || []).some((c) => w.open?.[c[0]]))
}
/** where he steps out, in squares */
export const stepOut = (id) => ({ x: WARP[id][0], y: WARP[id][1] + 0.85 })
/** every place with a stone; open(land) = { ok, why } */
export const places = (f, open) => CHAIN.map((id) => { const land = MAPS[id].land, u = land ? open(land) : { ok: true }; return { id, land, th: MAPS[id].th, en: MAPS[id].en, been: been(f, id), ok: u.ok && been(f, id), why: u.ok ? null : u.why } })
export const awake = (f) => CHAIN.filter((id) => been(f, id)).length
