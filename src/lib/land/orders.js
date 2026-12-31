/**
 * Orders of the neighbours (owner 31 Dec 2026): each asks for something the land can give by now. Handing in brings materials, seeds, compost and, every third time, a heart (lib/hearts.js).
 * No FIAT. The next wish of the same neighbour comes a quarter of an hour later; an order he does not like may be sent back once a quarter of an hour.
 */
import { VEG, VEG_BY_ID, cropOf } from './crops'
import { DISHES, DISH } from './kitchen'
import { grace, lvOf, picked, roll } from './land'
export const ASKERS = ['npc_farmer', 'npc_alchemist', 'npc_shopgirl', 'npc_teacher'], REST = 15 * 6e4
export const activeOf = (L) => ASKERS.slice(0, lvOf(L) + 1)
const LIKES = { npc_farmer: ['cabbage', 'corn', 'pumpkin', 'carrot', 'radish'], npc_alchemist: ['chili', 'eggplant', 'kangkong', 'fish'], npc_shopgirl: ['strawberry', 'tomato', 'cucumber', 'lettuce'], npc_teacher: ['carrot', 'corn', 'lettuce', 'fish', 'tomato'] }
const PAYS = { npc_farmer: ['fiber', 'fruit', 'wood'], npc_alchemist: ['herb', 'ink', 'crystal'], npc_shopgirl: ['cloth', 'dye', 'hide'], npc_teacher: ['ink', 'feather', 'iron'] }
/** worth of one piece, to weigh wish against thanks: about how long it takes to grow */
const worth = (k) => (k === 'fish' ? 2.2 : DISH[k] ? 1 + Object.entries(DISH[k].need).reduce((a, [q, n]) => a + n * (q === 'herb' ? 3 : worth(q)), 0) : 1 + Math.sqrt(cropOf(k).min) / 5)
/** the n-th wish of a neighbour: { need: { carrot: 4 }, dish, give: { cloth: 2 }, seeds: [kind, n], compost, heart } */
export function orderOf(L, npc, fished = true) {
  const n = L.o[npc]?.n || 0, s = `ord:${npc}:${n}:${L.o[npc]?.k || 0}`, open = VEG.filter((v) => picked(L) >= v.at).map((v) => v.id), dish = n % 4 === 3 && L.b.kitchen ? DISHES.filter((d) => d.heal && Object.keys(d.need).every((k) => open.includes(k) || (k === 'fish' && fished))) : []
  const need = {}; if (dish.length) need[dish[Math.floor(roll(`${s}:d`) * dish.length)].id] = 1 + Math.floor(roll(`${s}:dn`) * 2)
  else { const like = LIKES[npc].filter((k) => open.includes(k) || (k === 'fish' && fished)), pool = [...like, ...like, ...open.slice(-4)], kinds = 1 + (roll(`${s}:c`) < 0.45 ? 1 : 0); for (let i = 0; i < 6 && Object.keys(need).length < kinds; i++) { const k = pool[Math.floor(roll(`${s}:k${i}`) * pool.length)]; if (!need[k]) need[k] = Math.max(2, Math.round((3 + roll(`${s}:n${i}`) * 5) / (kinds * (k === 'fish' ? 1.6 : Math.sqrt(worth(k)))))) } }
  const v = Object.entries(need).reduce((a, [k, q]) => a + worth(k) * q, 0), P = PAYS[npc], a = P[Math.floor(roll(`${s}:p`) * P.length)], rare = ['crystal', 'dye', 'ink', 'iron'].includes(a), bonus = 1 + 0.04 * grace(L)
  const top = open.slice(-5), sd = top[Math.floor(roll(`${s}:s`) * top.length)]
  return { npc, n, need, dish: !!dish.length, give: { [a]: Math.max(1, Math.round((v * (rare ? 0.22 : 0.38)) * bonus)), ...(roll(`${s}:w`) < 0.5 ? { [roll(`${s}:w2`) < 0.5 ? 'wood' : 'stone']: Math.max(1, Math.round(v * 0.25 * bonus)) } : {}) }, seeds: [sd, 2 + Math.floor(roll(`${s}:sn`) * 3)], compost: 1 + Math.floor(v / 9), heart: n % 3 === 2 }
}
export const waitOf = (L, npc, now) => Math.max(0, (L.o[npc]?.at || 0) - now)
export const needHave = (f, L, k) => (DISH[k] ? f.walk?.kit?.[k] || 0 : L.g[k] || 0)
export const canHand = (f, L, o) => Object.entries(o.need).every(([k, v]) => needHave(f, L, k) >= v)
export const goodTh = (k) => DISH[k]?.th || VEG_BY_ID[k]?.th || (k === 'fish' ? 'ปลาสด' : k)
