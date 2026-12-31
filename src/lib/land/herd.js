/**
 * Who lives on his land besides him (owner 31 Dec 2026): hens, ducks, sheep and cows in their houses, fish in the garden pond, tame monsters of the arena in the den, and what his pet digs up.
 * One round: fed → works → the thing is ready → collected → hungry again. Nobody falls ill, nobody dies; forgotten means only that nothing comes. Pure.
 * L.a = { id: { k: kind, b: affection, f: fed at (0 = hungry), p: stroked at, t } } · L.w = { f, t } the pond · L.d = { monster: { on, t } }
 */
import { MON_BY_ID } from '../farmData'
const H = 36e5, FAR = 1e9 // FAR: it is met out in its land (walk), not opened by picking
const A = (id, th, home, fiat, h, good, at, o) => ({ id, th, home, fiat, ms: h * H, good, at, ...o })
export const BEASTS = [
  A('hen', 'ไก่', 'coop', 60, 1, 'egg', 10, { names: ['ข้าวโพด', 'ทองหยิบ', 'ถั่วแระ', 'งาขาว', 'จุ๊บแจง', 'ไข่ตุ๋น'] }),
  A('duck', 'เป็ด', 'coop', 110, 1.5, 'duckegg', 25, { names: ['บัวลอย', 'น้ำค้าง', 'ลูกชุบ', 'ข้าวเม่า', 'ปุยฝ้าย', 'เต้าฮวย'] }),
  A('pheasant', 'ไก่ฟ้าทอง', 'coop', 180, 2, 'duckegg', FAR, { from: 'forest', names: ['แพรทอง', 'รุ้ง', 'สายไหม', 'ชบา', 'ทองพูน', 'จันทร์ฉาย'] }),
  A('sheep', 'แกะ', 'barn', 260, 3, 'wool', 40, { names: ['ปุยนุ่น', 'เมฆน้อย', 'มะพร้าว', 'สำลี', 'หมอก', 'นมข้น'] }),
  A('goat', 'แพะภูเขา', 'barn', 340, 2, 'milk', FAR, { from: 'snow', names: ['เกล็ดหิมะ', 'ภูผา', 'ขนุน', 'สายหมอก', 'ลมหนาว', 'ข้าวตู'] }),
  A('cow', 'วัว', 'barn', 420, 2.5, 'milk', 60, { names: ['ลำดวน', 'ใบเตย', 'กะทิ', 'ชาเย็น', 'โกโก้', 'น้ำผึ้ง'] }),
]
export const BEAST = Object.fromEntries(BEASTS.map((b) => [b.id, b])), ROOM = 6, DEN = 3, YARD = 16, POND_MS = 2 * H, STROKE = 3 * H, HEART = 8
/** things of the land that are neither plant nor fish: i = its picture (land_goods) */
export const GOODS = { egg: { th: 'ไข่ไก่', i: 0 }, duckegg: { th: 'ไข่เป็ด', i: 1 }, milk: { th: 'นมสด', i: 2 }, wool: { th: 'ขนแกะ', i: 3 }, feed: { th: 'อาหารสัตว์', i: 4 }, flour: { th: 'แป้งข้าวโพด', i: 5 }, cheesew: { th: 'ชีสก้อน', i: 6 }, yarn: { th: 'ไหมพรม', i: 7 }, smoked: { th: 'ปลารมควัน', i: 8 }, oil: { th: 'น้ำมันสมุนไพร', i: 9 } }
/** may he take one in? an animal of a far land after it was met there: land.n['f:goat'] */
export const beastOpen = (L, K, n) => (K.from ? (L.n[`f:${K.id}`] || 0) > 0 : n >= K.at)
export const herdOf = (L, home) => Object.entries(L.a).filter(([, a]) => BEAST[a.k] && (!home || BEAST[a.k].home === home)).sort((p, q) => (p[0] < q[0] ? -1 : 1))
export const heartsOf = (a) => Math.min(5, Math.floor((a.b || 0) / HEART))
/** how one of them is doing now */
export function beastNow(a, now) { const K = BEAST[a.k], left = a.f ? Math.max(0, a.f + K.ms - now) : K.ms; return { K, hungry: !a.f, ready: !!a.f && !left, left, hearts: heartsOf(a), love: (a.p || 0) + STROKE <= now } }
/** pieces of one round: the closer the friendship, the more often two, at five hearts always one more. roll = 0…1, the same on every device */
export const giveOf = (a, roll) => 1 + (roll < heartsOf(a) * 0.16 ? 1 : 0) + (heartsOf(a) >= 5 ? 1 : 0)
/** his own name for the next one of a kind: the first that is free */
export const nameFor = (L, k) => { const used = new Set(Object.values(L.a).map((a) => a.nm)); return BEAST[k].names.find((n) => !used.has(n)) || `${BEAST[k].th} ${Object.values(L.a).filter((a) => a.k === k).length + 1}` }

/* ---------- the garden pond: fish of the box that swim outside (farm.pond.yard = { uid: 1 }) ---------- */
/** a fish that another device put into a tank meanwhile lives there */
export const yardOf = (pd) => { const tank = new Set([...(pd?.tank || []), ...Object.values(pd?.aq || {}).flatMap((t) => t.fish || [])]); return Object.keys(pd?.yard || {}).filter((u) => pd.yard[u] && pd.fish?.[u] && !tank.has(u)).sort().slice(0, YARD) }
export function pondNow(L, pd, now) { const n = yardOf(pd).length, w = L.w || {}, left = w.f ? Math.max(0, w.f + POND_MS - now) : POND_MS, gives = w.f && w.n ? w.n : Math.min(8, Math.ceil(n / 2)); return { n, eats: Math.max(1, Math.ceil(n / 4)), hungry: !w.f, ready: !!w.f && !left && gives > 0, left, gives } } // what it gives is settled when they are fed

/* ---------- the den ---------- */
export const denOf = (L, ring) => Object.entries(L.d).filter(([id, d]) => d.on && ring?.own?.[id] && MON_BY_ID[id]).map(([id]) => id).sort().slice(0, DEN)

/* ---------- what the pet digs up: three times a day ---------- */
export const DIGS = 3, DIG = [{ bag: { wood: 3 } }, { bag: { stone: 3 } }, { bag: { herb: 3 } }, { bag: { fiber: 3 } }, { g: { compost: 2 } }, { g: { feed: 3 } }, { seed: 3 }]
