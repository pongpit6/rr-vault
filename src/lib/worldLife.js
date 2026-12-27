/**
 * The world map as it is today (owner 27 Dec 2026): who is where and what waits there. Reads only, pays nothing: every row is a way to a page that exists.
 * Points are in the picture of 1152 × 720 (world_map.png is 384 × 240).
 */
import { MAPS, MAP_BY_ID } from './farmData'
import { huntMaps, mapUnlocked, coreOpen } from './farm'
import { actState, isHot } from './actState'
import { ACT_INFO } from './gameMap'
import { ACT_LINE } from './gameNames'
import { liveRaid } from './raidDay'
import { unread } from './expedition'
import { expeditionReady } from './services'
import { todayBkk } from './bkkDate'

export const MW = 1152, MH = 720
const T = [320, 560], J1 = [505, 432], J2 = [655, 455], J3 = [510, 240], A = [T, [385, 520], [410, 470], [430, 445], J1], N = [...A, [500, 375], [460, 330], [495, 290], J3]
/** the painted roads from the town to every land */
export const ROADS = {
  meadow: [...A, [500, 480]], forest: [...A, J2, [735, 470]], mine: [...A, J2, [710, 420], [715, 385], [760, 350], [782, 312]], swamp: [T, [350, 590], [385, 605], [470, 570], [610, 580], [715, 570], [800, 600], [872, 606]],
  shadow: [...N, [480, 212]], snow: [...N, [640, 212], [700, 200], [725, 160], [752, 142]], desert: [...N, [640, 212], [700, 200], [725, 160], [800, 180], [830, 215], [905, 240], [985, 250]], volcano: [...N, [470, 215], [380, 212], [290, 218], [240, 246]], core: [...N, [480, 205], [520, 150], [560, 100]],
}
/** the point after a share u (0–1) of a road, and which way it goes */
export function along(road, u) { const L = road.slice(1).map((p, i) => Math.hypot(p[0] - road[i][0], p[1] - road[i][1])), all = L.reduce((a, b) => a + b, 0); let d = Math.max(0, Math.min(1, u)) * all; for (let i = 0; i < L.length; i++) { if (d <= L[i] || i === L.length - 1) { const k = L[i] ? Math.min(1, d / L[i]) : 0, p = road[i], q = road[i + 1]; return { x: p[0] + (q[0] - p[0]) * k, y: p[1] + (q[1] - p[1]) * k, dir: q[0] < p[0] ? -1 : 1 } } d -= L[i] } return { x: road[0][0], y: road[0][1], dir: 1 } }
/** the team on the road: out for three days, two days there, back again */
export function teamAt(e, now = Date.now(), days = 7) {
  if (!e) return null; const t = (now - Date.parse(`${e.from}T00:00:00+07:00`)) / 864e5 / days, u = Math.max(0, Math.min(1, t)), road = ROADS[e.map] || ROADS.meadow, back = u > 0.62, k = u < 0.4 ? u / 0.4 : back ? 1 - (u - 0.62) / 0.38 : 1, p = along(road, k); return { ...p, dir: back ? -p.dir : p.dir, k, home: u >= 1, there: k === 1 && !back, back, u }
}
/** which activity lives where on the island */
export const PLACE_ACTS = { town: ['siege', 'tourney', 'craft', 'garden'], meadow: ['fish'], forest: ['ring'], mine: ['trail'], desert: ['board'], shadow: ['boss'] }
/** everything that can be done at a place today: [{ id, e, th, tx, hot, go: { kind, … } }] */
export function rowsAt(rpg, place) {
  if (!rpg) return []; const f = rpg.farm || {}, out = [], M = MAP_BY_ID[place]
  if (place === 'town') {
    const r = liveRaid(f), e = f.expedition, n = unread(e, todayBkk()).length
    if (r) out.push({ id: 'raid', e: '⚔️', th: 'Town Raid', tx: `มอนบุกเมือง ยามล้มได้ ${r.won}/${r.mons.length}`, hot: true, go: { kind: 'raid' } })
    if (e && expeditionReady(f)) out.push({ id: 'exp', e: '🧭', th: 'Expedition', tx: 'คณะสำรวจกลับมาแล้ว', hot: true, go: { kind: 'page', tab: 'market', sub: 'npcs' } })
    else if (n) out.push({ id: 'exp', e: '📜', th: 'Expedition', tx: `จดหมายรอตอบ ${n} ฉบับ`, hot: true, go: { kind: 'page', tab: 'market', sub: 'npcs' } })
    if (rpg.collectReady) out.push({ id: 'income', e: '🧺', th: 'Town Income', tx: `รายได้เมือง ${rpg.collectDays} วันรอเก็บ`, hot: true, go: { kind: 'page', tab: 'market', sub: 'town' } })
  }
  if (M && place !== 'core' && mapUnlocked(M, { level: rpg.level, realmTier: rpg.realm?.tier }).ok) { const here = huntNow(rpg).includes(place); out.push({ id: 'hunt', e: '🏹', th: here ? 'Hunting now' : 'Hunt here', tx: here ? `ทีมล่าอยู่ที่นี่ · ล้มไปแล้ว ${(f.kills?.[place] || 0).toLocaleString()}` : `ย้ายทีมมาล่าที่นี่ · ล้มไปแล้ว ${(f.kills?.[place] || 0).toLocaleString()}`, hot: false, go: { kind: 'hunt', map: place } }) }
  for (const id of PLACE_ACTS[place] || []) { const s = actState(f, id); out.push({ id, e: ACT_INFO[id].e, th: ACT_INFO[id].th, tx: s.tx || ACT_LINE[id], hot: isHot(s), go: { kind: 'act', id } }) }
  return out
}
/** the lands the team hunts in now */
export function huntNow(rpg) {
  const f = rpg?.farm; if (!f) return []; const pick = (f.mapMode || 'pick') === 'pick'; if (f.map === 'core' && pick && coreOpen(f)) return ['core']
  const l = huntMaps(f, { level: rpg.level, realmTier: rpg.realm?.tier, power: rpg.power, fx: { ...rpg.relicFx } }).map((m) => m.id), last = (f.recent || []).at(-1)?.map; return pick || !l.includes(last) ? l.slice(0, 1) : [last]
}
/** what waits anywhere on the island today, the raid first */
export const waiting = (rpg) => (rpg ? ['town', ...MAPS.map((m) => m.id)].flatMap((p) => rowsAt(rpg, p).filter((r) => r.hot).map((r) => ({ ...r, place: p }))) : [])
