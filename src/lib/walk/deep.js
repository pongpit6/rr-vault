/** What the hunt by hand pays beyond its fights, each once: a track read, a quarry brought down, an old gate opened, an evening at the fire. Receipts as everywhere in the walk. Pure. */
import { settle, put, paid } from './receipts'
import { LAND_CROP } from '../land/crops'
import { win, walkOf } from './field'
import { quarryOf, trailOf } from './quarry'
import { RUINS, giftOf, PAGES } from './ruins'
import { TALK_BY_ID, freshTalk } from './fireside'
const GIFT = [{ bread: 2 }, { bandage: 1 }, { mist: 1 }, { tonic: 1 }, { antidote: 1, bread: 1 }]
const num = (v) => +v || 0
/** the next track is read. No goods: a mark of the day */
export const readTrack = (f, land, day, clue = null) => { const n = trailOf(f, land, day); return n < 3 && (clue == null || clue === n) ? put({ ...f, walk: walkOf(f) }, `walk.qr.${land}`, `${day}:${n + 1}`) : null }
/** the quarry is down: what a pack of its kind gives, seeds of the land, a thing of the field, its name in the book */
export function winQuarry(f0, land, day, mons, ctx, o = {}) {
  const q = quarryOf(land, day), id = `qr:${land}:${day}`, at = String(f0.walk?.qr?.[land] || ''), later = at.slice(0, 10) > day; if (paid(f0, id) || (!later && trailOf(f0, land, day) !== 3)) return null // a fight that ran over midnight still pays, and leaves the tracks of the new day alone
  const r = win(f0, { key: `qr:${land}`, id }, mons, ctx, o); if (!r) return null
  const kit = GIFT[Math.abs([...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) % GIFT.length], seed = LAND_CROP[land], more = { [`walk.qn.${q.id}`]: 1, ...Object.fromEntries(Object.entries(kit).map(([k, n]) => [`walk.kit.${k}`, n])), ...(seed ? { [`land.g.s:${seed}`]: 3 } : {}) }
  const g = settle(r.farm, `${id}:t`, { add: more, t: o.now || Date.now() }); return { ...r, farm: later ? g || r.farm : put(g || r.farm, `walk.qr.${land}`, `${day}:4`), far: [...r.far, ...(g && seed ? [{ seed, n: 3 }] : [])], kit: g ? kit : {}, quarry: q }
}
/** the old gate of a map opens, once a day */
export function openRuin(f, map, day, now = Date.now()) {
  const R = RUINS[map]; if (!R || String(f.walk?.ru?.[R.land] || '') >= day || paid(f, `ru:${R.land}:${day}`)) return null; const kit = giftOf(R.land, day), seed = LAND_CROP[R.land], page = Math.min(PAGES[R.land].length, num(f.walk?.rn?.[R.land])), fresh = page < PAGES[R.land].length
  const g = settle({ ...f, walk: walkOf(f) }, `ru:${R.land}:${day}`, { add: { ...Object.fromEntries(Object.entries(kit).map(([k, n]) => [`walk.kit.${k}`, n])), [`land.g.s:${seed}`]: 2, ...(fresh ? { [`walk.rn.${R.land}`]: 1 } : {}) }, t: now }); return g && { farm: put(g, `walk.ru.${R.land}`, day), kit, seed, n: 2, page: fresh ? page : null, land: R.land }
}
/** an evening at the fire: they know each other a little better, whatever he answers */
export function talked(f, id, day, now = Date.now()) {
  const T = TALK_BY_ID[id]; if (!T || freshTalk(f, T.who, day)?.id !== id) return null
  const g = settle({ ...f, walk: walkOf(f) }, `fs:${id}`, { add: { [`walk.bd.${T.who}`]: 1 }, t: now }); return g && put(g, `walk.fd.${T.who}`, day)
}
