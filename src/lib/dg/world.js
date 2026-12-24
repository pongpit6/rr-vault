/**
 * The new Digital Gate world (owner 24 Dec 2026): story steps, wild ones, gear with drops and a guarantee, crafting,
 * the growing town, costumes. Pure functions over the saved game; everything new lives in `g.w`, the old save stays as it
 * was. No names of anyone here: who F1 or R1 is, and every spoken line, is private data (pack lq/world1.json).
 * Battle formulas are still V42's (engine.js); gear is one more factor in its LifeQuest layer.
 */
import * as G from './game.js'
import { NODES, REGROW } from './maps.js'

const copy = (g) => structuredClone(g)
const add = (o, k, n) => { o[k] = (o[k] || 0) + n }
export const freshW = () => ({ v: 1, step: 0, q: {}, res: {}, done: {}, kills: {}, pity: {}, gear: {}, gone: {}, eq: {}, lots: {}, look: { suit: 'auto', head: null, hue: 0 }, suits: [], heads: [], jobsAt: 0, yard: null, meal: null, shopDay: null, nodes: {}, wait: false, seen: {} })
export const normW = (g) => { const n = { ...G.norm(g) }; n.w = { ...freshW(), ...(n.w || {}) }; return n }
/** two devices: the further story, everything owned on either side, nothing broken down comes back */
export function mergeW(a, b) {
  const g = G.merge(a, b); a = normW(a).w; b = normW(b).w
  const max = (x, y) => { const o = { ...x }; for (const k in y) o[k] = Math.max(o[k] || 0, y[k]); return o }, uni = (x, y) => [...new Set([...x, ...y])], late = (b.at || 0) >= (a.at || 0) ? b : a
  const w = { ...a, ...b, step: Math.max(a.step, b.step), res: { ...b.res, ...a.res }, done: max(a.done, b.done), kills: max(a.kills, b.kills), pity: { ...a.pity, ...late.pity }, seen: max(a.seen, b.seen), nodes: max(a.nodes, b.nodes), gone: { ...a.gone, ...b.gone }, gear: { ...a.gear }, eq: { ...a.eq, ...b.eq, ...late.eq }, lots: max(a.lots, b.lots), suits: uni(a.suits, b.suits), heads: uni(a.heads, b.heads), look: late.look, meal: late.meal, yard: late.yard, wait: late.wait, jobsAt: Math.max(a.jobsAt, b.jobsAt), q: { ...a.q } }
  for (const k in b.q) { const x = a.q[k], y = b.q[k]; w.q[k] = !x || y.s > x.s || (y.s === x.s && y.n >= x.n) ? y : x }
  for (const k in b.gear) { const x = w.gear[k], y = b.gear[k]; w.gear[k] = !x || y.u >= x.u ? y : x }
  for (const k in w.gone) delete w.gear[k]
  g.w = w; return g
}

/* ---------- things ---------- */
/** icons in public/sprites/dw_icons.png, 8 a row */
export const ICONS = ['w_root', 'a_root', 'c_root', 'w_rail', 'a_rail', 'c_rail', 'w_bell', 'a_bell', 'c_bell', 'w_glow', 'a_glow', 'c_glow', 'm_chip', 'm_vine', 'm_dew', 'm_rail', 'm_bell', 'm_shard', 'h_lamp', 'h_leaf', 'h_cap', 'h_phones', 'h_straw', 'h_bear', 'k_ticket', 'k_lunch', 'k_pick', 'k_raft', 'k_key', 'k_map', 'k_silk', 'k_heart']
export const THINGS = {
  m_chip: ['ไม้เรืองแสง', 'จากตอไม้เรืองแสง'], m_vine: ['ใยเถาวัลย์', 'จากกอเถาวัลย์'], m_dew: ['หินน้ำค้าง', 'จากก้อนหินน้ำค้าง'], m_rail: ['ตะปูราง', 'จากกองเศษราง'], m_bell: ['เศษระฆัง', 'จากบอสหอระฆังและตัวเฝ้าทางในป่าลึก'], m_shard: ['ผลึกข้อมูล', 'จากการย่อยอุปกรณ์และหีบ'],
  k_ticket: ['ตั๋วสองใบ', 'ของในเรื่อง'], k_lunch: ['ข้าวกล่อง', 'ของในเรื่อง'], k_pick: ['พลั่วช่างราง', 'ทุบหินขวางทางได้เอง'], k_silk: ['หลอดไหมเงิน', 'ใช้ตัดชุด'], k_heart: ['หัวใจผลึก', 'ของในเรื่อง'], k_map: ['แผนที่เก่า', 'เห็นหีบที่ยังไม่เปิด'],
}
export const thingName = (id, items = {}) => THINGS[id]?.[0] || GEAR[id]?.th || HEADS[id]?.th || items[id]?.name || (id === 'coins' ? 'เศษแสง' : id)
export const RARE = [['ธรรมดา', '#cbd5e1'], ['ดี', '#4ade80'], ['หายาก', '#60a5fa'], ['ตำนาน', '#fbbf24']]
export const SLOTS = { w: 'อาวุธ', a: 'เกราะ', c: 'เครื่องราง' }
export const SETS = {
  root: { th: 'รากไม้', two: ['HP +6%', { hp: 0.06 }], three: ['การรักษาแรงขึ้น 15%', { fx: { heal: 1 } }], mat: 'm_chip', mat2: 'm_vine' },
  rail: { th: 'รางเหล็ก', two: ['ATK +6%', { atk: 0.06 }], three: ['ตีเกราะศัตรูแรงขึ้น 1', { fx: { brk: 1 } }], mat: 'm_rail', mat2: 'm_chip' },
  bell: { th: 'ระฆัง', two: ['SPD +4%', { spd: 0.04 }], three: ['Link เริ่ม +1 และรอดจากท่าปิดฉาก 1 ครั้ง', { fx: { link: 1, last: 1 } }], mat: 'm_bell', mat2: 'm_rail' },
  glow: { th: 'หิ่งห้อย', two: ['คริติคอล +6%', { fx: { crit: 1 } }], three: ['พลังงานเริ่ม +1 และติดสถานะง่ายขึ้น', { fx: { energy: 1, status: 1 } }], mat: 'm_dew', mat2: 'm_vine' },
}
const P = (hp, atk, def, spd) => ({ hp, atk, def, spd })
export const GEAR = {
  w_root: { th: 'กรงเล็บราก', set: 'root', base: P(0.01, 0.04, 0, 0) }, a_root: { th: 'เกราะใบไม้', set: 'root', base: P(0.05, 0, 0.03, 0) }, c_root: { th: 'สร้อยลูกโอ๊ก', set: 'root', base: P(0.03, 0, 0, 0.015) },
  w_rail: { th: 'ตะปูรางยักษ์', set: 'rail', base: P(0, 0.05, 0, 0) }, a_rail: { th: 'เกราะหมุดเหล็ก', set: 'rail', base: P(0.02, 0, 0.06, 0) }, c_rail: { th: 'ที่ตอกตั๋ว', set: 'rail', base: P(0, 0.02, 0, 0.015) },
  w_bell: { th: 'ค้อนระฆัง', set: 'bell', base: P(0, 0.055, 0, 0.005) }, a_bell: { th: 'เกราะทรงระฆัง', set: 'bell', base: P(0.04, 0, 0.05, 0) }, c_bell: { th: 'กระดิ่งทอง', set: 'bell', base: P(0.02, 0.01, 0, 0.02) },
  w_glow: { th: 'กรงเล็บหิ่งห้อย', set: 'glow', base: P(0, 0.045, 0, 0.01) }, a_glow: { th: 'ผ้าคลุมราตรี', set: 'glow', base: P(0.03, 0, 0.035, 0.01) }, c_glow: { th: 'ตะเกียงหิ่งห้อย', set: 'glow', base: P(0, 0.02, 0, 0.02) },
}
export const slotOf = (b) => b[0]
const RATE = [1, 1.6, 2.3, 3.2] // by rarity
export const maxUp = (r) => 3 + r * 2
/** one line of luck on every piece: which stat, and how good the roll was (60% to 100% of the best) */
const LUCK = [['hp', 0.03], ['atk', 0.025], ['def', 0.03], ['spd', 0.012]]
export const statOf = (p) => { const b = GEAR[p.b].base, k = RATE[p.r] * (1 + 0.1 * p.u), o = {}; for (const s in b) if (b[s]) o[s] = b[s] * k; if (p.s) o[p.s[0]] = (o[p.s[0]] || 0) + p.s[1] * (1 + 0.05 * p.u); return o }
export const STAT_TH = { hp: 'HP', atk: 'ATK', def: 'DEF', spd: 'SPD' }
export const statText = (o) => Object.entries(o).filter(([k, v]) => STAT_TH[k] && v).map(([k, v]) => `${STAT_TH[k]} +${(v * 100).toFixed(1).replace(/\.0$/, '')}%`).join(' · ')
export function roll(b, r, rnd = Math.random) { const [k, v] = LUCK[Math.floor(rnd() * LUCK.length)]; return { b, r, u: 0, s: [k, +(v * RATE[r] * (0.6 + 0.4 * rnd())).toFixed(4)] } }
export const pickRare = (odds, rnd = Math.random) => { let x = rnd() * odds.reduce((a, c) => a + c, 0); for (let i = 0; i < odds.length; i++) { x -= odds[i]; if (x < 0) return i } return 0 }
let uid = 0
const newId = (now) => `${now.toString(36)}${(uid++ % 1296).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`
export const give = (g, p, now = Date.now()) => { const id = newId(now); g.w.gear[id] = { ...p, t: now }; return id }
/** everything a Digimon wears, added up for the engine: { hp, atk, def, spd, fx } */
export function wearOf(g, life) {
  const e = g.w?.eq?.[life] || {}, on = Object.values(e).map((id) => g.w.gear[id]).filter(Boolean), out = { hp: 0, atk: 0, def: 0, spd: 0, fx: {}, n: on.length, sets: [] }, count = {}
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
export const forgeCost = (b, fine) => { const S = SETS[GEAR[b].set]; return { [S.mat]: 4, [S.mat2]: 2, ...(fine ? { m_shard: 10 } : {}) } }
export function forge(g0, b, fine, rnd = Math.random, now = Date.now()) { const g = copy(g0), c = forgeCost(b, fine); if (!can(g, c)) return null; pay(g, c); const r = pickRare(fine ? [0, 78, 20, 2] : FORGE_ODDS, rnd), id = give(g, roll(b, r, rnd), now); return { g, id } }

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
}
/** rows for the engine; key and words come from the private pack */
export const castOf = (pack) => Object.entries(FOES).filter(([id]) => pack.foes[id]).map(([id, f]) => ({ id, kind: f.boss ? 'Boss' : 'Monster', area: `C0${f.ch}A`, key: pack.foes[id].key, name: pack.foes[id].name, sha256: pack.foes[id].sha256, pattern: f.pat || 'M1', effect: 'delay', tell: pack.foes[id].tell || '', intro: pack.foes[id].intro || '' }))
/** won: what the foe leaves. The guarantee counts wins without gear, foe by foe. */
export function drops(g, id, rnd = Math.random, now = Date.now()) {
  const f = FOES[id], out = { mats: {}, gear: null, sure: false }
  for (const [k, p] of f.mats) if (rnd() < p) add(out.mats, k, 1)
  if (g.w.look.suit === 'c2' && rnd() < 0.25) add(out.mats, f.mats[0][0], 1)
  for (const k in out.mats) add(g.bag, k, out.mats[k])
  if (f.gear) {
    const miss = g.w.pity[id] || 0; out.sure = miss + 1 >= f.pity
    if (out.sure || rnd() * 100 < gearChance(g, id)) { const p = roll(f.gear[1][Math.floor(rnd() * f.gear[1].length)], pickRare(f.gear[2], rnd), rnd); out.gear = give(g, p, now); g.w.pity[id] = 0 } else g.w.pity[id] = miss + 1
  }
  return out
}
export const toSure = (g, id) => FOES[id].pity - (g.w.pity[id] || 0)

/* ---------- team ---------- */
/** the team with gear and costume on; without a fighter of his own a friend's Digimon helps (it learns nothing) */
export function teamW(g, lives, prof, guestKey) {
  const own = G.teamOf(g, lives, prof)
  const dress = (u, i) => { const w = wearOf(g, u.life.id), chips = { ...(u.chips || {}) }; for (const k in w.fx) chips[k] = Math.min(2, (chips[k] || 0) + w.fx[k]); if (!i && g.w.look.suit === 'c1') chips.link = Math.max(chips.link || 0, 1); const m = g.w.meal; return { ...u, chips, wear: { hp: w.hp + (m?.k === 'hp' ? 0.08 : 0), atk: w.atk + (m?.k === 'atk' ? 0.06 : 0), def: w.def, spd: w.spd } } }
  if (own.length) return own.map(dress)
  const p = prof[guestKey]
  return p ? [dress({ key: guestKey, L: 5, bond: 0, training: 0, gear: 0, focus: {}, chips: {}, guest: true, life: { id: 'guest', model: p.model, confirmed: [guestKey] } }, 0)] : []
}
/** the player's own challenge, 0 to 5, open after part 1: foes 22% tougher a step, gear 20% likelier a step */
export const HEAT = (h = 0) => 1.22 ** (h || 0)
export const gearChance = (g, id) => Math.min(100, Math.round(FOES[id].gear[0] * (1 + 0.2 * (g.w.heat || 0))))
export const layerW = (g, team, prof, foes) => { const X = G.layerOf(g, team, prof), a = foes.map((f) => FOES[f].m), hot = HEAT(g.w.heat); return { ...X, hp: X.hp * a.reduce((s, m) => s + m[0], 0) / a.length * hot, atk: X.atk * a.reduce((s, m) => s + m[1], 0) / a.length * hot } }

/* ---------- story and quests ---------- */
/** the main road. at: map where the next thing is; who: person to talk to; foe: fight; need: things to bring */
export const STEPS = [
  { at: 'town', who: 'K' }, { at: 'edge', who: 'T' }, { at: 'town', lot: 'smith', need: { m_rail: 3 } }, { at: 'town', gear: 1, lot: 'smith' }, { at: 'stream', gate: 'g_bridge', need: { m_chip: 3, m_vine: 2 } },
  { at: 'village', who: 'M' }, { at: 'stream', trail: 't1' }, { at: 'fork', trail: 't2' }, { at: 'deep', foe: 'F8' }, { at: 'town', who: 'K' }, { at: 'deep', foe: 'g_deep' }, { at: 'tower', foe: 'BX' }, { at: 'town', who: 'K' }, { end: true },
]
export const END = STEPS.length - 1
/** side stories. from: the main step that opens it; who gives it; kind: how it is done */
export const SIDE = {
  flags: { from: 5, at: 'village', who: 'S', kind: 'spots', goal: 3, spots: [['edge', 20, 10.4], ['stream', 24, 7.6], ['fork', 20, 13.6]], prop: 'flag', prize: { head: 'h_leaf', coins: 12 }, res: 'R7' },
  silk: { from: 6, at: 'deep', who: null, kind: 'hide', goal: 3, spots: [['fork', 26.4, 9.4], ['village', 4.6, 14.6], ['deep', 29.6, 16]], prize: { item: { k_silk: 1 } }, res: 'R3' },
  coin: { from: 5, at: 'stream', who: 'R4', kind: 'bring', need: { m_dew: 4 }, prize: { coins: 15 }, res: 'R4' },
  rock: { from: 5, at: 'cave', who: 'R6', kind: 'bring', need: { m_rail: 5 }, prize: { item: { m_dew: 3, m_shard: 6 } }, res: 'R6' },
  duel: { from: 9, at: 'fork', who: 'R5', kind: 'fight', foe: 'F10', prize: { gear: ['w_rail', 2] }, res: 'R5' },
  lunch: { from: 9, at: 'town', who: 'M', kind: 'carry', to: ['stream', 'J'], prize: { coins: 10, item: { U4: 1 } } },
  boat: { from: 4, at: 'stream', who: 'R8', kind: 'bring', need: { m_vine: 4 }, prize: { item: { m_dew: 2, U1: 1 } }, res: 'R8' },
}
export const stepOf = (g) => STEPS[Math.min(END, g.w.step)]
/** who stands where now. Residents of the town have their own place. */
export function peopleOn(g, map) {
  const s = g.w.step, out = [], put = (id, i) => out.push({ id, i }), q = (k) => g.w.q[k], side = (k) => s >= SIDE[k].from && q(k)?.s !== 2
  if (map === 'town') { put('K', 0); if (s >= 2) put('T', 1); if (s >= 9) put('M', 2); if (q('lunch')?.s === 2) put('J', 3); if (q('flags')?.s === 2) put('S', 4) }
  if (map === 'edge' && s === 1) put('T', 0)
  if (map === 'village') { if (s >= 5 && s < 9) put('M', 0); if (side('flags')) put('S', 1) }
  if (map === 'stream') { if (s >= SIDE.lunch.from && q('lunch')?.s !== 2) put('J', 2); if (side('coin')) put('R4', 0); if (side('boat')) put('R8', 1) }
  if (map === 'cave' && side('rock')) put('R6', 1)
  if (map === 'fork' && side('duel')) put('R5', 0)
  return out
}
export const stepOn = (g0, to) => { const g = copy(g0); if (to > g.w.step) g.w.step = Math.min(END, to); return g }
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
    add(g.w.kills, id, 1); const c = (FOES[id].boss ? 12 : FOES[id].elite ? 5 : 1 + FOES[id].ch) + (g.w.look.head === 'h_cap' ? 1 : 0); g.coins += c; out.coins += c
  }
  if (!team[0].guest) {
    const live = team.filter((u) => u.life)
    live.forEach((u, i) => {
      const id = u.life.id, a = G.levelOf(g.xp[id]).L, k = (f.elite ? 2 : 1) * (g.w.meal?.k === 'xp' ? 1.25 : 1) * (g.w.look.head === 'h_leaf' ? 1.05 : 1), xp = Math.round(ids.length * k * G.xpFor(kind, f.ch, a, f.boss && first) * (i ? 0.6 : 1))
      add(g.xp, id, xp); if (!i) out.xp = xp; const b = G.levelOf(g.xp[id]).L; if (b > a) out.ups.push({ id, from: a, to: b })
      if (!i) g.bond[id] = Math.min(100, (g.bond[id] || 0) + (f.boss ? 3 : 1) + (g.w.look.head === 'h_bear' ? 1 : 0))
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
  g.w.nodes[key] = now + REGROW; add(g.bag, N.give, n); return { g, got: { [N.give]: n } }
}
/** chests are opened once; what is in them is fixed */
export const CHESTS = { c1: { coins: 8, item: { m_rail: 2 } }, c2: { item: { U1: 1, m_vine: 3 }, head: 'h_straw' }, c3: { gear: ['c_rail', 1], item: { m_shard: 4 } }, c4: { gear: ['c_root', 1], coins: 10 }, c5: { gear: ['w_glow', 1], head: 'h_lamp' }, c6: { gear: ['a_glow', 1], item: { m_bell: 1, m_shard: 6 } } }
export function openChest(g0, id) { const g = copy(g0); if (g.w.done[id] || !CHESTS[id]) return null; g.w.done[id] = 1; return { g, got: prize(g, CHESTS[id]) } }

/* ---------- the town ---------- */
export const LOTS = {
  smith: { th: 'ช่างตีเหล็ก', res: 'R1', cost: { m_rail: 3 }, does: 'ทำ อัปเกรด และย่อยอุปกรณ์' }, kitchen: { th: 'ครัว', res: 'R2', cost: { m_chip: 6, m_vine: 4 }, does: 'ทำอาหารก่อนออกเดินทาง' },
  tailor: { th: 'ร้านตัดชุด', res: 'R3', cost: { m_vine: 8, m_rail: 4 }, does: 'ชุดและของสวมหัวของคุณ' }, shop: { th: 'ร้านของนำโชค', res: 'R4', cost: { m_chip: 6, m_dew: 5 }, does: 'ของใหม่ทุกวัน' }, yard: { th: 'ลานฝึก', res: 'R5', cost: { m_rail: 8, m_chip: 6 }, does: 'ให้คนในเมืองฝึกระหว่างรอ' },
}
export const lotState = (g, k) => (g.w.lots[k] ? 'open' : g.w.res[LOTS[k].res] ? 'ready' : 'ruin')
export function buildLot(g0, k) { const g = copy(g0); if (lotState(g, k) !== 'ready' || !can(g, LOTS[k].cost)) return null; pay(g, LOTS[k].cost); g.w.lots[k] = 1; g.w.done[`lot_${k}`] = 1; return g }
/** how grown the town is: old partners and people 1, wild ones who moved in 2, buildings 2 */
export const townPoints = (g) => G.residents(g).length + Object.keys(g.w.res).length * 2 + Object.keys(g.w.lots).length * 2 + (g.w.step >= 9 ? 1 : 0)
export const TOWN_LV = [0, 3, 8, 14, 20]
export const TOWN_TH = ['ชานชาลาร้าง', 'ค่ายพักริมราง', 'หมู่บ้านชุมทาง', 'เมืองเล็ก', 'เมืองชุมทางเต็มตัว']
export const townLevel = (g) => TOWN_LV.filter((n) => townPoints(g) >= n).length
/** residents gather while he is away: one round each four hours, three rounds wait at most */
export const ROUND = 4 * 3600e3
export const jobRounds = (g, now = Date.now()) => (g.w.jobsAt ? Math.max(0, Math.min(3, Math.floor((now - g.w.jobsAt) / ROUND))) : 0)
const JOB = { R1: 'm_rail', R2: 'm_vine', R3: 'm_vine', R4: 'coins', R5: 'm_chip', R6: 'm_dew', R7: 'm_shard', R8: 'm_dew', R9: 'm_bell' }, FIND = ['m_chip', 'm_vine', 'm_dew', 'm_rail']
export function jobGives(g, rounds) { const out = {}; for (const r in g.w.res) if (JOB[r]) add(out, JOB[r], rounds); G.residents(g).slice(0, 10).forEach((id, i) => add(out, FIND[(i + id.charCodeAt(0)) % 4], rounds)); if (out.m_bell) out.m_bell = Math.ceil(out.m_bell / 3); return out }
export function collect(g0, now = Date.now()) { const n = jobRounds(g0, now); if (!n) return null; const g = copy(g0), got = jobGives(g, n); if (!Object.keys(got).length) return null; for (const k in got) if (k === 'coins') g.coins += got[k]; else add(g.bag, k, got[k]); g.w.jobsAt = now - ((now - g.w.jobsAt) % ROUND); return { g, got } }
export const MEALS = { hp: { th: 'ข้าวต้มราก', d: 'HP +8%', cost: { m_vine: 2, m_dew: 1 } }, atk: { th: 'ปิ้งย่างรางเหล็ก', d: 'ATK +6%', cost: { m_chip: 2, m_rail: 1 } }, xp: { th: 'ข้าวกล่องนักเดินทาง', d: 'EXP +25%', cost: { m_vine: 2, m_chip: 2 } } }
export function cook(g0, k) { const g = copy(g0); if (!can(g, MEALS[k].cost)) return null; pay(g, MEALS[k].cost); g.w.meal = { k, n: g.w.look.head === 'h_straw' ? 8 : 6 }; return g }
/** the shop: four things a day, the same all day */
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
export function shopList(g, now = Date.now()) {
  const d = G.day(now), h = (n, m) => hash(`${d}:${n}`) % m, sold = g.w.shopDay?.d === d ? g.w.shopDay.sold : [], base = Object.keys(GEAR)[h('g', 12)]
  return [{ id: 'gear', b: base, r: h('r', 10) < 2 ? 2 : 1, c: h('r', 10) < 2 ? 45 : 20 }, { id: 'mat', item: ['m_chip', 'm_vine', 'm_dew', 'm_rail'][h('m', 4)], n: 5, c: 10 }, { id: 'care', item: ['U1', 'U2', 'U4', 'U3'][h('u', 4)], n: 1, c: 12 }, { id: 'shard', item: 'm_shard', n: 6, c: 14 }].map((x) => ({ ...x, sold: sold.includes(x.id) }))
}
export function shopBuy(g0, id, now = Date.now()) { const x = shopList(g0, now).find((y) => y.id === id); if (!x || x.sold || g0.coins < x.c) return null; const g = copy(g0), d = G.day(now); g.coins -= x.c; g.w.shopDay = { d, sold: [...(g.w.shopDay?.d === d ? g.w.shopDay.sold : []), id] }; let gear = null; if (x.b) gear = give(g, roll(x.b, x.r), now); else add(g.bag, x.item, x.n); return { g, gear } }
/** training while away: 15 EXP an hour, eight hours at most */
export const yardXp = (g, now = Date.now()) => (g.w.yard ? Math.min(8, Math.floor((now - g.w.yard.at) / 3600e3)) * 15 : 0)
export function yardSend(g0, id, now = Date.now()) { const g = copy(g0); if (g.w.yard || !g.gated[id] || id === g.partner) return null; g.w.yard = { id, at: now }; return g }
export function yardTake(g0, now = Date.now()) { if (!g0.w.yard) return null; const g = copy(g0), xp = yardXp(g, now), id = g.w.yard.id; if (xp) add(g.xp, id, xp); g.w.yard = null; return { g, xp, id } }

/* ---------- costumes ---------- */
/** auto = the outfit of the main game; c1 and c2 are made for this world */
export const SUITS = { auto: { th: 'ชุดปัจจุบัน', d: 'ชุดเดียวกับเกมหลัก' }, 1: { th: 'ผ้าฝ้าย' }, 2: { th: 'ชุดหนัง' }, 3: { th: 'นักสะสม' }, 4: { th: 'พ่อค้า' }, 5: { th: 'ขุนนาง' }, 6: { th: 'ผู้พิทักษ์' }, c1: { th: 'พนักงานรถไฟกลางคืน', d: 'Link เริ่ม +1', from: 'จบเนื้อเรื่องตอนที่ 1' }, c2: { th: 'นักสำรวจป่า', d: 'มีโอกาส 25% ได้วัสดุเพิ่ม 1 ชิ้นตอนชนะ', cost: { k_silk: 1, m_vine: 6, m_chip: 4 } } }
export const HEADS = { h_lamp: { th: 'หมวกไฟฉาย', d: 'เก็บของได้เพิ่ม 1 ชิ้น', from: 'หีบในถ้ำ' }, h_leaf: { th: 'หมวกใบไม้', d: 'EXP +5%', from: 'เรื่องของธงสัญญาณ' }, h_cap: { th: 'หมวกพนักงาน', d: 'เศษแสง +1 ทุกครั้งที่ชนะ', cost: { k_silk: 0, m_bell: 3, m_vine: 4 } }, h_phones: { th: 'หูฟังแดง', d: 'จังหวะปัดป้องกว้างขึ้น', cost: { m_dew: 6, m_rail: 6 } }, h_straw: { th: 'หมวกฟาง', d: 'อาหารอยู่นานขึ้น 2 ศึก', from: 'หีบที่ลานบ้านต้นไม้' }, h_bear: { th: 'ที่คาดหูหมี', d: 'ผูกพัน +1 ทุกครั้งที่ชนะ', from: 'ชนะบอสหอระฆัง 3 ครั้ง' } }
export const HUES = [0, 40, 90, 160, 210, 280]
export function sew(g0, id) { const g = copy(g0), x = SUITS[id] || HEADS[id], own = SUITS[id] ? g.w.suits : g.w.heads; if (!x?.cost || own.includes(id)) return null; const c = Object.fromEntries(Object.entries(x.cost).filter(([, n]) => n)); if (!can(g, c)) return null; pay(g, c); own.push(id); return g }
export function dress(g0, part) { const g = copy(g0); g.w.look = { ...g.w.look, ...part }; g.w.at = Date.now(); return g }
/** hero sprite file prefix for the costume, given the outfit stage of the main game */
export const suitSprite = (look, stage) => { const s = look?.suit === 'auto' || !look?.suit ? stage : look.suit; return s === 'c1' ? 'hero7' : s === 'c2' ? 'hero8' : +s > 1 ? `hero${s}` : 'hero' }
/** can this team open a closed way? */
export const skillOf = (team, prof, gate, bag) => (gate.tool && bag[gate.tool]) || team.some((u) => gate.skill?.includes(prof[u.key]?.role))
