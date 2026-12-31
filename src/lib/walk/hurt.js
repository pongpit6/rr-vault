/**
 * HP between the fights (owner 31 Dec 2026: "ตอนสู้เสร็จ เหมือน HP มันกลับมาเต็ม … อาจจะทำให้พวกยาไม่มีประโยชน์", "กองไฟ … อยู่แค่ 3 นาทีพอ และหายไป ทำให้ต้องหาของมาจุดใหม่").
 * A win gives nothing back. A part of the blows taken stays as a wound: a dark piece of the bar that no skill can fill, only food, medicine and a fire that burns.
 * hp and wd are shares of the whole bar for each member; hp never stands above 1 - wd.
 */
import { MAPS } from './lands'
import { canGive, takeOf } from './need'
import { settle } from './receipts'
import { DISHES } from '../land/kitchen'
/** how much of the blows stays, land by land: for who heals and guards a rest is due after seven or eight packs in the first three lands, after four or five in the later ones (tests/check-hurt.mjs) */
export const WOUND = { meadow: 0.28, forest: 0.24, mine: 0.2, swamp: 0.12, desert: 0.14, snow: 0.07, volcano: 0.05, shadow: 0.05 }, WD_MAX = 0.6
const r3 = (v) => Math.round(v * 1e3) / 1e3, cl = (a, b, x) => Math.max(a, Math.min(b, x))
/** after a fight. now = { id: [share of HP left, wound he carries, blows taken in this fight as a share] } */
export function after(now, land) {
  const hp = {}, wd = {}; for (const [id, [h, w, took]] of Object.entries(now)) { wd[id] = r3(cl(0, Math.max(WD_MAX, w), w + took * (WOUND[land] || 0.2))); hp[id] = r3(Math.min(1 - wd[id], h)) } return { hp, wd }
}
/** food, medicine: the wound closes by as much as the HP come back */
export const heal = (hp, wd, id, v) => { const w = r3(Math.max(0, (wd[id] || 0) - v)); return { hp: r3(Math.min(1 - w, (hp[id] ?? 1) + v)), wd: w } }
export const whole = (hp, wd, ids) => ids.every((m) => (hp?.[m] ?? 1) > 0.995 && !((wd?.[m] || 0) > 0.004))
export const full = (ids) => ({ hp: Object.fromEntries(ids.map((m) => [m, 1])), wd: Object.fromEntries(ids.map((m) => [m, 0])) })
/** they fell: everybody stands again with half of it, so falling is no way to get well */
export const risen = (ids, wd = {}) => ({ hp: Object.fromEntries(ids.map((m) => [m, 0.5])), wd: Object.fromEntries(ids.map((m) => [m, Math.min(0.5, wd[m] || 0)])) })
/** put away for an hour or longer: slept well */
export const SLEPT = 36e5
/** what things of the bag give out here: [share, for one or for all] */
export const HEALS = { bread: [0.12, 'all'], mist: [0.2, 'all'], frame: [0.35, 'all'], bandage: [0.35, 'one'], soup: [0.2, 'all'], potion: [0.6, 'one'], ...Object.fromEntries(DISHES.filter((d) => d.heal).map((d) => [d.id, d.heal])) }

/** two devices walked apart: where he stands, his HP and wounds are of the one that walked last, never mixed. Of two fires at one camp the paid one that burns longer.
 * Fuel that both devices spent: the unpaid fire goes out, but health once given is not taken back (it is worth two pieces of wood, and taking back could eat a medicine he used since) */
export function meet(f, l, r) {
  const w = f?.walk; if (!w) return f; const L = l?.walk || {}, R = r?.walk || {}, void0 = (id) => id && w.rc?.[id]?.no ; const at = L.at && R.at ? ((R.at.t || 0) > (L.at.t || 0) ? R.at : L.at) : w.at; let lit = w.lit
  if (L.lit || R.lit) { lit = {}; for (const c of new Set([...Object.keys(L.lit || {}), ...Object.keys(R.lit || {})])) { const q = [L.lit?.[c], R.lit?.[c]].filter((x) => x && !void0(x[1])).sort((a, b) => b[0] - a[0])[0]; if (q) lit[c] = q } }
  const o = { ...w, ...(at ? { at } : {}), ...(lit ? { lit } : {}) }; return JSON.stringify(o) === JSON.stringify(w) ? f : { ...f, walk: o }
}

/* ---------- camp fires ---------- */
export const BURNS = 3 * 60e3
const landOf = (camp) => Object.values(MAPS).find((m) => (m.camps || []).some((c) => c[0] === camp))?.land
/** what lights it again: wood, or everyday remains of the land */
export const fuel = (camp) => { const l = landOf(camp); return l ? [{ wood: 2 }, { [`${l}:N`]: 3 }] : [] }
export const known = (w, camp) => camp === 'town' || !!w?.camps?.[camp]
/** milliseconds it still burns (the fire of the town always does). walk.lit = { camp: [until, receipt of the fuel] }: a fire whose fuel two devices could not both pay is out. A clock that was set back makes no longer fire */
export const burns = (w, camp, now = Date.now()) => { if (camp === 'town') return Infinity; const q = w?.lit?.[camp], [to, id] = Array.isArray(q) ? q : [0]; return id && w.rc?.[id]?.no ? 0 : cl(0, BURNS, to - now) }
/** light it: the first time on a map is free. → farm, or null when there is nothing to burn or it burns already */
export function light(f, camp, need, uid, now = Date.now()) {
  const w = f.walk || {}; if (!landOf(camp) || burns(w, camp, now) > 0) return null; let out = f
  if (known(w, camp)) { if (!need || !fuel(camp).some((q) => JSON.stringify(q) === JSON.stringify(need)) || !canGive(need, f.bag || {})) return null; const add = takeOf(need, f.bag || {}); out = add && settle(f, uid, { add, t: now }); if (!out) return null }
  const lit = Object.fromEntries(Object.entries(out.walk?.lit || {}).filter(([, t]) => t[0] > now)); return { ...out, walk: { ...out.walk, camps: { ...out.walk?.camps, [camp]: 1 }, lit: { ...lit, [camp]: [now + BURNS, known(w, camp) ? uid : null] } } }
}
