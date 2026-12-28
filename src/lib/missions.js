/**
 * Mission board (owner 8 Dec 2026: activities should take real days, depend on choices and luck — "ใช้เวลา 3–5 วัน
 * ขึ้นอยู่กับการเลือกความชำนาญ มีโอกาสได้ของเยอะและเร็ว ได้น้อยแต่เร็ว ได้ช้าแต่เยอะ").
 * - Board: 3 slots for pet foraging and shadow caravans. Garden: 3 plots of its own.
 * - Each mission picks a plan (safe / balanced / risky) and who goes; a fitting talent shortens the trip and lowers risk.
 * - One event a day asks for a choice; unanswered events take the safe answer.
 * - Every roll is seeded by the mission id (set at start), so a refresh never re-rolls. The result shows only when it ends.
 * - Rewards: common materials + Adventure Tickets (all sources together at most TICKET_WEEK a week). No GOLD, no drops changed.
 */
export const DAY = 86400000
export const BOARD_SLOTS = 3, GARDEN_PLOTS = 3, TRADE_MAX = 30 // a trade caravan carries at most 30 of one trophy
// FNV-1a + a murmur finaliser, so near-identical ids (mission_1, mission_2) still give well-spread rolls
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0 }
export const rnd = (s) => hash(s) / 4294967296

/* ---------------- tickets ---------------- */
export const TICKET_WEEK = 30
/** add tickets within this week's cap; returns { tickets, added, over } (week = town.weekKey()) */
/**
 * Weekly ticket cap with receipts (V2 spec ch. 13). A new week first settles tickets still owed (oldest first) into
 * that week's room. Repeatable sources pay what fits and the rest is simply capped; one-time rewards (a medal step,
 * a boss milestone, a weekly campaign result: things you cannot play again) keep the part over the cap as pending, so
 * it is paid in a later week instead of being lost. A key makes a payout idempotent (the same receipt never pays twice).
 */
export function settleTickets(t = {}, week) {
  if (t.week === week) return t
  const cur = { ...t, week, got: 0, bal: t.bal || 0, wks: [...(t.wks || []), week].slice(-12) }, left = [] // wks = the weeks somebody opened: what waited was paid in one of them (receipts.js)
  for (const p of t.pend || []) { const a = Math.max(0, Math.min(p.n, TICKET_WEEK - cur.got)); cur.bal += a; cur.got += a; if (p.n > a) left.push({ ...p, n: p.n - a }) }
  cur.pend = left
  return cur
}
const LOG_MAX = 300
const note = (t, key, x) => ({ ...t, done: [...(t.done || []), key].slice(-LOG_MAX), amt: Object.fromEntries([...Object.entries(t.amt || {}), [key, x]].slice(-LOG_MAX)) })
/** the receipt of a key: amt[key] = { n: worth (minus = spent), a: what it really brought (the cap cuts), k: keeps what is over the cap, w: week, b: things that came with it, g + u: group and its whole worth (a medal of a
 *  puzzle pays only the step up), c: FIAT and GOLD, i + l + m: item of the shop, its period and how many it allows, s: cosmetic, no: undone by the merge }. gameMerge.js replays the receipts of two devices from their shared copy, so whatever changes the tickets must leave one */
export function claimTickets(t = {}, n, week, key = null, keep = false, more = {}) {
  let cur = settleTickets(t, week)
  if (key && (cur.done || []).includes(key)) return { tickets: cur, added: 0, pending: 0, over: 0, dup: true }
  const added = Math.max(0, Math.min(n, TICKET_WEEK - (cur.got || 0))), rest = Math.max(0, n - added)
  cur = { ...cur, bal: (cur.bal || 0) + added, got: (cur.got || 0) + added }
  if (keep && rest > 0) cur.pend = [...(cur.pend || []), { key: key || `t${Date.now()}`, n: rest, at: Date.now() }]
  if (key) cur = note(cur, key, { n, a: added + (keep ? rest : 0), ...(keep ? { k: 1 } : {}), w: week, ...more })
  return { tickets: cur, added, pending: keep ? rest : 0, over: keep ? 0 : rest }
}
export const addTickets = (t = {}, n, week) => claimTickets(t, n, week)
/** tickets spent: a receipt of its own for every purchase, with all it gave → { tickets, rid } */
export function spendTickets(t = {}, cost, week, deal = {}) { const rid = `buy:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`; return { rid, tickets: note({ ...t, bal: (t.bal || 0) - cost }, rid, { n: -cost, w: week, ...deal }) } }
export const ticketsPending = (t = {}) => (t.pend || []).reduce((a, p) => a + p.n, 0)
export const ticketsLeftWeek = (t = {}, week) => TICKET_WEEK - (settleTickets(t, week).got || 0)

/** ticket exchange (owner 7–8 Dec 2026: little FIAT so monster drops keep their value; GOLD once a month) */
export const EXCHANGE = [
  { id: 'fiat', name: '100 FIAT', cost: 10, give: { fiat: 100 } },
  { id: 'mats', name: 'วัสดุทั่วไป 8 ชิ้น (เลือกได้)', cost: 5, give: { pick: 8 } },
  { id: 'mcrystal', name: 'คริสตัลเวท 2', cost: 6, give: { items: { mcrystal: 2 } } },
  { id: 'ink', name: 'หมึกเวท 2', cost: 6, give: { items: { ink: 2 } } },
  { id: 'eqshard', name: 'เศษอุปกรณ์ 5', cost: 10, give: { eqShards: 5 }, limit: { per: 'week', n: 2 } },
  { id: 'page', name: 'หน้าคัมภีร์ 1', cost: 20, give: { items: { page: 1 } }, limit: { per: 'week', n: 1 } },
  { id: 'gold', name: 'GOLD 1', cost: 60, give: { gold: 1 }, limit: { per: 'month', n: 1 } },
  { id: 'cos_flag', name: 'ธงนักผจญภัย (ของแต่ง)', cost: 30, give: { cosmetic: 'adv_flag' }, limit: { per: 'ever', n: 1 } },
  { id: 'cos_badge', name: 'ตรานักสำรวจ (ของแต่ง)', cost: 30, give: { cosmetic: 'adv_badge' }, limit: { per: 'ever', n: 1 } },
  { id: 'cos_frame', name: 'กรอบโปรไฟล์คาราวาน (ของแต่ง)', cost: 30, give: { cosmetic: 'adv_frame' }, limit: { per: 'ever', n: 1 } },
  { id: 'chest', name: 'หีบผจญภัย (สุ่ม)', cost: 10, give: { chest: true } },
]
export const EXCHANGE_BY_ID = Object.fromEntries(EXCHANGE.map((x) => [x.id, x]))
export const CHEST = [
  { p: 0.5, text: '80 FIAT', give: { fiat: 80 } },
  { p: 0.25, text: '150 FIAT', give: { fiat: 150 } },
  { p: 0.15, text: 'วัสดุทั่วไป 10', give: { pick: 10 } },
  { p: 0.08, text: 'หน้าคัมภีร์ 2', give: { items: { page: 2 } } },
  { p: 0.02, text: 'คริสตัลเวท 5', give: { items: { mcrystal: 5 } } },
]
export const chestRoll = (seed) => { let r = rnd(seed); for (const c of CHEST) { if (r < c.p) return c; r -= c.p } return CHEST[0] }
export const COMMON = ['herb', 'fruit', 'wood', 'fiber', 'stone', 'hide', 'feather', 'iron', 'cloth', 'dye']
/** limit window key for an exchange item */
export const limitKey = (per, week, month) => (per === 'week' ? week : per === 'month' ? month : 'ever')

/* ---------------- mission kinds ---------------- */
export const PLANS = {
  safe: { name: 'ระวัง', icon: '🟢', what: 'สั้น ได้น้อยแต่แน่นอน' },
  bal: { name: 'สมดุล', icon: '🟡', what: 'ปานกลาง' },
  risk: { name: 'เสี่ยง', icon: '🔴', what: 'นาน ได้เยอะมาก แต่อาจพลาดหรือช้ากว่ากำหนด' },
}
export const PET_TALENT = { pet_fox: 'scent', pet_owl: 'cliff', pet_drake: 'ice', pet_cat: 'narrow', pet_bunny: 'gap', pet_turtle: 'water', pet_piggy: 'rock', pet_phoenix: 'dark' }
export const TERRAIN = { scent: 'ทางกลิ่นจาง', cliff: 'หน้าผาสูง', ice: 'ถ้ำน้ำแข็ง', narrow: 'ช่องหินแคบ', gap: 'ร่องลึก', water: 'ลำธารเชี่ยว', rock: 'ทางหินถล่ม', dark: 'หุบเหวมืด' }
const AREAS = { safe: { name: 'ใกล้เมือง', days: [1, 2] }, bal: { name: 'ป่าลึก', days: [3, 3] }, risk: { name: 'ดินแดนไกล', days: [4, 5] } }

export const KINDS = {
  forage: {
    name: 'สัตว์เลี้ยงออกหาของ', icon: '🐾', pool: 'board', bg: 'map_forest',
    plans: {
      safe: { days: [1, 2], fail: 0.05, mats: 6, tk: 0, rare: 0 },
      bal: { days: [3, 3], fail: 0.15, mats: 14, tk: 2, rare: 0.05 },
      risk: { days: [4, 5], fail: 0.3, mats: 26, tk: 3, rare: 0.15 },
    },
    fit: { fail: -0.12, days: -1 },
  },
  caravan: {
    name: 'คาราวานสำรวจ', icon: '🐪', pool: 'board', bg: 'map_desert',
    plans: {
      safe: { days: [3, 3], fail: 0.08, mats: 10, tk: 1, rare: 0.05 },
      bal: { days: [4, 4], fail: 0.18, mats: 18, tk: 2, rare: 0.12 },
      risk: { days: [4, 5], fail: 0.32, mats: 30, tk: 4, rare: 0.25 },
    },
    fit: { fail: -0.1, days: 0 },
  },
  trade: { // owner 8 Dec 2026 step 4: carry your own trophies to a far market; the merchant skill raises the price
    name: 'คาราวานค้าขาย', icon: '🛒', pool: 'board', bg: 'map_desert', trade: true,
    plans: {
      safe: { name: 'ตลาดเมืองใกล้', days: [2, 2], fail: 0.05, mult: 1.1, tk: 0 },
      bal: { name: 'ตลาดเมืองท่า', days: [3, 3], fail: 0.15, mult: 1.25, tk: 1 },
      risk: { name: 'ตลาดข้ามทะเลทราย', days: [4, 5], fail: 0.3, mult: 1.45, tk: 2 },
    },
    fit: { fail: 0, days: 0 },
  },
  garden: {
    name: 'Herb Garden', icon: '🌿', pool: 'garden', bg: 'ws_garden',
    plans: {
      safe: { name: 'สะระแหน่ (โตเร็ว)', days: [2, 2], fail: 0.05, mats: 8, mat: 'herb', tk: 0, rare: 0 },
      bal: { name: 'ต้นคราม', days: [3, 3], fail: 0.1, mats: 8, mat: 'dye', tk: 1, rare: 0 },
      risk: { name: 'เห็ดเรืองแสง (โตช้า)', days: [5, 5], fail: 0.2, mats: 10, mat: 'herb', tk: 2, rare: 0.6, rareItem: 'mcrystal' },
    },
    fit: { fail: 0, days: 0 },
  },
}
/** what the area of a forage trip asks for (seeded at start so the player sees it before choosing a pet) */
export const terrainOf = (kind, plan, slotSeed) => Object.keys(TERRAIN)[hash(`${kind}:${plan}:${slotSeed}`) % 8]
/** caravan: shadows of a fighting speciality fit the risky road; others fit the safe road */
export const caravanFit = (plan, shadowKey) => (plan === 'risk' ? ['shadowPower', 'shadowGuard', 'shadowBoss', 'shadowElite', 'shadowRaid'] : ['shadowMat', 'shadowRare', 'shadowTrophy', 'shadowMana', 'shadowStamina', 'shadowProc', 'legendQuake']).includes(shadowKey)

/* ---------------- daily events ---------------- */
// a: the safe answer (also the default). Effects: m = materials ×, f = fail chance ±, t = tickets ±, d = days ±, r = rare find ±
export const EVENTS = {
  forage: [
    { q: 'ได้กลิ่นบางอย่างหลังพุ่มไม้', a: ['เดินตามทางเดิม', {}], b: ['ตามกลิ่นไป', { m: 1.25, f: 0.08 }] },
    { q: 'ฝนตกหนัก ทางลื่น', a: ['หลบฝนรอครึ่งวัน', { d: 0.5 }], b: ['ลุยต่อ', { f: 0.1 }] },
    { q: 'เจอรังนกที่มีของแวววาว', a: ['ไม่ยุ่ง', {}], b: ['ลองคาบมา', { r: 0.1, f: 0.05 }] },
    { q: 'กระเป๋าเริ่มหนัก', a: ['กลับเร็วขึ้น', { m: 0.85, d: -0.5 }], b: ['แบกต่อ', { m: 1.15, f: 0.05 }] },
  ],
  caravan: [
    { q: 'คนเดินทางขอติดคาราวานไปด้วย', a: ['ไม่รับ', {}], b: ['รับไปด้วย', { t: 1, f: 0.05 }] },
    { q: 'ทางแยก: ลัดผ่านหุบเขาหรืออ้อมทางหลวง', a: ['อ้อมทางหลวง', {}], b: ['ลัดหุบเขา', { d: -1, f: 0.12 }] },
    { q: 'พบซากเกวียนเก่าข้างทาง', a: ['ผ่านไป', {}], b: ['ค้นดู', { m: 1.2, r: 0.08, f: 0.04 }] },
    { q: 'พายุทรายกำลังมา', a: ['ตั้งค่ายรอ', { d: 0.5 }], b: ['เร่งฝ่าไป', { f: 0.15 }] },
  ],
  trade: [
    { q: 'พ่อค้าเร่ขอซื้อของบางส่วนก่อนถึงตลาด', a: ['ไม่ขาย ไปให้ถึงตลาด', {}], b: ['ขายให้ราคาดีหน่อย แล้วรีบกลับ', { m: 0.95, d: -0.5 }] },
    { q: 'ข่าวลือว่าตลาดปลายทางขาดของ', a: ['เดินตามแผนเดิม', {}], b: ['เร่งไปให้ทัน (เสี่ยงล้อหัก)', { m: 1.15, f: 0.08 }] },
    { q: 'ด่านเก็บภาษีขอค่าผ่านทาง', a: ['จ่ายตามระเบียบ', { m: 0.95 }], b: ['อ้อมด่าน', { f: 0.1, d: 0.5 }] },
    { q: 'คาราวานอีกขบวนชวนเดินทางด้วยกัน', a: ['ไปด้วยกัน ปลอดภัยกว่า', { f: -0.05, d: 0.5 }], b: ['ไปเอง เร็วกว่า', {}] },
  ],
  garden: [
    { q: 'ดินเริ่มแห้ง', a: ['รดน้ำ', {}], b: ['ปล่อยไว้', { m: 0.8 }] },
    { q: 'มีแมลงมาเกาะใบ', a: ['ไล่แมลง', {}], b: ['ปล่อยให้นกจัดการ', { m: 0.9, r: 0.05 }] },
    { q: 'วันนี้แดดดีมาก', a: ['รดน้ำเพิ่ม', { m: 1.1 }], b: ['ใส่ปุ๋ยเวท (เสี่ยงต้นช้ำ)', { m: 1.3, f: 0.1 }] },
  ],
}
/** event of day k (1..days-1) of a mission */
export const eventOf = (ms, k) => { const pool = EVENTS[ms.kind]; return pool[hash(`${ms.id}:ev${k}`) % pool.length] }

/* ---------------- start / progress / result ---------------- */
/** base days of a mission at start: plan range, seeded, minus the talent */
export function startDays(kind, plan, id, fit) {
  const P = KINDS[kind].plans[plan], [a, b] = P.days
  const d = a + (hash(id + ':days') % (b - a + 1))
  // a talent shortens the trip, but never below 2 days (a 1-day trip stays 1 day), so fast safe runs can't be spammed
  return fit ? Math.max(Math.min(a, 2), d + KINDS[kind].fit.days) : d
}
const effects = (ms) => {
  const e = { m: 1, f: 0, t: 0, d: 0, r: 0 }
  for (let k = 1; k < ms.days; k++) {
    const ev = eventOf(ms, k), ans = ms.answers?.[k] === 'b' ? ev.b[1] : ev.a[1]
    e.m *= ans.m || 1; e.f += ans.f || 0; e.t += ans.t || 0; e.d += ans.d || 0; e.r += ans.r || 0
  }
  return e
}
/** the time it is expected back (what the player sees); a failed trip may come back a day later than this */
export const plannedEnd = (ms) => ms.startAt + Math.max(0.5, ms.days + effects(ms).d) * DAY
/** when it really comes back (ms: { id, kind, plan, startAt, days, fit, answers }) */
export const endsAt = (ms) => plannedEnd(ms) + (resultOf(ms).late ? DAY : 0)
/** events that are open now (their day has come, not yet answered) */
export const openEvents = (ms, now = Date.now()) => Array.from({ length: Math.max(0, ms.days - 1) }, (_, i) => i + 1).filter((k) => now >= ms.startAt + k * DAY && !ms.answers?.[k])
/** the outcome (seeded; only shown once the mission is back) */
export function resultOf(ms) {
  const P = KINDS[ms.kind].plans[ms.plan], e = effects(ms)
  const fail = Math.max(0, Math.min(0.9, P.fail + e.f + (ms.fit ? KINDS[ms.kind].fit.fail : 0)))
  const failed = rnd(ms.id + ':fail') < fail
  const luck = 0.7 + 0.6 * rnd(ms.id + ':luck') // ×0.7–1.3
  if (KINDS[ms.kind].trade) { // sold at the far market; a failed trip loses half the goods and brings the rest back unsold
    const c = ms.cargo || { k: 'herb', n: 0, price: 0 }, late = failed && rnd(ms.id + ':late') < 0.5
    const luckT = 0.9 + 0.2 * rnd(ms.id + ':luck')
    if (failed) return { failed, fail, luck: luckT, late, items: { [c.k]: Math.floor(c.n / 2) }, fiat: 0, tickets: 0 }
    return { failed, fail, luck: luckT, late, items: {}, fiat: Math.round(c.price * c.n * P.mult * luckT * e.m), tickets: Math.max(0, P.tk + e.t) }
  }
  const mat = P.mat || COMMON[hash(ms.id + ':mat') % COMMON.length]
  const qty = Math.max(1, Math.round(P.mats * luck * e.m * (failed ? 0.3 : 1)))
  const rare = !failed && rnd(ms.id + ':rare') < (P.rare + e.r) ? (P.rareItem || (hash(ms.id + ':ri') % 2 ? 'mcrystal' : 'ink')) : null
  const tk = failed ? 0 : Math.max(0, P.tk + e.t)
  return { failed, fail, luck, late: failed && rnd(ms.id + ':late') < 0.5, items: { [mat]: qty, ...(rare ? { [rare]: 1 } : {}) }, tickets: tk }
}
export const isBack = (ms, now = Date.now()) => now >= endsAt(ms)
export const progressOf = (ms, now = Date.now()) => Math.max(0, Math.min(1, (now - ms.startAt) / (plannedEnd(ms) - ms.startAt)))
export const overdue = (ms, now = Date.now()) => now >= plannedEnd(ms) && !isBack(ms, now)
