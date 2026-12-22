/**
 * Merchant Tycoon V3 (spec §13 + appendix §11). Pure: no React, no store, no Math.random.
 * One negotiation a Bangkok day (3 buyers from 12 profiles) and, from merchant Lv10, one shop settlement a day
 * (slots 3→6, at most 20 pieces). Prices are frozen from the canonical bag quote B; every extra above the normal
 * route draws on a shared 100 FIAT/week premium budget, and one sale never pays more than 1.15× the normal route.
 */
import { hash, shuffle, clamp } from './core'
import { value } from './progress'

const U = (s) => hash(s) / 4294967296
export const PREMIUM_WEEK = 100, SHOP_QTY = 20
export const BUYERS = {
  adventurer: { th: 'นักผจญภัย', sprite: 'hero', b: 0.95, p: 3, cap: 8, aff: 'discount' },
  collector: { th: 'นักสะสม', sprite: 'npc_teacher', b: 1.12, p: 2, cap: 3, aff: 'quality' },
  wholesaler: { th: 'พ่อค้าส่ง', sprite: 'npc_merchant', b: 1.02, p: 3, cap: 10, aff: 'bundle' },
  noble: { th: 'ขุนนาง', sprite: 'npc_banker', b: 1.15, p: 2, cap: 5, aff: 'quality' },
  artisan: { th: 'ช่างฝีมือ', sprite: 'npc_smith', b: 1.05, p: 3, cap: 6, aff: 'bundle' },
  hunter: { th: 'นายพราน', sprite: 'ranger', b: 1.03, p: 2, cap: 6, aff: 'discount' },
  alchemist: { th: 'นักเล่นแร่แปรธาตุ', sprite: 'npc_alchemist', b: 1.08, p: 3, cap: 4, aff: 'quality' },
  guard: { th: 'ทหารยาม', sprite: 'npc_guard', b: 0.98, p: 3, cap: 8, aff: 'bundle' },
  traveler: { th: 'นักเดินทาง', sprite: 'npc_bard', b: 1.0, p: 2, cap: 5, aff: 'discount' },
  curator: { th: 'ภัณฑารักษ์', sprite: 'npc_guild', b: 1.12, p: 2, cap: 2, aff: 'quality' },
  innkeeper: { th: 'เจ้าของโรงเตี๊ยม', sprite: 'npc_baker', b: 1.02, p: 3, cap: 10, aff: 'bundle' },
  agent: { th: 'ตัวแทนกิลด์', sprite: 'npc_shopgirl', b: 1.06, p: 3, cap: 7, aff: 'bundle' },
}
export const BUYER_IDS = Object.keys(BUYERS)
export const AFF_TH = { discount: 'ชอบของถูก', quality: 'สนใจคุณภาพ', bundle: 'ชอบซื้อยกชุด' }
export const TAGS = ['normal', 'elite', 'boss'], TAG_TH = { normal: 'ถ้วยรางวัลทั่วไป', elite: 'ถ้วยรางวัลอีลิต', boss: 'ถ้วยรางวัลบอส' }
export const SCENARIOS = {
  high: { th: 'ตลาดคึกคัก', icon: '📈', what: 'ความต้องการตามปกติ: สูง 1.10 · กลาง 1.00 · ต่ำ 0.90' },
  oversupply: { th: 'ของล้นตลาด', icon: '📦', what: 'หมวดหนึ่งราคาตกเหลือ 0.85' },
  festival: { th: 'เทศกาล', icon: '🎉', what: 'ร้านขายออกง่ายขึ้น +10%' },
  expedition: { th: 'ฤดูออกสำรวจ', icon: '🧭', what: 'ถ้วยรางวัลทั่วไปเป็นที่ต้องการ' },
  collector: { th: 'งานนักสะสม', icon: '🏺', what: 'ถ้วยรางวัลอีลิตและบอสเป็นที่ต้องการ' },
  quiet: { th: 'ตลาดเงียบ', icon: '🌙', what: 'ราคาพรีเมียมขายออกยากขึ้น −10%' },
}
export const MODES = { quick: { th: 'ขายเร็ว', f: 0.95, pct: 95, fill: [1, 1, 1] }, fair: { th: 'ราคายุติธรรม', f: 1.05, pct: 105, fill: [1, 0.85, 0.65] }, premium: { th: 'ราคาพรีเมียม', f: 1.15, pct: 115, fill: [0.85, 0.6, 0.35] } }
/** V2: price per unit with an integer rate (95/105/115 per 100); B may carry decimals, so scale before dividing */
export const unitPrice = (B, pct) => Math.max(1, Math.floor((Math.round(B * 100) * pct) / 10000))

/** the day's market: scenario, demand per tag, shop fill bonus, the 3 buyers and the tag each wants */
export function marketOf(day) {
  const sc = Object.keys(SCENARIOS)[hash(`mk:sc:${day}`) % 6]
  const perm = shuffle(TAGS, `mk:tags:${day}`), lvl = { [perm[0]]: 1.1, [perm[1]]: 1.0, [perm[2]]: 0.9 }
  if (sc === 'oversupply') lvl[perm[2]] = 0.85
  if (sc === 'expedition') { lvl.normal = 1.1; const o = perm.filter((t) => t !== 'normal'); lvl[o[0]] = 1.0; lvl[o[1]] = 0.9 }
  if (sc === 'collector') { lvl.elite = 1.1; lvl.boss = 1.1; lvl.normal = 0.9 }
  const buyers = shuffle(BUYER_IDS, `mk:buyers:${day}`).slice(0, 3).map((id) => ({ id, tag: TAGS[hash(`mk:want:${day}:${id}`) % 3] }))
  return { day, scenario: sc, demand: lvl, fillBonus: sc === 'festival' ? 0.1 : 0, premiumFill: sc === 'quiet' ? -0.1 : 0, buyers }
}
export const levelOfDemand = (d) => (d >= 1.1 ? 0 : d >= 1 ? 1 : 2) // index into the fill table (high / normal / low)

export function paramsOf(tr = {}) {
  const r = (k) => tr[k] || 0
  return { rounds: Math.floor(value(3, 5, r('negotiation'))), trust: Math.floor(value(0, 2, r('trust'))), rangeStep: r('market') >= 2 ? 0.025 : 0.05, exact: r('market') >= 5,
    slots: 3 + (r('shop') >= 2 ? 1 : 0) + (r('shop') >= 4 ? 1 : 0) + (r('shop') >= 5 ? 1 : 0), assistant: r('assistant'), relNeed: r('relationships') >= 5 ? 6 : r('relationships') >= 2 ? 8 : 10 }
}
/** relationship rank with a buyer from successful sales (rank 3 gives +1 patience) */
export const relRank = (n = 0, need = 10) => (n >= need ? 3 : n >= Math.ceil(need * 0.7) ? 2 : n >= Math.ceil(need * 0.3) ? 1 : 0)

/* ---------------- negotiation (§11.2) ---------------- */
/** lines (multi-item, up to 3 kinds of one tag): [{ k, qty, B }] — the deal is priced on their summed normal value */
export const MAX_LINES = 3
export function startDeal({ buyer, B, qty, demand, tr = {}, rel = 0, lines = null }) {
  if (lines) { qty = lines.reduce((a, x) => a + x.qty, 0); B = lines.reduce((a, x) => a + x.B * x.qty, 0) / Math.max(1, qty) }
  const P = BUYERS[buyer], X = paramsOf(tr), base = B * qty
  const reference = Math.round(base * demand), willing = Math.floor(reference * P.b)
  const step = Math.max(1, Math.round(base * 0.05)), minAsk = Math.ceil(base * 0.85), maxAsk = Math.floor(base * 1.15)
  const patience = Math.min(P.p + 2, P.p + X.trust + (relRank(rel, X.relNeed) >= 3 ? 1 : 0))
  return { buyer, B, qty, lines: lines ? lines.map((x) => ({ k: x.k, qty: x.qty })) : null, base, demand, reference, willing, step, minAsk, maxAsk, ask: clamp(Math.round(reference * 1.05), minAsk, maxAsk), patience, rounds: X.rounds, used: 0, interest: 0, counter: null, status: 'open', log: [], range: rangeOf(willing, reference, X), exact: X.exact ? willing : null }
}
const rangeOf = (willing, reference, X) => { const st = Math.max(1, Math.round(reference * X.rangeStep)); const lo = Math.floor(willing / st) * st; return [lo, lo + st] }
const capW = (d) => Math.floor(d.reference * 1.2)
/** one action: offer | explain | bundle | discount | acceptCounter | walkAway; ask = the price set on the slider */
/** after a good shop rush today: the buyer waits one round longer (q ≥ .6) and is willing to pay 3% more (q ≥ .85), inside every old limit */
export function rushDeal(d, q = 0) {
  if (!d || q < 0.6) return d
  return { ...d, patience: d.patience + 1, willing: q >= 0.85 ? Math.max(d.willing, Math.min(capW(d), d.willing + Math.ceil(d.reference * 0.03))) : d.willing, rush: q }
}
export function act(d0, action, ask = d0.ask, tr = {}) {
  if (d0.status !== 'open') return null
  const P = BUYERS[d0.buyer], X = paramsOf(tr), d = { ...d0, log: [...d0.log], ask: clamp(Math.round(ask), d0.minAsk, d0.maxAsk) }
  const end = () => { if (d.status === 'open' && (d.patience <= 0 || d.used >= d.rounds)) d.status = 'failed'; d.range = rangeOf(d.willing, d.reference, X); if (X.exact) d.exact = d.willing; return d }
  const offer = () => { if (d.ask <= d.willing) { d.status = 'accepted'; d.log.push({ a: 'accept', ask: d.ask }); return } d.patience -= 1; d.counter = Math.max(1, Math.floor(d.willing / d.step) * d.step); d.log.push({ a: 'reject', ask: d.ask, counter: d.counter }) }
  if (action === 'walkAway') { d.status = 'walked'; d.log.push({ a: 'walk' }); return d }
  d.used += 1
  if (action === 'offer') offer()
  else if (action === 'explain') { d.interest = Math.min(2, d.interest + 1); d.willing = Math.min(capW(d), d.willing + Math.ceil(d.reference * (P.aff === 'quality' ? 0.07 : 0.03))); d.patience -= 1; d.log.push({ a: 'explain' }) }
  else if (action === 'bundle') { if (d.qty < 3) { d.used -= 1; return null } d.interest = Math.min(2, d.interest + 1); d.willing = Math.min(capW(d), d.willing + Math.ceil(d.reference * (P.aff === 'bundle' ? 0.06 : 0.02))); d.patience -= 1; d.log.push({ a: 'bundle' }) }
  else if (action === 'discount') { d.ask = Math.max(d.minAsk, d.ask - d.step); if (P.aff === 'discount') d.willing = Math.min(capW(d), d.willing + Math.ceil(d.reference * 0.02)); offer() }
  else if (action === 'acceptCounter') { if (d.counter == null || d.counter < d.minAsk) { d.used -= 1; return null } d.ask = Math.min(d.maxAsk, d.counter); offer() }
  else { d.used -= 1; return null }
  return end()
}
/** what an accepted deal actually pays under the weekly premium cap and the 1.15× per-sale cap */
export function capPayout(proposed, baseTotal, premiumPaidWeek = 0) {
  if (proposed <= baseTotal) return { pay: proposed, premium: 0, cut: 0 }
  const extra = Math.max(0, PREMIUM_WEEK - premiumPaidWeek), pay = Math.min(proposed, baseTotal + extra, Math.floor((baseTotal * 115) / 100)) // V2: integer rate, never 114 from float error
  return { pay, premium: pay - baseTotal, cut: proposed - pay }
}
/** assistant (rank 3): a price inside the public range that the buyer is likely to take */
export const suggestOf = (d) => clamp(d.range[0], d.minAsk, d.maxAsk)

/* ---------------- Lv10 shop (§11.3) ---------------- */
/** slots: [{ k, qty, mode, tag, B }] → per-slot sold/returned/payout (jitter seeded per day:slot:tag) */
export function shopSettle(day, market, slots) {
  return slots.map((s, i) => {
    const M = MODES[s.mode], lvl = levelOfDemand(market.demand[s.tag])
    let fill = M.fill[lvl] + market.fillBonus + (s.mode === 'premium' ? market.premiumFill : 0)
    if (s.mode !== 'quick') fill += -0.1 + 0.2 * U(`${day}:${i}:${s.tag}`)
    fill = clamp(fill, 0, 1)
    const sold = s.mode === 'quick' ? s.qty : Math.min(s.qty, Math.max(0, Math.floor(s.qty * fill)))
    const unit = unitPrice(s.B, M.pct)
    return { ...s, sold, returned: s.qty - sold, unit, proposed: unit * sold, base: Math.floor(s.B * sold) }
  })
}
/** preview without the hidden jitter: min/max sold per slot */
export function shopPreview(market, s) {
  const M = MODES[s.mode], lvl = levelOfDemand(market.demand[s.tag]), f0 = M.fill[lvl] + market.fillBonus + (s.mode === 'premium' ? market.premiumFill : 0)
  if (s.mode === 'quick') return { lo: s.qty, hi: s.qty, unit: unitPrice(s.B, M.pct) }
  return { lo: Math.min(s.qty, Math.floor(s.qty * clamp(f0 - 0.1, 0, 1))), hi: Math.min(s.qty, Math.floor(s.qty * clamp(f0 + 0.1, 0, 1))), unit: unitPrice(s.B, M.pct) }
}
