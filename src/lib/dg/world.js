/**
 * The new Digital Gate world (owner 24 Dec 2026): story steps, wild ones, gear with drops and a guarantee, crafting,
 * the growing town, costumes. Pure functions over the saved game; everything new lives in `g.w`, the old save stays as it
 * was. No names of anyone here: who F1 or R1 is, and every spoken line, is private data (pack lq/world1.json).
 * Battle formulas are still V42's (engine.js); gear is one more factor in its LifeQuest layer.
 */
import * as G from './game.js'
import { NODES, REGROW, MAPS } from './maps.js'
import { LANDS, all } from './lands/index.js'
import { join, track } from './ledger.js'

const copy = (g) => structuredClone(g)
const add = (o, k, n) => { o[k] = (o[k] || 0) + n }
export const freshW = () => ({ v: 1, step: 0, q: {}, res: {}, done: {}, kills: {}, pity: {}, gear: {}, gone: {}, eq: {}, lots: {}, look: { suit: 'auto', head: null, hue: 0 }, suits: [], heads: [], jobsAt: 0, yard: null, meal: null, shopDay: null, nodes: {}, wait: false, seen: {}, tide: 1, hunt: null, song: 0, soak: 0, mail: 0, snap: 0, pos: null, app: 0 })
export const normW = (g) => { const n = { ...G.norm(g) }; n.w = { ...freshW(), ...(n.w || {}) }; return n }
/** what this app can read: raised with every part that brings new things. A save a newer app wrote on is not opened by an older page (useGame) */
export const READS = 8
/** two devices: the further story, everything owned on either side, nothing broken down comes back */
export function mergeW(a, b) {
  const A = normW(a), B = normW(b), g = structuredClone(G.merge(A, B)); a = A.w; b = B.w
  const first = (x, y) => { const o = { ...x }; for (const k in y) o[k] = Math.min(o[k] || Infinity, y[k]); return o }
  const max = (x, y) => { const o = { ...x }; for (const k in y) o[k] = Math.max(o[k] || 0, y[k]); return o }, uni = (x, y) => [...new Set([...x, ...y])], late = (b.at || 0) >= (a.at || 0) ? b : a
  const w = { ...a, ...b, step: Math.max(a.step, b.step), res: first(a.res, b.res), done: max(a.done, b.done), kills: max(a.kills, b.kills), pity: { ...a.pity, ...late.pity }, seen: max(a.seen, b.seen), nodes: max(a.nodes, b.nodes), gone: { ...a.gone, ...b.gone }, gear: { ...a.gear }, eq: { ...a.eq, ...b.eq, ...late.eq }, lots: max(a.lots, b.lots), suits: uni(a.suits, b.suits), heads: uni(a.heads, b.heads), look: late.look, meal: late.meal, yard: late.yard, wait: late.wait, tide: late.tide ?? 1, app: Math.max(a.app || 0, b.app || 0), pos: late.pos || null, hunt: late.hunt || null, song: Math.max(a.song || 0, b.song || 0), soak: Math.max(a.soak || 0, b.soak || 0), mail: Math.max(a.mail || 0, b.mail || 0), snap: Math.max(a.snap || 0, b.snap || 0), jobsAt: Math.max(a.jobsAt, b.jobsAt), q: { ...a.q } }
  for (const k in b.q) { const x = a.q[k], y = b.q[k]; if (!x) { w.q[k] = y; continue } const got = uni(x.got || [], y.got || []).sort(); w.q[k] = { ...x, ...y, s: Math.max(x.s, y.s), n: got.length || Math.max(x.n, y.n), ...(got.length ? { got } : {}) } }
  for (const k in b.gear) { const x = w.gear[k], y = b.gear[k]; w.gear[k] = !x || y.u >= x.u ? y : x }
  for (const k in w.gone) delete w.gear[k]
  if (a.shopDay && b.shopDay) w.shopDay = a.shopDay.d === b.shopDay.d ? { d: a.shopDay.d, sold: uni(a.shopDay.sold, b.shopDay.sold).sort() } : a.shopDay.d > b.shopDay.d ? a.shopDay : b.shopDay; else w.shopDay = a.shopDay || b.shopDay
  w.at = Math.max(a.at || 0, b.at || 0); g.w = w; return join(A, B, g) // what can be counted, and every choice by its own time
}
/** one action of this page, noted so that another device's save can be joined later */
export const act = (a, b, me, key, now = Date.now()) => { const t = track(a, b, me, { key, now, breakGives, rounds }); if ((t.w.app || 0) < READS) t.w = { ...t.w, app: READS }; return t }

/* ---------- things ---------- */
/** icons in public/sprites/dw_icons.png, 8 a row */
export const ICONS = ['w_root', 'a_root', 'c_root', 'w_rail', 'a_rail', 'c_rail', 'w_bell', 'a_bell', 'c_bell', 'w_glow', 'a_glow', 'c_glow', 'm_chip', 'm_vine', 'm_dew', 'm_rail', 'm_bell', 'm_shard', 'h_lamp', 'h_leaf', 'h_cap', 'h_phones', 'h_straw', 'h_bear', 'k_ticket', 'k_lunch', 'k_pick', 'k_raft', 'k_key', 'k_map', 'k_silk', 'k_heart',
  'w_tide', 'a_tide', 'c_tide', 'w_cog', 'a_cog', 'c_cog', 'm_drift', 'm_shell', 'm_salt', 'm_cog', 'h_sail', 'h_gog', 'h_star', 'k_harp', 'k_crank', 'k_song',
  'w_snow', 'a_snow', 'c_snow', 'w_ember', 'a_ember', 'c_ember', 'm_coal', 'm_frost', 'm_wool', 'm_plate', 'h_knit', 'h_ear', 'h_ice', 'k_mitten', 'k_whistle', 'k_shovel',
  'w_kite', 'a_kite', 'c_kite', 'w_post', 'a_post', 'c_post', 'm_ribbon', 'm_wire', 'm_feather', 'm_stamp', 'h_post', 'h_aero', 'h_wing', 'k_letter', 'k_wind', 'k_reel',
  ...LANDS.flatMap((l) => l.icons)]
export const THINGS = {
  m_chip: ['ไม้เรืองแสง', 'จากตอไม้เรืองแสง'], m_vine: ['ใยเถาวัลย์', 'จากกอเถาวัลย์'], m_dew: ['หินน้ำค้าง', 'จากก้อนหินน้ำค้าง'], m_rail: ['ตะปูราง', 'จากกองเศษราง'], m_bell: ['เศษระฆัง', 'จากบอสหอระฆังและตัวเฝ้าทางในป่าลึก'], m_shard: ['ผลึกข้อมูล', 'จากการย่อยอุปกรณ์และหีบ'],
  m_drift: ['ไม้ลอยน้ำ', 'จากท่อนไม้ริมทะเล'], m_shell: ['เปลือกหอย', 'จากกองเปลือกหอย'], m_salt: ['ผลึกเกลือ', 'จากผลึกเกลือริมทะเลและในโพรงคลื่น'], m_cog: ['เฟืองนาฬิกา', 'จากตัวเก่งและบอสริมทะเล'],
  m_coal: ['ถ่านเก่า', 'จากกองถ่านข้างรางสายเหนือ'], m_frost: ['ผลึกน้ำแข็ง', 'จากผลึกน้ำแข็งในหุบเขา'], m_wool: ['ขนปุย', 'จากพุ่มขนปุยกลางหิมะ'], m_plate: ['เศษแผ่นชื่อ', 'จากตัวเก่งและบอสในหุบเขาหิมะ'],
  m_ribbon: ['ริบบิ้น', 'จากกองริบบิ้นบนหลังคา'], m_wire: ['ลวดทองแดง', 'จากขดลวดบนหลังคา'], m_feather: ['ขนนก', 'จากรังนกเก่าบนหลังคา'], m_stamp: ['แสตมป์เก่า', 'จากตัวเก่งและบอสในเมืองบนหลังคา'],
  k_ticket: ['ตั๋วสองใบ', 'ของในเรื่อง'], k_lunch: ['ข้าวกล่อง', 'ของในเรื่อง'], k_pick: ['พลั่วช่างราง', 'ทุบหินขวางทางได้เอง'], k_silk: ['หลอดไหมเงิน', 'ใช้ตัดชุด'], k_heart: ['หัวใจผลึก', 'ของในเรื่อง'], k_map: ['แผนที่เก่า', 'เห็นหีบที่ยังไม่เปิด'],
  ...all('things'),
}
export const thingName = (id, items = {}) => THINGS[id]?.[0] || GEAR[id]?.th || HEADS[id]?.th || items[id]?.name || (id === 'coins' ? 'เศษแสง' : id)
export const RARE = [['ธรรมดา', '#cbd5e1'], ['ดี', '#4ade80'], ['หายาก', '#60a5fa'], ['ตำนาน', '#fbbf24']]
export const SLOTS = { w: 'อาวุธ', a: 'เกราะ', c: 'เครื่องราง' }
export const SETS = {
  root: { th: 'รากไม้', two: ['HP +6%', { hp: 0.06 }], three: ['การรักษาแรงขึ้น 15%', { fx: { heal: 1 } }], mat: 'm_chip', mat2: 'm_vine' },
  rail: { th: 'รางเหล็ก', two: ['ATK +6%', { atk: 0.06 }], three: ['ตีเกราะศัตรูแรงขึ้น 1', { fx: { brk: 1 } }], mat: 'm_rail', mat2: 'm_chip' },
  bell: { th: 'ระฆัง', two: ['SPD +4%', { spd: 0.04 }], three: ['Link เริ่ม +1 และรอดจากท่าปิดฉาก 1 ครั้ง', { fx: { link: 1, last: 1 } }], mat: 'm_bell', mat2: 'm_rail' },
  glow: { th: 'หิ่งห้อย', two: ['คริติคอล +6%', { fx: { crit: 1 } }], three: ['พลังงานเริ่ม +1 และติดสถานะง่ายขึ้น', { fx: { energy: 1, status: 1 } }], mat: 'm_dew', mat2: 'm_vine' },
  tide: { th: 'คลื่น', two: ['DEF +8%', { def: 0.08 }], three: ['เริ่มศึกด้วยโล่ 10% ของ HP', { fx: { ward: 1 } }], mat: 'm_shell', mat2: 'm_drift', part: 2 },
  cog: { th: 'เข็มนาฬิกา', two: ['ATK +4% และ SPD +2%', { atk: 0.04, spd: 0.02 }], three: ['SPD +4% และคริติคอล +6%', { fx: { speed: 1, crit: 1 } }], mat: 'm_cog', mat2: 'm_salt', part: 2 },
  snow: { th: 'หิมะ', two: ['HP +5% และ DEF +4%', { hp: 0.05, def: 0.04 }], three: ['ติดสถานะสั้นลงครึ่งหนึ่ง และตั้งรับกันได้มากขึ้น', { fx: { resist: 1, guard: 1 } }], mat: 'm_frost', mat2: 'm_wool', part: 3 },
  ember: { th: 'ถ่านไฟ', two: ['ATK +7%', { atk: 0.07 }], three: ['ดาเมจ +10% เมื่อเป้าเหลือ HP ต่ำกว่า 40% และติดไฟง่ายขึ้น', { fx: { execute: 1, status: 1 } }], mat: 'm_plate', mat2: 'm_coal', part: 3 },
  kite: { th: 'ว่าว', two: ['SPD +5%', { spd: 0.05 }], three: ['SPD +4% และ Link เริ่ม +1', { fx: { speed: 1, link: 1 } }], mat: 'm_feather', mat2: 'm_ribbon', part: 4 },
  post: { th: 'บุรุษไปรษณีย์', two: ['ATK +5% และ DEF +5%', { atk: 0.05, def: 0.05 }], three: ['เริ่มศึกด้วยโล่ 10% ของ HP และตีเกราะศัตรูแรงขึ้น 1', { fx: { ward: 1, brk: 1 } }], mat: 'm_stamp', mat2: 'm_wire', part: 4 },
  ...all('sets'),
}
const P = (hp, atk, def, spd) => ({ hp, atk, def, spd })
export const GEAR = {
  w_root: { th: 'กรงเล็บราก', set: 'root', base: P(0.01, 0.04, 0, 0) }, a_root: { th: 'เกราะใบไม้', set: 'root', base: P(0.05, 0, 0.03, 0) }, c_root: { th: 'สร้อยลูกโอ๊ก', set: 'root', base: P(0.03, 0, 0, 0.015) },
  w_rail: { th: 'ตะปูรางยักษ์', set: 'rail', base: P(0, 0.05, 0, 0) }, a_rail: { th: 'เกราะหมุดเหล็ก', set: 'rail', base: P(0.02, 0, 0.06, 0) }, c_rail: { th: 'ที่ตอกตั๋ว', set: 'rail', base: P(0, 0.02, 0, 0.015) },
  w_bell: { th: 'ค้อนระฆัง', set: 'bell', base: P(0, 0.055, 0, 0.005) }, a_bell: { th: 'เกราะทรงระฆัง', set: 'bell', base: P(0.04, 0, 0.05, 0) }, c_bell: { th: 'กระดิ่งทอง', set: 'bell', base: P(0.02, 0.01, 0, 0.02) },
  w_glow: { th: 'กรงเล็บหิ่งห้อย', set: 'glow', base: P(0, 0.045, 0, 0.01) }, a_glow: { th: 'ผ้าคลุมราตรี', set: 'glow', base: P(0.03, 0, 0.035, 0.01) }, c_glow: { th: 'ตะเกียงหิ่งห้อย', set: 'glow', base: P(0, 0.02, 0, 0.02) },
  w_tide: { th: 'สามง่ามปะการัง', set: 'tide', base: P(0.02, 0.055, 0, 0) }, a_tide: { th: 'เกราะกระดองเต่า', set: 'tide', base: P(0.04, 0, 0.075, 0) }, c_tide: { th: 'หอยมุก', set: 'tide', base: P(0.045, 0, 0.02, 0.01) },
  w_cog: { th: 'ดาบเข็มยาว', set: 'cog', base: P(0, 0.065, 0, 0.01) }, a_cog: { th: 'เกราะเฟืองทองเหลือง', set: 'cog', base: P(0.045, 0.01, 0.055, 0) }, c_cog: { th: 'นาฬิกาพก', set: 'cog', base: P(0, 0.025, 0, 0.025) },
  w_snow: { th: 'กรงเล็บน้ำแข็ง', set: 'snow', base: P(0.015, 0.065, 0, 0) }, a_snow: { th: 'เสื้อขนปุย', set: 'snow', base: P(0.07, 0, 0.055, 0) }, c_snow: { th: 'เกล็ดหิมะ', set: 'snow', base: P(0.03, 0, 0.03, 0.015) },
  w_ember: { th: 'ดาบคบเพลิง', set: 'ember', base: P(0, 0.08, 0, 0.005) }, a_ember: { th: 'เกราะถ่านแดง', set: 'ember', base: P(0.05, 0.02, 0.055, 0) }, c_ember: { th: 'เตาพกพา', set: 'ember', base: P(0.02, 0.035, 0, 0.015) },
  w_kite: { th: 'กรงเล็บใบว่าว', set: 'kite', base: P(0, 0.075, 0, 0.015) }, a_kite: { th: 'เสื้อกั๊กผ้าว่าว', set: 'kite', base: P(0.055, 0, 0.055, 0.015) }, c_kite: { th: 'จี้ว่าวน้อย', set: 'kite', base: P(0.02, 0.015, 0, 0.03) },
  w_post: { th: 'มีดเปิดซอง', set: 'post', base: P(0, 0.09, 0, 0.005) }, a_post: { th: 'เกราะบุรุษไปรษณีย์', set: 'post', base: P(0.06, 0.01, 0.08, 0) }, c_post: { th: 'แตรไปรษณีย์', set: 'post', base: P(0.035, 0.03, 0.02, 0.01) },
  ...Object.fromEntries(Object.entries(all('gear')).map(([k, [th, ...v]]) => [k, { th, set: k.slice(2), base: P(...v) }])),
}
export const slotOf = (b) => b[0]
/** the step that closes each part; things of a part show once the part before it is closed */
export const PART_END = [0, 13, 22, 32, 41, ...LANDS.map((l) => l.end)]
export const partOf = (g) => Math.min(PART_END.length - 1, PART_END.slice(1).filter((n) => g.w.step >= n).length + 1)
export const REGION_TH = ['ป่ารางเก่า', 'ชายฝั่งเมื่อวาน', 'หุบเขาหิมะ', 'เมืองบนหลังคา', ...LANDS.map((l) => l.th)]
/** which part of the game a wild one belongs to */
export const partOfFoe = (id) => FOES[id].part || (FOES[id].ch <= 3 ? 1 : Math.floor(FOES[id].ch / 2))
export const openSets = (g) => Object.keys(SETS).filter((k) => (SETS[k].part || 1) <= partOf(g))
export const openGear = (g) => Object.keys(GEAR).filter((b) => (SETS[GEAR[b].set].part || 1) <= partOf(g))
const RATE = [1, 1.6, 2.3, 3.2] // by rarity
export const maxUp = (r) => 3 + r * 2
/** one line of luck on every piece: which stat, and how good the roll was (60% to 100% of the best) */
const LUCK = [['hp', 0.03], ['atk', 0.025], ['def', 0.03], ['spd', 0.012]]
export const statOf = (p) => { const b = GEAR[p.b]?.base || {}, k = RATE[p.r] * (1 + 0.1 * p.u), o = {}; for (const s in b) if (b[s]) o[s] = b[s] * k; if (p.s) o[p.s[0]] = (o[p.s[0]] || 0) + p.s[1] * (1 + 0.05 * p.u); return o }
export const STAT_TH = { hp: 'HP', atk: 'ATK', def: 'DEF', spd: 'SPD' }
export const statText = (o) => Object.entries(o).filter(([k, v]) => STAT_TH[k] && v).map(([k, v]) => `${STAT_TH[k]} +${(v * 100).toFixed(1).replace(/\.0$/, '')}%`).join(' · ')
export function roll(b, r, rnd = Math.random) { const [k, v] = LUCK[Math.floor(rnd() * LUCK.length)]; return { b, r, u: 0, s: [k, +(v * RATE[r] * (0.6 + 0.4 * rnd())).toFixed(4)] } }
export const pickRare = (odds, rnd = Math.random) => { let x = rnd() * odds.reduce((a, c) => a + c, 0); for (let i = 0; i < odds.length; i++) { x -= odds[i]; if (x < 0) return i } return 0 }
let uid = 0
const newId = (now) => `${now.toString(36)}${(uid++ % 1296).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`
export const give = (g, p, now = Date.now()) => { const id = newId(now); g.w.gear[id] = { ...p, t: now }; return id }
/** everything a Digimon wears, added up for the engine: { hp, atk, def, spd, fx } */
export function wearOf(g, life) {
  const e = g.w?.eq?.[life] || {}, on = Object.values(e).map((id) => g.w.gear[id]).filter((p) => p && GEAR[p.b]), out = { hp: 0, atk: 0, def: 0, spd: 0, fx: {}, n: on.length, sets: [] }, count = {}
  for (const p of on) { const s = statOf(p); for (const k in s) out[k] += s[k]; add(count, GEAR[p.b].set, 1) }
  for (const [k, n] of Object.entries(count)) { const S = SETS[k]; for (const [need, x] of [[2, S.two], [3, S.three]]) if (n >= need) { for (const s in x[1]) if (s === 'fx') for (const f in x[1].fx) out.fx[f] = Math.max(out.fx[f] || 0, x[1].fx[f]); else out[s] += x[1][s]; out.sets.push(`${S.th} ${need}: ${x[0]}`) } }
  return out
}
export function wear(g0, life, id) { const g = copy(g0), p = g.w.gear[id]; if (!p) return null; const s = slotOf(p.b); for (const l in g.w.eq) if (g.w.eq[l][s] === id) delete g.w.eq[l][s]; g.w.eq[life] = { ...(g.w.eq[life] || {}), [s]: id }; return g }
export function unwear(g0, life, s) { const g = copy(g0); if (!g.w.eq[life]?.[s]) return null; delete g.w.eq[life][s]; return g }
export const wornBy = (g, id) => Object.keys(g.w.eq).find((l) => Object.values(g.w.eq[l]).includes(id)) || null
export const breakGives = (p) => [1, 2, 5, 12][p.r] + p.u
export function breakUp(g0, ids) { const g = copy(g0); let n = 0; for (const id of ids) { const p = g.w.gear[id]; if (!p || wornBy(g, id)) continue; n += breakGives(p); delete g.w.gear[id]; g.w.gone[id] = 1 } if (!n) return null; add(g.bag, 'm_shard', n); const k = Object.keys(g.w.gone); if (k.length > 400) for (const x of k.slice(0, k.length - 400)) delete g.w.gone[x]; return { g, n } }
export const upCost = (p) => { const S = SETS[GEAR[p.b].set]; return p.u >= maxUp(p.r) ? null : { [S.mat]: 1 + p.u, m_shard: 1 + Math.floor(p.u * (1 + p.r * 0.5)) } }
export const can = (g, cost) => !!cost && Object.entries(cost).every(([k, n]) => (k === 'coins' ? g.coins : g.bag[k] || 0) >= n)
const pay = (g, cost) => { for (const [k, n] of Object.entries(cost)) if (k === 'coins') g.coins -= n; else g.bag[k] -= n }
export function upgrade(g0, id) { const g = copy(g0), p = g.w.gear[id], c = p && upCost(p); if (!can(g, c)) return null; pay(g, c); p.u++; return g }
/** made at the smith: the kind is chosen, the rarity is rolled; ten crystals more make it at least "good" */
export const FORGE_ODDS = [55, 33, 11, 1]
/** the workshop of the factory helps the smith */
export const forgeOdds = (g, fine) => (g.w.lots.lab ? (fine ? [0, 68, 28, 4] : [48, 33, 17, 2]) : fine ? [0, 78, 20, 2] : FORGE_ODDS)
export const forgeCost = (b, fine) => { const S = SETS[GEAR[b].set]; return { [S.mat]: 4, [S.mat2]: 2, ...(fine ? { m_shard: 10 } : {}) } }
export function forge(g0, b, fine, rnd = Math.random, now = Date.now()) { const g = copy(g0), c = forgeCost(b, fine); if (!can(g, c)) return null; pay(g, c); const r = pickRare(forgeOdds(g, fine), rnd), id = give(g, roll(b, r, rnd), now); return { g, id } }

/* ---------- the wild ones ---------- */
/**
 * ch: the V42 chapter their level comes from (1 → Lv.1, 2 → Lv.4, 3 → Lv.7) · pat: V42 pattern · m: [HP, ATK] factor ·
 * mats: [thing, chance] · gear: [chance %, which pieces, rarity odds] · pity: at the latest on this many wins.
 */
const LOW = [70, 25, 5, 0], MID = [45, 38, 15, 2], TOP = [15, 47, 31, 7]
export const FOES = {
  F1: { ch: 1, pat: 'M1', m: [0.75, 0.7], mats: [['m_rail', 1]], once: true },
  F2: { ch: 1, pat: 'M3', m: [0.95, 1], mats: [['m_vine', 0.7], ['m_chip', 0.4], ['M01', 0.35]], gear: [14, ['w_root', 'a_root', 'c_root'], LOW], pity: 8 },
  F3: { ch: 1, pat: 'M4', m: [1, 1], mats: [['m_chip', 0.7], ['m_vine', 0.4], ['M01', 0.35]], gear: [14, ['w_root', 'a_root', 'c_root'], LOW], pity: 8 },
  F4: { ch: 1, pat: 'M9', m: [1.1, 1.1], mats: [['m_dew', 0.6], ['m_rail', 0.4], ['M02', 0.35]], gear: [14, ['w_rail', 'c_rail'], LOW], pity: 8 },
  F5: { ch: 2, pat: 'M2', m: [1.1, 1.2], mats: [['m_rail', 0.8], ['m_dew', 0.4], ['M02', 0.35]], gear: [15, ['a_rail', 'w_rail', 'c_rail'], LOW], pity: 8 },
  F6: { ch: 2, pat: 'M8', m: [1.2, 1.35], mats: [['m_dew', 0.8], ['m_shard', 0.3]], gear: [16, ['w_glow', 'a_glow', 'c_glow'], LOW], pity: 8 },
  F7: { ch: 3, pat: 'M7', m: [1, 1.15], mats: [['m_chip', 0.9], ['m_bell', 0.2], ['m_shard', 0.4]], gear: [20, ['w_root', 'a_root', 'c_root', 'a_rail'], MID], pity: 7 },
  F8: { ch: 3, pat: 'M6', m: [1.35, 1.02], elite: true, mats: [['m_rail', 1], ['m_bell', 0.5], ['m_shard', 0.8]], gear: [40, ['w_rail', 'a_rail', 'c_rail'], MID], pity: 4 },
  F9: { ch: 3, pat: 'M10', m: [1, 1.05], mats: [['m_dew', 1], ['m_shard', 0.7]], gear: [30, ['w_glow', 'a_glow', 'c_glow'], MID], pity: 5 },
  F10: { ch: 3, pat: 'M6', m: [1.35, 0.98], elite: true, mats: [['m_shard', 1]], gear: [40, ['w_root', 'w_rail', 'w_glow'], MID], pity: 4 },
  BX: { ch: 3, boss: true, m: [0.88, 0.95], mats: [['m_bell', 1], ['m_bell', 0.6], ['m_shard', 1]], gear: [60, ['w_bell', 'a_bell', 'c_bell'], TOP], pity: 3 },
  F11: { ch: 4, pat: 'M2', m: [1.25, 1.65], mats: [['m_shell', 0.8], ['m_drift', 0.4]], gear: [16, ['w_tide', 'a_tide', 'c_tide'], LOW], pity: 8 },
  F12: { ch: 4, pat: 'M8', m: [1.35, 1.75], mats: [['m_shell', 0.8], ['m_salt', 0.4]], gear: [16, ['a_tide', 'c_tide'], LOW], pity: 8 },
  F13: { ch: 4, pat: 'M3', m: [1.3, 1.7], mats: [['m_drift', 0.8], ['m_salt', 0.5], ['m_shard', 0.3]], gear: [18, ['w_tide', 'a_tide', 'c_tide'], MID], pity: 7 },
  F14: { ch: 5, pat: 'M6', m: [1.6, 1.6], elite: true, mats: [['m_shell', 1], ['m_cog', 0.5], ['m_shard', 0.8]], gear: [40, ['w_tide', 'a_tide', 'c_tide'], MID], pity: 4 },
  F15: { ch: 5, pat: 'M10', m: [1.3, 1.7], mats: [['m_salt', 0.9], ['m_shard', 0.4]], gear: [20, ['w_tide', 'c_tide', 'w_glow'], MID], pity: 7 },
  F16: { ch: 5, pat: 'M7', m: [1.2, 1.38], mats: [['m_salt', 0.8], ['m_cog', 0.2], ['m_shard', 0.5]], gear: [22, ['w_tide', 'a_tide', 'c_cog'], MID], pity: 6 },
  F17: { ch: 5, pat: 'M9', m: [1.35, 1.65], mats: [['m_drift', 0.9], ['m_cog', 0.2], ['m_shard', 0.5]], gear: [22, ['w_tide', 'a_tide', 'a_cog'], MID], pity: 6 },
  F18: { ch: 5, pat: 'M6', m: [1.55, 1.65], elite: true, mats: [['m_shard', 1]], gear: [40, ['a_tide', 'w_cog'], MID], pity: 4 },
  F19: { ch: 5, pat: 'M4', m: [1.5, 1.75], mats: [['m_shell', 1], ['m_shard', 0.7]], gear: [30, ['w_tide', 'c_tide', 'c_cog'], MID], pity: 5 },
  BY: { ch: 5, boss: true, m: [1.05, 1.12], eff: 'lock', mats: [['m_cog', 1], ['m_cog', 0.6], ['m_shard', 1]], gear: [60, ['w_cog', 'a_cog', 'c_cog'], TOP], pity: 3 },
  F20: { ch: 6, pat: 'M1', m: [1.4, 1.62], mats: [['m_wool', 0.7], ['m_coal', 0.4]], gear: [16, ['w_snow', 'a_snow', 'c_snow'], LOW], pity: 8 },
  F21: { ch: 6, pat: 'M2', m: [1.4, 1.75], mats: [['m_frost', 0.8], ['m_coal', 0.3], ['m_shard', 0.3]], gear: [18, ['a_snow', 'c_snow'], MID], pity: 7 },
  F22: { ch: 7, pat: 'M6', m: [1.5, 1.5], elite: true, mats: [['m_frost', 1], ['m_plate', 0.5], ['m_shard', 0.8]], gear: [40, ['w_snow', 'a_snow', 'c_snow'], MID], pity: 4 },
  F23: { ch: 7, pat: 'M7', m: [1.2, 1.38], mats: [['m_frost', 0.8], ['m_plate', 0.2], ['m_shard', 0.5]], gear: [22, ['w_snow', 'c_snow', 'c_ember'], MID], pity: 6 },
  F24: { ch: 7, pat: 'M10', m: [1.2, 1.38], mats: [['m_wool', 0.8], ['m_plate', 0.2], ['m_shard', 0.5]], gear: [22, ['w_snow', 'a_snow', 'w_ember'], MID], pity: 6 },
  F25: { ch: 7, pat: 'M4', m: [1.5, 1.65], mats: [['m_wool', 1], ['m_shard', 0.7]], gear: [30, ['w_snow', 'c_snow', 'c_ember'], MID], pity: 5 },
  F26: { ch: 7, pat: 'M6', m: [1.55, 1.6], elite: true, mats: [['m_coal', 1], ['m_plate', 0.6], ['m_shard', 0.8]], gear: [40, ['a_snow', 'a_ember', 'w_ember'], MID], pity: 4 },
  BZ: { ch: 7, boss: true, m: [1.15, 1.12], eff: 'drain', mats: [['m_plate', 1], ['m_plate', 0.6], ['m_shard', 1]], gear: [60, ['w_ember', 'a_ember', 'c_ember'], TOP], pity: 3 },
  F27: { ch: 8, pat: 'M3', m: [1.6, 1.75], mats: [['m_feather', 0.8], ['m_ribbon', 0.4]], gear: [16, ['w_kite', 'a_kite', 'c_kite'], LOW], pity: 8 },
  F28: { ch: 8, pat: 'M9', m: [1.5, 1.7], mats: [['m_wire', 0.8], ['m_ribbon', 0.4], ['m_shard', 0.3]], gear: [18, ['a_kite', 'c_kite'], MID], pity: 7 },
  F29: { ch: 9, pat: 'M6', m: [1.6, 1.6], elite: true, mats: [['m_feather', 1], ['m_stamp', 0.5], ['m_shard', 0.8]], gear: [40, ['w_kite', 'a_kite', 'c_kite'], MID], pity: 4 },
  F30: { ch: 9, pat: 'M4', m: [1.55, 1.7], mats: [['m_ribbon', 1], ['m_shard', 0.7]], gear: [30, ['w_kite', 'c_kite', 'c_post'], MID], pity: 5 },
  F31: { ch: 9, pat: 'M10', m: [1.2, 1.38], mats: [['m_wire', 0.8], ['m_stamp', 0.2], ['m_shard', 0.5]], gear: [22, ['w_kite', 'a_kite', 'w_post'], MID], pity: 6 },
  F32: { ch: 9, pat: 'M7', m: [1.25, 1.42], mats: [['m_feather', 0.8], ['m_stamp', 0.2], ['m_shard', 0.5]], gear: [22, ['a_kite', 'c_kite', 'c_post'], MID], pity: 6 },
  F33: { ch: 9, pat: 'M6', m: [1.55, 1.6], elite: true, mats: [['m_wire', 1], ['m_stamp', 0.6], ['m_shard', 0.8]], gear: [40, ['a_kite', 'a_post', 'w_post'], MID], pity: 4 },
  BW: { ch: 9, boss: true, m: [1.12, 1.05], eff: 'drain', mats: [['m_stamp', 1], ['m_stamp', 0.6], ['m_shard', 1]], gear: [60, ['w_post', 'a_post', 'c_post'], TOP], pity: 3 },
  ...Object.fromEntries(LANDS.flatMap((l) => Object.entries(l.foes).map(([k, f]) => [k, { ...f, part: l.id, gear: [f.gear[0], f.gear[1], { LOW, MID, TOP }[f.gear[2]]] }]))),
}
/** the bosses: where they stand, at which step of the story, and what three wins give */
export const BOSS = { BX: { map: 'tower', step: 11, x: 13, y: 9.6, size: 84, head: 'h_bear' }, BY: { map: 'cape', step: 20, x: 14, y: 10.6, size: 88, head: 'h_star' }, BZ: { map: 'peak', step: 30, x: 15, y: 12, size: 96, head: 'h_ice' }, BW: { map: 'mast', step: 39, x: 14, y: 12, size: 96, head: 'h_wing' }, ...all('boss') }
/** the strong ones a step of the story leads to: not there before it */
export const STORY_FOE = { F8: 8, F14: 17, F22: 27, F29: 36, ...all('storyFoe') }
/** the words of a later part laid over the first pack: new people, scenes and stories, more small talk, the road from step `from` on */
export function joinPack(a, ...parts) {
  const o = { ...a, people: { ...a.people }, foes: { ...a.foes }, scenes: { ...a.scenes }, side: { ...a.side }, talk: { ...a.talk } }
  for (const p of parts) { for (const k of ['people', 'foes', 'scenes', 'side']) Object.assign(o[k], p[k]); for (const k in p.talk) o.talk[k] = [...(o.talk[k] || []), ...p.talk[k]]; o.steps = [...o.steps.slice(0, p.from), ...p.steps]; o.regions = [...o.regions.slice(0, p.region), ...p.regions]; if (p.mail) o.mail = [...(o.mail || []), ...p.mail] }
  return o
}
/** rows for the engine; key and words come from the private pack */
export const castOf = (pack) => Object.entries(FOES).filter(([id]) => pack.foes[id]).map(([id, f]) => ({ id, kind: f.boss ? 'Boss' : 'Monster', area: `C${String(f.ch).padStart(2, '0')}A`, key: pack.foes[id].key, name: pack.foes[id].name, sha256: pack.foes[id].sha256, pattern: f.pat || 'M1', effect: f.eff || 'delay', tell: pack.foes[id].tell || '', intro: pack.foes[id].intro || '' }))
/** won: what the foe leaves. The guarantee counts wins without gear, foe by foe. */
export function drops(g, id, rnd = Math.random, now = Date.now()) {
  const f = FOES[id], out = { mats: {}, gear: null, sure: false }
  for (const [k, p] of f.mats) if (rnd() < p) add(out.mats, k, 1)
  if (g.w.look.suit === 'c2' && rnd() < 0.25) add(out.mats, f.mats[0][0], 1)
  if (g.w.look.head === 'h_gog' && (f.elite || f.boss)) add(out.mats, 'm_shard', 2)
  for (const k in out.mats) add(g.bag, k, out.mats[k])
  if (f.gear) {
    const miss = g.w.pity[id] || 0; out.sure = miss + 1 >= pityOf(g, id)
    if (out.sure || rnd() * 100 < gearChance(g, id, now)) { const p = roll(f.gear[1][Math.floor(rnd() * f.gear[1].length)], pickRare(f.gear[2], rnd), rnd); out.gear = give(g, p, now); g.w.pity[id] = 0 } else g.w.pity[id] = miss + 1
  }
  return out
}
/** the observatory brings the guarantee one win nearer */
export const pityOf = (g, id) => Math.max(2, FOES[id].pity - (g.w.lots.obs ? 1 : 0))
export const toSure = (g, id) => Math.max(1, pityOf(g, id) - (g.w.pity[id] || 0))

/* ---------- team ---------- */
/** the team with gear and costume on; without a fighter of his own a friend's Digimon helps (it learns nothing) */
export function teamW(g, lives, prof, guestKey) {
  const own = G.teamOf(g, lives, prof)
  const dress = (u, i) => { const w = wearOf(g, u.life.id), chips = { ...(u.chips || {}) }; for (const k in w.fx) chips[k] = Math.min(2, (chips[k] || 0) + w.fx[k]); if (!i && g.w.look.suit === 'c1') chips.link = Math.max(chips.link || 0, 1); if (!i && g.w.look.suit === 'c3') chips.ward = Math.max(chips.ward || 0, 1); if (!i && g.w.look.head === 'h_star') chips.energy = Math.max(chips.energy || 0, 1); if (!i && g.w.look.suit === 'c4') chips.heal = Math.max(chips.heal || 0, 1); if (!i && g.w.look.head === 'h_ear') chips.resist = Math.max(chips.resist || 0, 1); if (!i && g.w.look.head === 'h_ice') chips.crit = Math.max(chips.crit || 0, 1); if (!i && g.w.look.suit === 'c5') chips.brk = Math.max(chips.brk || 0, 1); if (!i && g.w.look.head === 'h_wing') chips.speed = Math.max(chips.speed || 0, 1); if (!i) for (const f of [SUITS[g.w.look.suit]?.fx, HEADS[g.w.look.head]?.fx]) for (const k in f || {}) chips[k] = Math.max(chips[k] || 0, f[k]); const m = g.w.meal, e = MEALS[m?.k]?.w || {}; return { ...u, chips, wear: { hp: w.hp + (m?.k === 'hp' ? 0.08 : m?.k === 'sea' ? 0.06 : m?.k === 'hot' ? 0.05 : 0) + (e.hp || 0), atk: w.atk + (e.atk || 0) + (m?.k === 'atk' ? 0.06 : m?.k === 'hot' ? 0.05 : m?.k === 'bun' ? 0.04 : 0), def: w.def + (e.def || 0), spd: w.spd + (e.spd || 0) + (m?.k === 'sea' ? 0.02 : m?.k === 'bun' ? 0.04 : 0) } } }
  if (own.length) return own.map(dress)
  const p = prof[guestKey]
  return p ? [dress({ key: guestKey, L: [5, 11, 17, 23, 28, 31, 34, 38][partOf(g) - 1], bond: 0, training: 0, gear: 0, focus: {}, chips: {}, guest: true, life: { id: 'guest', model: p.model, confirmed: [guestKey] } }, 0)] : []
}
/** the player's own challenge, 0 to 5, open after part 1: foes 22% tougher a step, gear 20% likelier a step */
export const HEAT = (h = 0) => 1.22 ** (h || 0)
export const gearChance = (g, id, now = Date.now()) => Math.min(100, Math.round(FOES[id].gear[0] * (1 + 0.2 * (g.w.heat || 0)) * (huntOf(g, now) === id ? 1.5 : 1) * (g.w.look?.head === 'h_sail' ? 1.1 : 1)))
/** every blow of theirs can be answered by hand now, so they hit harder; without the timing they do not. Simulated: a boss is won as often as before */
export const HAND = { hp: 1.06, atk: 1.22 }
export const layerW = (g, team, prof, foes) => { const X = G.layerOf(g, team, prof), a = foes.map((f) => FOES[f].m), hot = HEAT(g.w.heat); return { ...X, hp: X.hp * a.reduce((s, m) => s + m[0], 0) / a.length * hot, atk: X.atk * a.reduce((s, m) => s + m[1], 0) / a.length * hot } }

/* ---------- story and quests ---------- */
/** the main road. at: map where the next thing is; who: person to talk to; foe: fight; need: things to bring */
export const STEPS = [
  { at: 'town', who: 'K' }, { at: 'edge', who: 'T' }, { at: 'town', lot: 'smith', need: { m_rail: 3 } }, { at: 'town', gear: 1, lot: 'smith' }, { at: 'stream', gate: 'g_bridge', need: { m_chip: 3, m_vine: 2 } },
  { at: 'village', who: 'M' }, { at: 'stream', trail: 't1' }, { at: 'fork', trail: 't2' }, { at: 'deep', foe: 'F8' }, { at: 'town', who: 'K' }, { at: 'deep', foe: 'g_deep' }, { at: 'tower', foe: 'BX' }, { at: 'town', who: 'K' },
  { at: 'dune', who: 'H' }, { at: 'port', who: 'Y' }, { at: 'port', gate: 'wheel', need: { m_drift: 3, m_salt: 2 } }, { at: 'flats', trail: 't3' }, { at: 'flats', foe: 'F14' }, { at: 'port', who: 'Y' }, { at: 'grotto', foe: 'g_grot' }, { at: 'cape', foe: 'BY' }, { at: 'port', who: 'Y' },
  { at: 'pass', who: 'L' }, { at: 'pass', trail: 't4' }, { at: 'snowst', who: 'W' }, { at: 'snowst', gate: 'stove', need: { m_coal: 3, m_wool: 2 } }, { at: 'lake', trail: 't5' }, { at: 'lake', foe: 'F22' }, { at: 'snowst', who: 'W' }, { at: 'tunnel', foe: 'g_tun' }, { at: 'peak', foe: 'BZ' }, { at: 'snowst', who: 'W' },
  { at: 'eaves', who: 'D' }, { at: 'roofs', who: 'Q' }, { at: 'roofs', gate: 'oil', need: { m_wire: 3, m_feather: 2 } }, { at: 'lines', trail: 't6' }, { at: 'lines', foe: 'F29' }, { at: 'roofs', who: 'Q' }, { at: 'tanks', foe: 'g_tank' }, { at: 'mast', foe: 'BW' }, { at: 'roofs', who: 'Q' },
  ...LANDS.flatMap((l) => l.steps), { end: true },
]
export const END = STEPS.length - 1
/** scenes that can be read again, and the step from which they are known */
export const SCENES = [{ pro: 0, s0: 1, s1: 2, w1: 2, b_smith: 3, s4: 4, bridge: 5, s5: 6, t1: 7, t2: 8, w8: 9, s9: 10, w10: 11, w11: 12, s12: 13 }, { s13: 14, s14: 15, wheel: 16, t3: 17, w17: 18, s18: 19, w19: 20, w20: 21, s21: 22 }, { s22: 23, t4: 24, s24: 25, stove: 26, t5: 27, w27: 28, s28: 29, w29: 30, w30: 31, s31: 32 }, { s32: 33, s33: 34, oil: 35, t6: 36, w36: 37, s37: 38, w38: 39, w39: 40, s40: 41 }, ...LANDS.map((l) => l.scenes)]
/** side stories. from: the main step that opens it; who gives it; kind: how it is done */
export const SIDE = {
  flags: { from: 5, at: 'village', who: 'S', kind: 'spots', goal: 3, spots: [['edge', 20, 10.4], ['stream', 24, 7.6], ['fork', 20, 13.6]], prop: 'flag', prize: { head: 'h_leaf', coins: 12 }, res: 'R7' },
  silk: { from: 6, at: 'deep', who: null, kind: 'hide', goal: 3, spots: [['fork', 26.4, 9.4], ['village', 4.6, 14.6], ['deep', 29.6, 16]], prize: { item: { k_silk: 1 } }, res: 'R3' },
  coin: { from: 5, at: 'stream', who: 'R4', kind: 'bring', need: { m_dew: 4 }, prize: { coins: 15 }, res: 'R4' },
  rock: { from: 5, at: 'cave', who: 'R6', kind: 'bring', need: { m_rail: 5 }, prize: { item: { m_dew: 3, m_shard: 6 } }, res: 'R6' },
  duel: { from: 9, at: 'fork', who: 'R5', kind: 'fight', foe: 'F10', prize: { gear: ['w_rail', 2] }, res: 'R5' },
  lunch: { from: 9, at: 'town', who: 'M', kind: 'carry', to: ['stream', 'J'], prize: { coins: 10, item: { U4: 1 } } },
  boat: { from: 4, at: 'stream', who: 'R8', kind: 'bring', need: { m_vine: 4 }, prize: { item: { m_dew: 2, U1: 1 } }, res: 'R8' },
  song: { from: 14, at: 'port', who: 'R11', kind: 'spots', goal: 3, spots: [['dune', 8.4, 17.4], ['port', 25.6, 18.6], ['flats', 14.8, 19]], prop: 'page', prize: { item: { m_shell: 4, m_shard: 6 }, coins: 12 }, res: 'R11' },
  raft2: { from: 16, at: 'flats', who: 'R12', kind: 'bring', need: { m_drift: 5 }, prize: { item: { m_salt: 4, U2: 1 } }, res: 'R12' },
  wrestle: { from: 18, at: 'cape', who: 'R13', kind: 'fight', foe: 'F18', prize: { gear: ['a_tide', 2] }, res: 'R13' },
  snowman: { from: 24, at: 'snowst', who: 'R16', kind: 'spots', goal: 3, spots: [['pass', 24.6, 6], ['lake', 28.4, 16.4], ['tunnel', 5.4, 13.4]], prop: 'snowman', prize: { coins: 14, item: { m_frost: 4, m_shard: 8 } }, res: 'R16' },
  spring: { from: 26, at: 'lake', who: 'R17', kind: 'bring', need: { m_coal: 5 }, prize: { item: { m_wool: 4, U2: 1 }, coins: 10 }, res: 'R17' },
  race: { from: 28, at: 'snowst', who: 'R18', kind: 'race', secs: 24, spots: [['snowst', 25.6, 16.6], ['snowst', 20, 18.4], ['snowst', 12.6, 18.6], ['snowst', 6, 14.6], ['snowst', 10.4, 8.2], ['snowst', 24.8, 8.4], ['snowst', 28.4, 14.8]], prize: { gear: ['c_snow', 2] }, res: 'R18' },
  strings: { from: 35, at: 'lines', who: 'R21', kind: 'bring', need: { m_ribbon: 5 }, prize: { item: { m_feather: 4, m_shard: 8 }, coins: 12 }, res: 'R21' },
  skyrace: { from: 35, at: 'eaves', who: 'R22', kind: 'race', secs: 45, spots: [['eaves', 18.4, 3.6], ['eaves', 29.4, 7.6], ['eaves', 15, 6], ['eaves', 18.4, 17], ['eaves', 7.4, 17.4]], prize: { gear: ['c_kite', 2] }, res: 'R22' },
  lamps: { from: 37, at: 'roofs', who: 'R23', kind: 'spots', goal: 3, spots: [['roofs', 31, 13], ['lines', 3, 14.9], ['eaves', 6.8, 5.6]], prop: 'paperlamp', prize: { coins: 16, item: { m_wire: 4, m_stamp: 1, U2: 1 } }, res: 'R23' },
  ...all('side'),
}
export const stepOf = (g) => STEPS[Math.min(END, g.w.step)]
/** who stands where now. Residents of the town have their own place. */
export function peopleOn(g, map, era = 1) {
  const s = g.w.step, out = [], put = (id, i) => out.push({ id, i }), q = (k) => g.w.q[k], side = (k) => s >= SIDE[k].from && q(k)?.s !== 2
  if (map === 'town') { put('K', 0); if (s >= 2) put('T', 1); if (s >= 9) put('M', 2); if (q('lunch')?.s === 2) put('J', 3); if (q('flags')?.s === 2) put('S', 4); if (s >= 22) { put('Y', 5); put('H', 6) } if (s >= 32) { put('L', 7); put('W', 8) } if (s >= 41) { put('D', 9); put('N', 10); put('Q', 11) } for (const l of LANDS) for (const [id, i, from] of l.townFolk) if (s >= from) put(id, i) }
  // the lands of the later parts say it in their data: from step to step, or as long as a side story is open; some only in one of the two times
  for (const l of LANDS) for (const [id, i, a, b, e] of l.people[map] || []) if ((e == null || e === (era ? 'now' : 'then')) && (typeof a === 'string' ? side(a) : s >= a && s < b)) put(id, i)
  if (map === 'eaves') { if (s === 32) put('D', 0); if (side('skyrace')) put('R22', 1) }
  if (map === 'roofs') { if (s >= 33 && s < 41) { put('Q', 0); put('D', 1) } if (s === 40) put('N', 2); if (side('lamps')) put('R23', 3) }
  if (map === 'lines' && side('strings')) put('R21', 0)
  if (map === 'pass' && s >= 22 && s < 24) put('L', 0)
  if (map === 'snowst') { if (s >= 24 && s < 32) { put('W', 0); put('L', 1) } if (side('snowman')) put('R16', 2); if (side('race')) put('R18', 3) }
  if (map === 'lake' && side('spring')) put('R17', 0)
  if (map === 'dune' && s === 13) put('H', 0)
  if (map === 'port') { if (s >= 14 && s < 22) { put('H', 0); put('Y', 1) } if (side('song')) put('R11', 2) }
  if (map === 'flats' && side('raft2')) put('R12', 0)
  if (map === 'cape' && side('wrestle')) put('R13', 0)
  if (map === 'edge' && s === 1) put('T', 0)
  if (map === 'village') { if (s >= 5 && s < 9) put('M', 0); if (side('flags')) put('S', 1) }
  if (map === 'stream') { if (s >= SIDE.lunch.from && q('lunch')?.s !== 2) put('J', 2); if (side('coin')) put('R4', 0); if (side('boat')) put('R8', 1) }
  if (map === 'cave' && side('rock')) put('R6', 1)
  if (map === 'fork' && side('duel')) put('R5', 0)
  return out
}
export const stepOn = (g0, to) => { const g = copy(g0); if (to > g.w.step) g.w.step = Math.min(END, to); return g }
/** what a won story fight changes: the next step and who moves in. Written with the win, the words come after */
export const AFTER = { F1: [2, 'R1', 'w1'], F8: [9, 'R2', 'w8'], g_deep: [11, null, 'w10'], BX: [12, 'R9', 'w11'], F14: [18, 'R10', 'w17'], g_grot: [20, null, 'w19'], BY: [21, 'R14', 'w20'], F22: [28, 'R15', 'w27'], g_tun: [30, null, 'w29'], BZ: [31, 'R19', 'w30'], F29: [37, 'R20', 'w36'], g_tank: [39, null, 'w38'], BW: [40, 'R24', 'w39'], ...all('after') }
export function storyWin(g0, id, now = Date.now()) { const s = AFTER[id]; if (!s) return g0; const g = stepOn(g0, s[0]); recruit(g, s[1], now); return g }
/** the last mark of a trail and the step that follows it are one deed: whoever leaves during the talk has not lost it */
export const trailOn = (g0, k, n, last) => { const g = flag(g0, `${k}_${n}`); return last && stepOf(g).trail === k ? stepOn(g, g.w.step + 1) : g }
/** pay for a way and open it, in one */
export const payOn = (g0, need, step) => { const g = handIn(g0, need); return g && g.w.step === step ? stepOn(g, step + 1) : null }
/** saves from before that stopped between the two: all marks found, or paid, and the story still waits */
export function mend(g, trails) { const s = stepOf(g), t = s.trail && trails[s.trail]; if (t && t[1].every((_, i) => g.w.done[`${s.trail}_${i}`])) return stepOn(g, g.w.step + 1); const k = { 4: 'bridge', 15: 'wheel', 25: 'stove', 34: 'oil', ...all('mend') }[g.w.step]; if (k && g.w.led?.ev?.[`need:${k}`]) { const n = stepOn(g, g.w.step + 1); if (k === 'wheel') n.w.tide = 0; return n } return null }
export const flag = (g0, k) => { const g = copy(g0); g.w.done[k] = 1; return g }
export function recruit(g, id, now = Date.now()) { if (!id || g.w.res[id]) return false; g.w.res[id] = now; if (!g.w.jobsAt) g.w.jobsAt = now; return true }
/** hand over what a step or side story asks for */
export function handIn(g0, need) { const g = copy(g0); if (!can(g, need)) return null; pay(g, need); return g }
export function prize(g, p) { const got = {}; if (p.coins) { g.coins += p.coins; got.coins = p.coins } for (const k in p.item || {}) { add(g.bag, k, p.item[k]); got[k] = p.item[k] } if (p.head && !g.w.heads.includes(p.head)) { g.w.heads.push(p.head); got[p.head] = 1 } if (p.gear) { const id = give(g, roll(p.gear[0], p.gear[1])); got.gear = id } return got }
export function sideStart(g0, k) { const g = copy(g0); if (!g.w.q[k]) g.w.q[k] = { s: 1, n: 0 }; return g }
export function sideStep(g0, k, i) { const g = copy(g0), q = g.w.q[k]; if (!q || q.s !== 1 || (q.got || []).includes(i)) return null; q.got = [...(q.got || []), i]; q.n = q.got.length; return g }
export function sideDone(g0, k) { const g = copy(g0), q = g.w.q[k], S = SIDE[k]; if (!q || q.s === 2) return null; if (S.need) { if (!can(g, S.need)) return null; pay(g, S.need) } if (S.goal && q.n < S.goal) return null; q.s = 2; const got = prize(g, S.prize); recruit(g, S.res); return { g, got } }

/* ---------- winning ---------- */
export function winW(g0, { ids, team, prof, night = false, rnd, now = Date.now() }) {
  const g = copy(g0), f = FOES[ids[0]], kind = f.boss ? 'Boss' : 'Monster', first = !g.w.kills[ids[0]], out = { ups: [], mats: {}, gear: [], coins: 0, xp: 0, first, sure: false }
  for (const id of ids) {
    const d = drops(g, id, rnd, now); for (const k in d.mats) add(out.mats, k, d.mats[k]); if (d.gear) out.gear.push(d.gear); out.sure ||= d.sure
    add(g.w.kills, id, 1); const c = (FOES[id].boss ? 12 : FOES[id].elite ? 5 : 1 + FOES[id].ch) + (g.w.look.head === 'h_cap' ? 1 : 0) + (g.w.lots.diner ? 2 : 0) + (g.w.look.head === 'h_post' && (FOES[id].boss || FOES[id].elite) ? 3 : 0); g.coins += c; out.coins += c
  }
  if (!team[0].guest) {
    const live = team.filter((u) => u.life)
    live.forEach((u, i) => {
      const id = u.life.id, a = G.levelOf(g.xp[id]).L, k = (f.elite ? 2 : 1) * (g.w.meal?.k === 'xp' ? 1.25 : 1) * (g.w.look.head === 'h_leaf' ? 1.05 : 1) * (g.w.lots.books ? 1.1 : 1), xp = Math.round(ids.length * k * G.xpFor(kind, f.ch, a, f.boss && first) * (i ? 0.6 : 1))
      add(g.xp, id, xp); if (!i) out.xp = xp; const b = G.levelOf(g.xp[id]).L; if (b > a) out.ups.push({ id, from: a, to: b })
      if (!i) g.bond[id] = Math.min(100, (g.bond[id] || 0) + (f.boss ? 3 : 1) + (g.w.look.head === 'h_bear' ? 1 : 0) + (g.w.lots.home ? 1 : 0))
    })
    out.requests = G.countRequests(g, { enemy: { kind }, team, prof })
  }
  if (g.w.meal && --g.w.meal.n <= 0) g.w.meal = null
  g.wins++; g.w.at = now
  return { g, ...out, night }
}

/* ---------- the land ---------- */
export const nodeReady = (g, key, now = Date.now()) => !(g.w.nodes[key] > now)
export function gather(g0, key, kind, rnd = Math.random, now = Date.now()) {
  if (!nodeReady(g0, key, now)) return null
  const g = copy(g0), N = NODES[kind], n = N.n[0] + Math.floor(rnd() * (N.n[1] - N.n[0] + 1)) + (g.w.look.head === 'h_lamp' ? 1 : 0)
  g.w.nodes[key] = now + REGROW * (g.w.look.head === 'h_knit' ? 0.55 : 1) * (g.w.lots.rest ? 0.7 : 1); add(g.bag, N.give, n); return { g, got: { [N.give]: n } }
}
/** chests are opened once; what is in them is fixed */
export const CHESTS = { c1: { coins: 8, item: { m_rail: 2 } }, c2: { item: { U1: 1, m_vine: 3 }, head: 'h_straw' }, c3: { gear: ['c_rail', 1], item: { m_shard: 4 } }, c4: { gear: ['c_root', 1], coins: 10 }, c5: { gear: ['w_glow', 1], head: 'h_lamp' }, c6: { gear: ['a_glow', 1], item: { m_bell: 1, m_shard: 6 } }, c53: { item: { m_rail: 4, m_shard: 4, U1: 1 } }, c54: { gear: ['w_rail', 1], item: { m_dew: 3 } }, c55: { gear: ['c_glow', 1], item: { m_shard: 8 }, coins: 10 },
  c7: { gear: ['c_tide', 1], item: { m_shell: 3 } }, c8: { head: 'h_gog', item: { m_shard: 5 } }, c9: { gear: ['a_tide', 1], coins: 12 }, c10: { gear: ['w_tide', 2], item: { m_salt: 3 } }, c11: { item: { m_cog: 2, m_shard: 8, U1: 1 }, coins: 10 },
  c12: { gear: ['c_snow', 1], item: { m_coal: 3 } }, c13: { head: 'h_ear', item: { m_wool: 3 } }, c14: { gear: ['w_snow', 2], item: { m_shard: 6 } }, c15: { gear: ['a_snow', 1], coins: 14 }, c16: { item: { m_plate: 2, m_shard: 8, U1: 1 } }, c17: { gear: ['c_ember', 1], item: { m_shard: 10 }, coins: 10 },
  c18: { gear: ['c_kite', 1], item: { m_ribbon: 3 } }, c19: { item: { m_feather: 4, m_shard: 6 }, coins: 12 }, c20: { gear: ['a_kite', 1], item: { m_wire: 2 } }, c21: { head: 'h_aero', item: { m_ribbon: 3 } }, c22: { gear: ['w_kite', 2], item: { m_shard: 6 } }, c23: { item: { m_stamp: 2, m_shard: 8, U1: 1 } }, c24: { gear: ['c_post', 1], item: { m_shard: 12 }, coins: 14 }, ...all('chests') }
export function openChest(g0, id) { const g = copy(g0); if (g.w.done[id] || !CHESTS[id]) return null; g.w.done[id] = 1; return { g, got: prize(g, CHESTS[id]) } }

/* ---------- the town ---------- */
export const LOTS = {
  smith: { th: 'ช่างตีเหล็ก', res: 'R1', cost: { m_rail: 3 }, does: 'ทำ อัปเกรด และย่อยอุปกรณ์' }, kitchen: { th: 'ครัว', res: 'R2', cost: { m_chip: 6, m_vine: 4 }, does: 'ทำอาหารก่อนออกเดินทาง' },
  tailor: { th: 'ร้านตัดชุด', res: 'R3', cost: { m_vine: 8, m_rail: 4 }, does: 'ชุดและของสวมหัวของคุณ' }, shop: { th: 'ร้านของนำโชค', res: 'R4', cost: { m_chip: 6, m_dew: 5 }, does: 'ของใหม่ทุกวัน' }, yard: { th: 'ลานฝึก', res: 'R5', cost: { m_rail: 8, m_chip: 6 }, does: 'ให้คนในเมืองฝึกระหว่างรอ' },
  stage: { th: 'เวทีริมราง', res: 'R11', cost: { m_drift: 6, m_shell: 5 }, does: 'เล่นเพลงวันละครั้ง ทั้งทีมและทั้งเมืองผูกพันขึ้น', part: 2 }, clock: { th: 'หอนาฬิกา', res: 'R14', cost: { m_cog: 4, m_salt: 4, m_rail: 6 }, does: 'ชาวเมืองหาของเร็วขึ้น และตั้งเวลาล่าได้วันละตัว', part: 2 },
  onsen: { th: 'บ่อน้ำร้อน', res: 'R17', cost: { m_coal: 5, m_wool: 4, m_rail: 6 }, does: 'แช่วันละครั้ง ทุกตัวในเมืองได้ EXP', part: 3 }, lost: { th: 'ห้องของหาย', res: 'R19', cost: { m_plate: 4, m_frost: 5, m_chip: 6 }, does: 'แลกวัสดุที่เหลือเป็นวัสดุที่ขาด', part: 3 },
  post: { th: 'ไปรษณีย์', res: 'R20', cost: { m_wire: 5, m_ribbon: 5, m_rail: 6 }, does: 'มีจดหมายถึงคุณวันละฉบับ', part: 4 }, loft: { th: 'ห้องทำว่าว', res: 'R24', cost: { m_stamp: 4, m_feather: 6, m_drift: 6 }, does: 'คุณเดินและวิ่งเร็วขึ้นทุกที่', part: 4 },
  ...all('lots'),
}
export const openLots = (g) => Object.keys(LOTS).filter((k) => (LOTS[k].part || 1) <= partOf(g))
export const lotState = (g, k) => (g.w.lots[k] ? 'open' : g.w.res[LOTS[k].res] ? 'ready' : 'ruin')
export function buildLot(g0, k) { const g = copy(g0); if (lotState(g, k) !== 'ready' || !can(g, LOTS[k].cost)) return null; pay(g, LOTS[k].cost); g.w.lots[k] = 1; g.w.done[`lot_${k}`] = 1; return g }
/** how grown the town is: old partners and people 1, wild ones who moved in 2, buildings 2 */
export const townPoints = (g) => G.residents(g).length + Object.keys(g.w.res).length * 2 + Object.keys(g.w.lots).length * 2 + (g.w.step >= 9 ? 1 : 0)
export const TOWN_LV = [0, 3, 8, 14, 20, 30, 44, 58, 74, 90, 106, 122]
export const TOWN_TH = ['ชานชาลาร้าง', 'ค่ายพักริมราง', 'หมู่บ้านชุมทาง', 'เมืองเล็ก', 'เมืองชุมทางเต็มตัว', 'เมืองสองสถานี', 'เมืองสามสถานี', 'เมืองสี่สถานี', ...LANDS.map((l) => l.town[1])]
export const townLevel = (g) => TOWN_LV.filter((n) => townPoints(g) >= n).length
/** residents gather while he is away: one round each four hours, three rounds wait at most */
export const ROUND = 4 * 3600e3
export const roundMs = (g) => (g.w.lots.clock ? 3 * 3600e3 : ROUND), roundMax = (g) => (g.w.lots.clock ? 4 : 3)
export const jobRounds = (g, now = Date.now()) => (g.w.jobsAt ? Math.max(0, Math.min(roundMax(g), Math.floor((now - g.w.jobsAt) / roundMs(g)))) : 0)
export const JOB = { R1: 'm_rail', R2: 'm_vine', R3: 'm_vine', R4: 'coins', R5: 'm_chip', R6: 'm_dew', R7: 'm_shard', R8: 'm_dew', R9: 'm_bell', R10: 'm_rail', R11: 'm_shell', R12: 'm_drift', R13: 'm_salt', R14: 'm_cog', R15: 'm_wool', R16: 'm_frost', R17: 'm_coal', R18: 'm_frost', R19: 'm_plate', R20: 'm_feather', R21: 'm_ribbon', R22: 'm_feather', R23: 'm_wire', R24: 'm_stamp', ...all('jobs') }, FIND = ['m_chip', 'm_vine', 'm_dew', 'm_rail']
export function jobGives(g, rounds) { const out = {}; for (const r in g.w.res) if (JOB[r]) add(out, JOB[r], rounds); G.residents(g).slice(0, 10).forEach((id, i) => add(out, FIND[(i + id.charCodeAt(0)) % 4], rounds)); for (const k of RARE_MAT) if (out[k]) out[k] = Math.ceil(out[k] / 3); return out }
/** what a collection brought, round by round: each round is an event of its own in the ledger, named by its start and length */
export function rounds(a, b) {
  const ms = roundMs(a), n = Math.min(roundMax(a), Math.round((b.w.jobsAt - a.w.jobsAt) / ms)), out = []; let had = {}
  for (let i = 0; i < n; i++) { const all = jobGives(a, i + 1), v = {}; for (const k in all) if (all[k] !== (had[k] || 0)) v[k === 'coins' ? k : `bag.${k}`] = all[k] - (had[k] || 0); had = all; out.push([`job:${a.w.jobsAt + i * ms}:${ms}`, v]) }
  return out
}
export function collect(g0, now = Date.now()) { const n = jobRounds(g0, now); if (!n) return null; const g = copy(g0), got = jobGives(g, n); if (!Object.keys(got).length) return null; for (const k in got) if (k === 'coins') g.coins += got[k]; else add(g.bag, k, got[k]); g.w.jobsAt = now - ((now - g.w.jobsAt) % roundMs(g)); return { g, got } }
export const MEALS = { hp: { th: 'ข้าวต้มราก', d: 'HP +8%', cost: { m_vine: 2, m_dew: 1 } }, atk: { th: 'ปิ้งย่างรางเหล็ก', d: 'ATK +6%', cost: { m_chip: 2, m_rail: 1 } }, xp: { th: 'ข้าวกล่องนักเดินทาง', d: 'EXP +25%', cost: { m_vine: 2, m_chip: 2 } }, sea: { th: 'ซุปหอยริมทะเล', d: 'HP +6% และ SPD +2%', cost: { m_shell: 2, m_salt: 1 }, part: 2 }, hot: { th: 'ช็อกโกแลตร้อน', d: 'HP +5% และ ATK +5%', cost: { m_coal: 1, m_wool: 1, m_dew: 2 }, part: 3 }, bun: { th: 'ซาลาเปาลอยฟ้า', d: 'ATK +4% และ SPD +4%', cost: { m_feather: 1, m_salt: 1, m_chip: 2 }, part: 4 }, ...all('meals') }
export function cook(g0, k) { const g = copy(g0); if (!can(g, MEALS[k].cost)) return null; pay(g, MEALS[k].cost); g.w.meal = { k, n: (g.w.look.head === 'h_straw' ? 8 : 6) + (g.w.lots.tea ? 3 : 0) }; return g }
/** the shop: four things a day, the same all day */
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
export function shopList(g, now = Date.now()) {
  const d = G.day(now), h = (n, m) => hash(`${d}:${n}`) % m, sold = g.w.shopDay?.d === d ? g.w.shopDay.sold : [], list = openGear(g).filter((b) => !['cog', 'ember', 'post', ...LANDS.map((l) => Object.keys(l.sets)[1])].includes(GEAR[b].set)), base = list[h('g', list.length)], mats = ['m_chip', 'm_vine', 'm_dew', 'm_rail', ...(partOf(g) > 1 ? ['m_drift', 'm_shell', 'm_salt'] : []), ...(partOf(g) > 2 ? ['m_coal', 'm_frost', 'm_wool'] : []), ...(partOf(g) > 3 ? ['m_ribbon', 'm_wire', 'm_feather'] : []), ...LANDS.filter((l) => partOf(g) >= l.id).flatMap((l) => Object.values(l.nodes).map((n) => n.give))]
  return [{ id: 'gear', b: base, r: h('r', 10) < 2 ? 2 : 1, c: h('r', 10) < 2 ? 45 : 20 }, { id: 'mat', item: mats[h('m', mats.length)], n: 5, c: 10 }, { id: 'care', item: ['U1', 'U2', 'U4', 'U3'][h('u', 4)], n: 1, c: 12 }, { id: 'shard', item: 'm_shard', n: 6, c: 14 }].map((x) => ({ ...x, sold: sold.includes(x.id) }))
}
export function shopBuy(g0, id, now = Date.now()) { const x = shopList(g0, now).find((y) => y.id === id); if (!x || x.sold || g0.coins < x.c) return null; const g = copy(g0), d = G.day(now); g.coins -= x.c; g.w.shopDay = { d, sold: [...(g.w.shopDay?.d === d ? g.w.shopDay.sold : []), id].sort() }; let gear = null; if (x.b) gear = give(g, roll(x.b, x.r), now); else add(g.bag, x.item, x.n); return { g, gear } }
/** training while away: 15 EXP an hour, eight hours at most */
export const yardXp = (g, now = Date.now()) => (g.w.yard ? Math.min(8, Math.floor((now - g.w.yard.at) / 3600e3)) * 15 : 0)
export function yardSend(g0, id, now = Date.now()) { const g = copy(g0); if (g.w.yard || !g.gated[id] || id === g.partner) return null; g.w.yard = { id, at: now }; return g }
export function yardTake(g0, now = Date.now()) { if (!g0.w.yard) return null; const g = copy(g0), xp = yardXp(g, now), id = g.w.yard.id; if (xp) add(g.xp, id, xp); g.w.yard = null; return { g, xp, id } }

/** the clock tower: pick one wild one a day; until midnight it leaves gear half as often again */
export const huntOf = (g, now = Date.now()) => (g.w.hunt && g.w.hunt.d === G.day(now) ? g.w.hunt.id : null)
export function setHunt(g0, id, now = Date.now()) { if (!g0.w.lots.clock || huntOf(g0, now) || !FOES[id]?.gear || !g0.w.kills[id]) return null; const g = copy(g0); g.w.hunt = { d: G.day(now), id }; return g }
/** the stage: one song a day, everyone who hears it grows a little closer */
export const sungToday = (g, now = Date.now()) => g.w.song > 0 && G.day(g.w.song) === G.day(now)
export function playSong(g0, now = Date.now()) { if (!g0.w.lots.stage || sungToday(g0, now)) return null; const g = copy(g0), who = [...new Set([g.partner, ...G.residents(g)])].filter(Boolean); for (const id of who) g.bond[id] = Math.min(100, (g.bond[id] || 0) + (id === g.partner || g.squad.includes(id) ? 2 : 1)); g.w.song = now; return { g, n: who.length } }

/** the hot spring: once a day everyone who lives in the town learns something, the partner grows a little closer */
export const SOAK_XP = 80
export const soaked = (g, now = Date.now()) => g.w.soak > 0 && G.day(g.w.soak) === G.day(now)
export function soak(g0, now = Date.now()) { if (!g0.w.lots.onsen || soaked(g0, now)) return null; const g = copy(g0), who = [...new Set([g.partner, ...G.residents(g)])].filter((id) => id && g.gated[id]); for (const id of who) add(g.xp, id, SOAK_XP); if (g.partner) g.bond[g.partner] = Math.min(100, (g.bond[g.partner] || 0) + 1); g.w.soak = now; return { g, n: who.length } }
/** the lost and found: three things that are left over for one that is missing; the rare ones count for two */
export const RARE_MAT = ['m_bell', 'm_cog', 'm_plate', 'm_stamp', ...LANDS.map((l) => l.rare)]
export const swapList = (g) => ['m_chip', 'm_vine', 'm_dew', 'm_rail', 'm_bell', 'm_drift', 'm_shell', 'm_salt', 'm_cog', ...(partOf(g) > 2 ? ['m_coal', 'm_frost', 'm_wool', 'm_plate'] : []), ...(partOf(g) > 3 ? ['m_ribbon', 'm_wire', 'm_feather', 'm_stamp'] : []), ...LANDS.filter((l) => partOf(g) >= l.id).flatMap((l) => [...Object.values(l.nodes).map((n) => n.give), l.rare])]
export const swapCost = (from, to) => (RARE_MAT.includes(from) ? (RARE_MAT.includes(to) ? 3 : 1) : RARE_MAT.includes(to) ? 6 : 3)
export function swap(g0, from, to) { if (!g0.w.lots.lost || from === to || !swapList(g0).includes(from) || !swapList(g0).includes(to)) return null; const g = copy(g0), n = swapCost(from, to); if ((g.bag[from] || 0) < n) return null; g.bag[from] -= n; add(g.bag, to, 1); return g }

/** the post office: one letter a day, with something small in it. Which words it holds is private data (pack.mail) */
export const mailed = (g, now = Date.now()) => g.w.mail > 0 && G.day(g.w.mail) === G.day(now)
export const mailNo = (n, now = Date.now()) => hash(`mail:${G.day(now)}`) % n
export function openMail(g0, now = Date.now()) {
  if (!g0.w.lots.post || mailed(g0, now)) return null
  const g = copy(g0), L = swapList(g).filter((k) => !RARE_MAT.includes(k)), got = { [L[hash(`gift:${G.day(now)}`) % L.length]]: 3, coins: 6 }
  for (const k in got) if (k === 'coins') g.coins += got[k]; else add(g.bag, k, got[k])
  g.w.mail = now; return { g, got }
}

/** the photo room: one picture of everybody a day */
export const SNAP_XP = 60
export const snapped = (g, now = Date.now()) => g.w.snap > 0 && G.day(g.w.snap) === G.day(now)
export function snap(g0, now = Date.now()) { if (!g0.w.lots.photo || snapped(g0, now)) return null; const g = copy(g0), who = [...new Set([g.partner, ...g.squad])].filter((id) => id && g.gated[id]); for (const id of who) { add(g.xp, id, SNAP_XP); g.bond[id] = Math.min(100, (g.bond[id] || 0) + 2) } g.w.snap = now; return { g, n: who.length } }

/* ---------- the machines of the later lands ---------- */
/** the levers move once the first is oiled; the watch turns time once he has it; the mirrors turn once the lens is mended */
export const leversTurn = (g) => g.w.step > 43
export const canFlip = (g) => g.w.step > 50
export const mirrorsTurn = (g) => g.w.step > 61

/* ---------- the wind ---------- */
/** he has the kite from the first talk on the roofs; the hand wheels of the fans turn once they are oiled */
export const canGlide = (g) => g.w.step > 32
export const fansTurn = (g) => g.w.step > 34

/* ---------- the tide ---------- */
export const turnTide = (g0) => { const g = copy(g0); g.w.tide = g.w.tide ? 0 : 1; return g }
/** the wheels turn only after the first one is mended */
export const wheelsWork = (g) => g.w.step > 15
export const regionOf = (map) => MAPS[map].region || 1

/* ---------- costumes ---------- */
/** auto = the outfit of the main game; c1 and c2 are made for this world */
export const SUITS = { auto: { th: 'ชุดปัจจุบัน', d: 'ชุดเดียวกับเกมหลัก' }, 1: { th: 'ผ้าฝ้าย' }, 2: { th: 'ชุดหนัง' }, 3: { th: 'นักสะสม' }, 4: { th: 'พ่อค้า' }, 5: { th: 'ขุนนาง' }, 6: { th: 'ผู้พิทักษ์' }, c1: { th: 'พนักงานรถไฟกลางคืน', d: 'Link เริ่ม +1', from: 'จบเนื้อเรื่องตอนที่ 1' }, c2: { th: 'นักสำรวจป่า', d: 'มีโอกาส 25% ได้วัสดุเพิ่ม 1 ชิ้นตอนชนะ', cost: { k_silk: 1, m_vine: 6, m_chip: 4 } }, c3: { th: 'กัปตันท่าเรือ', d: 'คู่หูเริ่มศึกด้วยโล่ 10% ของ HP', from: 'จบเนื้อเรื่องตอนที่ 2' }, c4: { th: 'นักเดินทางหิมะ', d: 'คู่หูรับการฟื้น HP +15%', from: 'จบเนื้อเรื่องตอนที่ 3' }, c5: { th: 'บุรุษไปรษณีย์ลม', d: 'คู่หูตีเกราะศัตรูแรงขึ้น 1', from: 'จบเนื้อเรื่องตอนที่ 4' }, ...all('suits') }
export const HEADS = { h_lamp: { th: 'หมวกไฟฉาย', d: 'เก็บของได้เพิ่ม 1 ชิ้น', from: 'หีบในถ้ำ' }, h_leaf: { th: 'หมวกใบไม้', d: 'EXP +5%', from: 'เรื่องของธงสัญญาณ' }, h_cap: { th: 'หมวกพนักงาน', d: 'เศษแสง +1 ทุกครั้งที่ชนะ', cost: { k_silk: 0, m_bell: 3, m_vine: 4 } }, h_phones: { th: 'หูฟังแดง', d: 'จังหวะปัดป้องกว้างขึ้น', cost: { m_dew: 6, m_rail: 6 } }, h_straw: { th: 'หมวกฟาง', d: 'อาหารอยู่นานขึ้น 2 ศึก', from: 'หีบที่ลานบ้านต้นไม้' }, h_bear: { th: 'ที่คาดหูหมี', d: 'ผูกพัน +1 ทุกครั้งที่ชนะ', from: 'ชนะบอสหอระฆัง 3 ครั้ง' }, h_sail: { th: 'หมวกกะลาสี', d: 'โอกาสได้อุปกรณ์มากขึ้น 10%', cost: { m_shell: 6, m_drift: 4 }, part: 2 }, h_gog: { th: 'แว่นดำน้ำ', d: 'ผลึกข้อมูล +2 เมื่อชนะตัวเก่งหรือบอส', from: 'หีบบนเกาะท่าเรือ' }, h_star: { th: 'ดาวทะเลติดผม', d: 'พลังงานเริ่ม +1', from: 'ชนะบอสประภาคาร 3 ครั้ง' }, h_knit: { th: 'หมวกไหมพรม', d: 'จุดเก็บของงอกใหม่เร็วขึ้นเกือบเท่าตัว', cost: { m_wool: 6, m_coal: 3 }, part: 3 }, h_ear: { th: 'ที่ปิดหูขนฟู', d: 'คู่หูติดสถานะสั้นลงครึ่งหนึ่ง', from: 'หีบที่สถานีใต้หิมะ' }, h_ice: { th: 'มงกุฎน้ำแข็ง', d: 'คู่หูคริติคอล +6%', from: 'ชนะบอสโรงรถใต้น้ำแข็ง 3 ครั้ง' }, h_post: { th: 'หมวกไปรษณีย์', d: 'เศษแสง +3 เมื่อชนะตัวเก่งหรือบอส', cost: { m_wire: 5, m_ribbon: 5 }, part: 4 }, h_aero: { th: 'แว่นนักบิน', d: 'ร่อนได้ไวขึ้นและบังคับง่ายขึ้น', from: 'หีบบนหลังคาตะวันตก' }, h_wing: { th: 'ที่คาดผมปีกนก', d: 'คู่หู SPD +4%', from: 'ชนะบอสยอดเสาสัญญาณ 3 ครั้ง' }, ...all('heads') }
export const HUES = [0, 40, 90, 160, 210, 280]
export function sew(g0, id) { const g = copy(g0), x = SUITS[id] || HEADS[id], own = SUITS[id] ? g.w.suits : g.w.heads; if (!x?.cost || own.includes(id)) return null; const c = Object.fromEntries(Object.entries(x.cost).filter(([, n]) => n)); if (!can(g, c)) return null; pay(g, c); own.push(id); return g }
export function dress(g0, part) { const g = copy(g0); g.w.look = { ...g.w.look, ...part }; g.w.at = Date.now(); return g }
/** hero sprite file prefix for the costume, given the outfit stage of the main game */
export const suitSprite = (look, stage) => { const s = look?.suit === 'auto' || !look?.suit ? stage : look.suit; return /^c\d$/.test(s) ? `hero${+s[1] + 6}` : +s > 1 ? `hero${s}` : 'hero' }
/** can this team open a closed way? */
export const skillOf = (team, prof, gate, bag) => (gate.tool && bag[gate.tool]) || team.some((u) => gate.skill?.includes(prof[u.key]?.role))
