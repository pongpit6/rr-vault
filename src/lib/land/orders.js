/**
 * Orders of the neighbours (owner 31 Dec 2026): each asks for something the land can give by now: vegetables, herbs, fish, eggs, dishes. Handing in brings materials, seeds, compost and, every third time, a heart (lib/hearts.js).
 * No FIAT. The next wish of the same neighbour comes a quarter of an hour later; an order he does not like may be sent back once a quarter of an hour.
 */
import { CROPS, VEG_BY_ID, cropOf } from './crops'
import { HERB } from '../herbFish'
import { BEASTS, GOODS } from './herd'
import { DISHES, DISH } from './kitchen'
import { RECIPES } from './works'
import { grace, lvOf, picked, roll } from './land'
export const ASKERS = ['npc_farmer', 'npc_alchemist', 'npc_shopgirl', 'npc_teacher'], REST = 15 * 6e4
/** the town grows, more people hear of his land: the smith from Land 3 on, the guild from Land 5 */
export const MORE = [['npc_smith', 3], ['npc_guild', 5]]
export const activeOf = (L, town = 1) => [...ASKERS.slice(0, lvOf(L) + 1), ...MORE.filter(([, l]) => town >= l).map(([k]) => k)]
const LIKES = { npc_farmer: ['cabbage', 'corn', 'pumpkin', 'carrot', 'radish'], npc_alchemist: ['chili', 'eggplant', 'kangkong', 'fish'], npc_shopgirl: ['strawberry', 'tomato', 'cucumber', 'lettuce'], npc_teacher: ['carrot', 'corn', 'lettuce', 'fish', 'tomato'], npc_smith: ['corn', 'pumpkin', 'chili', 'carrot'], npc_guild: ['pumpkin', 'corn', 'strawberry', 'fish'] }
const PAYS = { npc_farmer: ['fiber', 'fruit', 'wood'], npc_alchemist: ['herb', 'ink', 'crystal'], npc_shopgirl: ['cloth', 'dye', 'hide'], npc_teacher: ['ink', 'feather', 'iron'], npc_smith: ['iron', 'stone', 'hide'], npc_guild: ['hide', 'feather', 'crystal'] }
/** worth of one piece, to weigh wish against thanks: about how long it takes to grow */
const worth = (k) => (k === 'fish' ? 2.2 : GOODS[k] ? 2.6 : DISH[k] ? 1 + Object.entries(DISH[k].need).reduce((a, [q, n]) => a + n * (q === 'herb' ? 2 : worth(q)), 0) : 1 + Math.sqrt(cropOf(k).min) / 5)
/** what the next wish may ask for: fixed when the last one ends, so a wish never changes under his hands. fi = he has caught fish */
export const knows = (f, L) => ({ pk: picked(L), own: [...new Set([...BEASTS.filter((b) => L.n[`a:${b.id}`] > 0).map((b) => b.good), ...RECIPES.filter((r) => L.n[`w:${r.id}`] > 0).map((r) => r.out)])], ...(Object.keys(f.pond?.dex || {}).length ? { fi: 1 } : {}) })
/** the n-th wish of a neighbour: { need: { carrot: 4 }, dish, give: { cloth: 2 }, seeds: [kind, n], compost, heart } */
export function orderOf(L, npc) {
  const z = L.o[npc] || {}, n = z.n || 0, s = `ord:${npc}:${n}:${z.k || 0}`, fished = !!z.fi, crops = CROPS.filter((v) => (z.pk || 0) >= v.at), open = crops.filter((v) => !v.herb).map((v) => v.id), herbs = crops.filter((v) => v.herb).map((v) => v.id), own = z.own || [], dish = n % 4 === 3 && L.b.kitchen ? DISHES.filter((d) => d.heal && Object.keys(d.need).every((k) => open.includes(k) || herbs.includes(k) || own.includes(k) || k === 'herb' || (k === 'fish' && fished))) : []
  const need = {}; if (dish.length) need[dish[Math.floor(roll(`${s}:d`) * dish.length)].id] = 1 + Math.floor(roll(`${s}:dn`) * 2)
  else { const like = LIKES[npc].filter((k) => open.includes(k) || (k === 'fish' && fished)), pool = [...like, ...like, ...open.slice(-4), ...herbs.slice(-6), ...(npc === 'npc_alchemist' || npc === 'npc_teacher' ? herbs.slice(-10) : []), ...own, ...own], kinds = 1 + (roll(`${s}:c`) < 0.45 ? 1 : 0); for (let i = 0; i < 6 && Object.keys(need).length < kinds; i++) { const k = pool[Math.floor(roll(`${s}:k${i}`) * pool.length)]; if (!need[k]) need[k] = Math.max(2, Math.round((3 + roll(`${s}:n${i}`) * 5) / (kinds * (k === 'fish' ? 1.6 : Math.sqrt(worth(k)))))) } }
  const v = Object.entries(need).reduce((a, [k, q]) => a + worth(k) * q, 0), P = PAYS[npc], a = P[Math.floor(roll(`${s}:p`) * P.length)], rare = ['crystal', 'dye', 'ink', 'iron'].includes(a), bonus = 1 + 0.04 * grace(L)
  const top = crops.slice(-6).map((v) => v.id), sd = top[Math.floor(roll(`${s}:s`) * top.length)]
  return { npc, n, need, dish: !!dish.length, give: { [a]: Math.max(1, Math.round((v * (rare ? 0.22 : 0.38)) * bonus)), ...(roll(`${s}:w`) < 0.5 ? { [roll(`${s}:w2`) < 0.5 ? 'wood' : 'stone']: Math.max(1, Math.round(v * 0.25 * bonus)) } : {}) }, seeds: [sd, 2 + Math.floor(roll(`${s}:sn`) * 3)], compost: 1 + Math.floor(v / 9), heart: n % 3 === 2 }
}
export const waitOf = (L, npc, now) => Math.max(0, (L.o[npc]?.at || 0) - now)
export const needHave = (f, L, k) => (DISH[k] ? f.walk?.kit?.[k] || 0 : HERB[k] ? f.herb?.inv?.[k] || 0 : L.g[k] || 0)
export const canHand = (f, L, o) => Object.entries(o.need).every(([k, v]) => needHave(f, L, k) >= v)
export const goodTh = (k) => DISH[k]?.th || VEG_BY_ID[k]?.th || GOODS[k]?.th || (k === 'fish' ? 'ปลาสด' : k)
