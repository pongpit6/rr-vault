/**
 * Master Craftsman V3 (spec V3 §9 + V2 appendix §7). A weekly order of 3–4 days, 2 actions a day (3 with the table
 * upgrade). The piece has progress P, quality Q, durability D and heat H (workability for non-metal families).
 * - Commands (fixed effects, no hidden dice): heat, shape, fine, quench, polish, repair (+ free inspect).
 *   Each family shows them under its own names and tools (cut, stitch, engrave, …) but the command ids are shared.
 * - Each order has 3 checkpoints in order (e.g. shape at the right heat → quench → finish). Gold needs all three.
 * - Each order has one client type that changes what counts for gold (rush / perfection / durable / careful /
 *   budget / standard).
 * - Material grade 1–3 is seeded per day and shown that day only. Heat drops by 1 at every new day (forge upgrade: less).
 * - Optional timing on shape and fine: a centred strike within the window gives +1 quality. Assisted spots give the
 *   same. Skipping the timing just gives the base effect: timing is never required to pass.
 * The run is the list of committed actions; the state is always replayed from it.
 */
import { hash, clamp, U, pick as seededPick } from './core'
import { value } from './progress'

export const FAMILY = {
  metal: { th: 'อาวุธโลหะ', prop: 'ws_smith', npc: 'npc_smith', icon: '⚒️', cp: [['shape', 'ขึ้นรูปตอนไฟพอดี', true], ['quench', 'ชุบแข็ง'], ['polish', 'เก็บงาน']], alias: { heat: 'เผาเหล็ก', shape: 'ตีขึ้นรูป', fine: 'ตีเก็บรายละเอียด', quench: 'ชุบน้ำ', polish: 'ขัดเงา', repair: 'ซ่อมรอยร้าว' } },
  armor: { th: 'เกราะ', prop: 'ws_smith', npc: 'npc_smith', icon: '🛡️', cp: [['shape', 'ขึ้นรูปแผ่นเกราะ'], ['repair', 'เสริมหมุดย้ำ'], ['polish', 'ตรวจและขัดรอยต่อ']], alias: { heat: 'เผาแผ่นเหล็ก', shape: 'ดัดขึ้นรูป', fine: 'ตอกหมุด', quench: 'ชุบน้ำ', polish: 'ขัดเงา', repair: 'เสริมความแข็งแรง' } },
  wood: { th: 'งานไม้', prop: 'ws_farm', npc: 'npc_farmer', icon: '🪵', cp: [['shape', 'ไสขึ้นรูป'], ['fine', 'ประกอบชิ้นส่วน'], ['polish', 'ลงน้ำมันเก็บงาน']], alias: { heat: 'อบไม้ให้แห้ง', shape: 'ไสขึ้นรูป', fine: 'เข้าลิ่มประกอบ', quench: 'แช่น้ำมัน', polish: 'ลงน้ำมัน', repair: 'อุดรอยแตก' } },
  leather: { th: 'เครื่องหนัง', prop: 'ws_cook', npc: 'npc_merchant', icon: '🧵', cp: [['shape', 'ตัดหนัง'], ['fine', 'เย็บ'], ['repair', 'เสริมขอบ']], alias: { heat: 'อบหนังให้นุ่ม', shape: 'ตัดหนัง', fine: 'เย็บด้วยเข็ม', quench: 'ชุบน้ำมันหนัง', polish: 'ขัดผิวหนัง', repair: 'เสริมขอบ' } },
  jewelry: { th: 'เครื่องประดับ', prop: 'ws_study', npc: 'npc_banker', icon: '💍', cp: [['shape', 'หลอมขึ้นรูป'], ['fine', 'ฝังลายละเอียด'], ['polish', 'ขัดเงาใต้แว่น']], alias: { heat: 'หลอมเงิน', shape: 'ขึ้นรูปเรือน', fine: 'ฝังลายด้วยแว่นขยาย', quench: 'ชุบเย็น', polish: 'ขัดเงา', repair: 'ซ่อมเรือน' } },
  magic: { th: 'อุปกรณ์เวท', prop: 'ws_pray', npc: 'npc_alchemist', icon: '🔮', cp: [['shape', 'ขึ้นรูปแกน'], ['fine', 'สลักอักขระ'], ['repair', 'ปรับสมดุลพลัง']], alias: { heat: 'ปลุกพลังเวท', shape: 'ขึ้นรูปแกน', fine: 'สลักอักขระ', quench: 'ผนึกพลัง', polish: 'เคลือบประกาย', repair: 'ปรับสมดุล' } },
}
// id, family, name, days, P target, Q gold, D gold min, ideal heat [lo,hi], perk { cmd, P/Q/D }
const o = (id, fam, th, days, P, Q, D, H, perk) => ({ id, fam, th, days, P, Q, D, H, perk })
export const ORDERS = [
  o('sword', 'metal', 'ดาบฝึก', 3, 9, 6, 3, [2, 3], { cmd: 'shape', P: 1, ideal: true }),
  o('hammer', 'metal', 'ค้อน', 3, 10, 6, 3, [2, 3], { cmd: 'shape', P: 1, ideal: true }),
  o('spear', 'metal', 'หอก', 4, 11, 8, 3, [2, 3], { cmd: 'quench', Q: 1 }),
  o('ishield', 'armor', 'โล่เหล็ก', 4, 11, 7, 4, [2, 3], { cmd: 'repair', D: 1 }),
  o('helmet', 'armor', 'หมวกเหล็ก', 3, 9, 6, 3, [2, 3], { cmd: 'polish', Q: 1 }),
  o('mail', 'armor', 'เสื้อเกราะ', 4, 12, 8, 4, [2, 4], { cmd: 'repair', D: 1 }),
  o('wshield', 'wood', 'โล่ไม้', 3, 8, 6, 4, [1, 2], { cmd: 'quench', Q: 1 }),
  o('orebox', 'wood', 'กล่องเก็บแร่', 4, 11, 8, 4, [1, 2], { cmd: 'repair', D: 1 }),
  o('wrod', 'wood', 'คันเบ็ดไม้', 3, 8, 7, 3, [1, 2], { cmd: 'fine', Q: 1 }),
  o('gloves', 'leather', 'ถุงมือหนัง', 3, 8, 7, 3, [1, 2], { cmd: 'fine', Q: 1 }),
  o('bag', 'leather', 'กระเป๋าหนัง', 4, 10, 8, 4, [1, 3], { cmd: 'repair', D: 1 }),
  o('strap', 'leather', 'สายรัด', 3, 8, 6, 4, [1, 2], { cmd: 'polish', Q: 1 }),
  o('ring', 'jewelry', 'แหวน', 3, 8, 8, 3, [2, 3], { cmd: 'polish', Q: 1 }),
  o('necklace', 'jewelry', 'สร้อยคอ', 4, 10, 9, 3, [2, 3], { cmd: 'fine', Q: 1 }),
  o('srod', 'jewelry', 'คันเบ็ดเงิน', 4, 10, 9, 3, [2, 3], { cmd: 'polish', Q: 1 }),
  o('lamp', 'magic', 'ตะเกียงเดินทาง', 3, 8, 7, 3, [2, 3], { cmd: 'fine', Q: 1 }),
  o('staff', 'magic', 'ไม้เท้าฝึก', 4, 10, 9, 3, [2, 4], { cmd: 'fine', Q: 1 }),
  o('charm', 'magic', 'เครื่องราง', 3, 8, 8, 3, [2, 3], { cmd: 'polish', Q: 1 }),
]
export const ORDER_BY = Object.fromEntries(ORDERS.map((x) => [x.id, x]))
export const CLIENTS = {
  standard: { th: 'ลูกค้าทั่วไป', what: 'เกณฑ์ทองตามใบสั่ง' },
  rush: { th: 'ลูกค้ารีบใช้', what: 'ได้เวลาเพิ่ม 1 วัน แต่ทองต้องส่งก่อนกำหนดอย่างน้อย 1 วัน' },
  perfection: { th: 'ลูกค้าพิถีพิถัน', what: 'ทองต้องคุณภาพเกินเกณฑ์อีก 1' },
  durable: { th: 'ลูกค้าเน้นทน', what: 'ทองต้องความทนอย่างน้อย 4' },
  careful: { th: 'ลูกค้าห่วงของ', what: 'ทองต้องไม่ให้ความทนต่ำกว่า 3 เลยตลอดงาน' },
  budget: { th: 'ลูกค้างบจำกัด', what: 'ทองต้องซ่อมไม่เกิน 1 ครั้ง' },
}
export const CMDS = ['heat', 'shape', 'fine', 'quench', 'polish', 'repair']
export const CMD_ICON = { heat: '🔥', shape: '🔨', fine: '🪡', quench: '💨', polish: '✨', repair: '🩹' }
export const CMD_KEY = { heat: 'Digit1', shape: 'Digit2', fine: 'Digit3', quench: 'Digit4', polish: 'Digit5', repair: 'Digit6' }
export const TIMING_W = 0.12

/** a new order (frozen: order, client, track ranks, family mastery) */
export function newOrder({ week, ordinal = 0, tr = {}, famMastery = {} }) {
  const seed = `craft:v3:${week}:${ordinal}`
  const order = ORDERS[(hash(`${seed}:order`) + Math.floor(hash(week) / 7)) % ORDERS.length]
  const client = Object.keys(CLIENTS)[hash(`${seed}:client`) % 6]
  const days = order.days + (client === 'rush' ? 1 : 0)
  const maxD = Math.floor(value(8, 12, tr.anvil || 0))
  return {
    v: 3, rv: 3, track: { ...tr }, seed, order: order.id, client, days, apDay: (tr.table || 0) >= 5 ? 3 : 2, maxD, startD: maxD - 2,
    tr: { hammer: tr.hammer || 0, forge: tr.forge || 0, polish: tr.polish || 0, precision: tr.precision || 0 },
    famRank: (n => (n >= 10 ? 3 : n >= 7 ? 2 : n >= 3 ? 1 : 0))(famMastery[order.fam] || 0),
  }
}
export const gradeOf = (run, d) => 1 + (hash(`${run.seed}:grade:${d}`) % 3)
export const timingWidth = (run) => TIMING_W * (run.tr.precision >= 5 ? 1.5 : run.tr.precision >= 3 ? 1.25 : 1)
const band = (H, [lo, hi]) => (H < lo ? 'cold' : H > hi ? 'hot' : 'ideal')

/** what one command would do now (pure preview) — { ok, why, dP, dQ, dD, H } */
export function effect(run, st, cmd, timing = null, gIn = null) {
  const O = ORDER_BY[run.order], g = gIn ?? gradeOf(run, st.day), b = band(st.H, O.H)
  let dP = 0, dQ = 0, dD = 0, H = st.H, why = null
  if (cmd === 'heat') { if (st.H > 3) why = 'ร้อนเกินจะเผาเพิ่ม (ต้อง ≤3)'; H = st.H + 2 }
  if (cmd === 'shape') { const hm = run.tr.hammer; dP = b === 'ideal' ? 4 + (hm >= 5 ? 1 : 0) : b === 'cold' ? 2 + (hm >= 3 ? 1 : 0) : 3 + (hm >= 4 ? 1 : 0); dQ = b === 'ideal' ? 1 : 0; dD = b === 'cold' ? -1 : b === 'hot' ? -2 : 0; H = st.H - 1 }
  if (cmd === 'fine') { if (st.P < 2) why = 'ต้องขึ้นรูปก่อน (ความคืบหน้า ≥2)'; dP = b === 'ideal' ? 2 : 1; dQ = (b === 'ideal' ? g + 1 : 1) + (run.tr.precision >= 5 ? 2 : run.tr.precision >= 3 ? 1 : 0); dD = b === 'hot' ? -1 : 0; H = st.H - 1 }
  if (cmd === 'quench') { if (st.H < 2) why = 'ต้องร้อนพอ (≥2) จึงชุบได้'; dP = 1; dQ = 1; dD = 2; H = 0 }
  if (cmd === 'polish') { if (st.P < Math.ceil(O.P / 2)) why = `ต้องคืบหน้าอย่างน้อย ${Math.ceil(O.P / 2)}`; else if (st.H > 2) why = 'ยังร้อนเกินจะขัด (ต้อง ≤2)'; dQ = g + 2 + Math.floor(value(0, 2, run.tr.polish)) }
  if (cmd === 'repair') { if (st.D >= run.maxD - 2) why = 'ยังแข็งแรงดี ไม่ต้องซ่อม'; dD = 3 }
  if (O.perk.cmd === cmd && (!O.perk.ideal || b === 'ideal')) { dP += O.perk.P || 0; dQ += O.perk.Q || 0; dD += O.perk.D || 0 }
  if ((cmd === 'shape' || cmd === 'fine') && timing === 'perfect') dQ += 1
  return { ok: !why, why, dP, dQ, dD, H: clamp(H, 0, 5), band: b, g }
}

export const startState = (run) => ({ day: 0, P: 0, Q: 0, D: run.startD, H: 2, used: 0, cp: 0, repairs: 0, minD: run.startD, broken: false, log: [], famBonus: false, submitted: null })
/** move to the next day: heat cools (less with the forge upgrade), actions reset */
export function nextDay(run, st) { return { ...st, day: st.day + 1, H: Math.max(0, st.H - Math.max(0, 1 - (run.tr.forge >= 5 ? 2 : run.tr.forge >= 3 ? 1 : 0))), used: 0 } }
/** apply one command to a state (null when not allowed) */
export function apply(run, st, cmd, timing = null, d = st.day, gIn = null) {
  if (st.broken || st.submitted != null || st.used >= run.apDay) return null
  const e = effect(run, st, cmd, timing, gIn); if (!e.ok) return null
  const F = FAMILY[ORDER_BY[run.order].fam], tag = F.cp[st.cp], hits = !!tag && tag[0] === cmd && (!tag[2] || e.band === 'ideal')
  const n = { ...st, P: st.P + e.dP, Q: st.Q + e.dQ, D: clamp(st.D + e.dD, 0, run.maxD), H: e.H, used: st.used + 1, repairs: st.repairs + (cmd === 'repair' ? 1 : 0) }
  if (hits) { n.cp = st.cp + 1; if (run.famRank >= 3 && !st.famBonus) { n.Q += 1; n.famBonus = true } }
  n.minD = Math.min(st.minD, n.D); if (n.D <= 0) n.broken = true
  if (!run._nolog) n.log = [...st.log, { d, cmd, ...e, cp: hits ? n.cp : null, P: n.P, Q: n.Q, D: n.D }]
  return n
}
/** apply with a known material grade (solver/tests) */
export const applyG = (run, st, cmd, g) => apply(run, st, cmd, null, st.day, g)
/* ---------- three blades in Blade Forge (28 Dec 2026, ONE_GAME_PLAN.md) ----------
 * The order: three blades in four days, one a day (two with the best table). The customer's wish is a condition on every blade; a blade counts when the job
 * was finished (tested by cutting). Three that please = gold, two = silver, one, or three that at least passed the test = bronze. */
export const PIECES = 3, PIECE_DAYS = 4
export const WISH = {
  standard: { th: 'อยากได้ดาบเกรด A ขึ้นไป', ok: (x) => x.q >= 0.78 }, rush: { th: 'อยากได้เกรด B ขึ้นไป และครบ 3 เล่มภายใน 3 วัน', ok: (x) => x.q >= 0.6 }, perfection: { th: 'อยากได้คมตรงใจ และเกรด A ขึ้นไป', ok: (x) => x.q >= 0.78 && x.sharp >= x.want },
  durable: { th: 'ใบดาบต้องเหลืออย่างน้อย 4', ok: (x) => x.life >= 4 }, careful: { th: 'ห้ามมีรอยร้าวตอนตี', ok: (x) => !x.cracks }, budget: { th: 'ตีไม่เกิน 9 ที', ok: (x) => x.strikes <= 9 },
}
export const pleases = (run, x) => !!x.won && !x.team && !!WISH[run.client].ok(x)
/** what is ordered: always a blade, whatever the customer's trade */
export const BLADE_TH = { sword: 'ดาบฝึกทหารใหม่', hammer: 'ค้อนศึกประจำด่าน', spear: 'หอกยามเฝ้าประตู', ishield: 'ดาบคู่โล่เหล็ก', helmet: 'ดาบอัศวินฝึกหัด', mail: 'ดาบแม่ทัพ', wshield: 'พร้าคนตัดไม้', orebox: 'ค้อนทุบแร่', wrod: 'หอกแทงปลา', gloves: 'มีดคู่ช่างหนัง', bag: 'มีดเดินป่า', strap: 'มีดคู่นักเดินทาง', ring: 'ดาบพิธีหมั้น', necklace: 'หอกเงินประดับ', srod: 'ดาบเงินนักสะสม', lamp: 'ดาบส่องทาง', staff: 'หอกรูน', charm: 'มีดคู่คุ้มภัย' }
export const BLADE_WP = { hammer: 'hammer', orebox: 'hammer', spear: 'spear', wrod: 'spear', necklace: 'spear', staff: 'spear', gloves: 'twin', strap: 'twin', charm: 'twin' }
export const wpOf = (run) => BLADE_WP[run.order] || 'sword'
export const benchOf = (run) => { const t = run.track || {}, r = (k) => t[k] || 0; return { zone: 0.05 * r('hammer'), life: r('anvil') >= 5 ? 2 : r('anvil') >= 3 ? 1 : 0, heat: r('forge') >= 5 ? 3 : r('forge') >= 3 ? 2 : r('forge') >= 1 ? 1 : 0, sharp: 0.16 * r('polish'), swing: 0.02 * r('precision') } }
export const perDay = (run) => ((run.track?.table || 0) >= 5 || run.apDay >= 3 ? 2 : 1)
/** an order begun on the old bench: what was finished of the piece counts as blades that please, two at the most */
const carried = (run, actions) => { const old = actions.filter((a) => a.cmd); if (!old.length) return []; const O = ORDER_BY[run.order], st = old.reduce((s, a) => (a.cmd === 'submit' || a.cmd === 'rest' ? s : (() => { while (s.day < a.d) s = nextDay(run, s); return apply(run, s, a.cmd, a.timing, a.d) || s })()), startState(run)); return Array.from({ length: Math.min(2, Math.floor((3 * st.P) / O.P)) }, () => ({ d: old[0].d, carried: true, please: true, grade: 'A' })) }
export function pieces(run, actions = [], today = 0) {
  const l = carried(run, actions); for (const a of actions) if (a.a === 'piece' && l.length < PIECES && a.d < PIECE_DAYS && l.filter((x) => x.d === a.d && !x.carried).length < perDay(run)) l.push({ ...a, please: pleases(run, a) })
  const made = l.filter((x) => x.carried || x.won).length, dayLeft = perDay(run) - l.filter((x) => x.d === today && !x.carried).length
  const over = l.length >= PIECES || today >= PIECE_DAYS || (today === PIECE_DAYS - 1 && dayLeft <= 0),  good = l.filter((x) => x.please).length, late = run.client === 'rush' && !l.slice(0, PIECES).every((x) => x.d <= 2)
  const left = over ? 0 : Math.max(0, Math.min(PIECES - l.length, dayLeft))
  const medal = l.length >= PIECES && good >= 3 && !late ? 'gold' : good >= 2 ? 'silver' : good >= 1 || made >= PIECES ? 'bronze' : null
  return { mode: true, l, good, over, left, late, medal, done: !!medal, days: PIECE_DAYS } // done = an order was really delivered
}
/** where the order stands: the three blades; only a piece handed in on the old bench is judged by the old rules */
/** … and an order that was already finished on the old bench when this came: it keeps the medal it had */
const oldOver = (run, actions, today) => { if (!actions.some((a) => a.cmd) || actions.some((a) => a.a === 'piece')) return null; const st = state(run, actions, today); return st.submitted != null || (st.over && (st.done || st.broken)) ? st : null }
export const orderState = (run, actions = [], today = 0) => (oldOver(run, actions, today) || { ...startState(run), ...pieces(run, actions, today), day: Math.min(today, PIECE_DAYS - 1) })
/** replay committed actions: [{ d (day index), cmd, timing }] up to today (day index) */
export function state(run, actions = [], today = 0) {
  const O = ORDER_BY[run.order]
  let st = startState(run)
  for (const a of actions) {
    if (st.broken || st.submitted != null) break
    while (st.day < a.d) st = nextDay(run, st)
    if (a.cmd === 'submit') { st = { ...st, submitted: a.d }; break }
    if (a.cmd === 'rest') { st = { ...st, used: run.apDay }; continue } // V2: end today early; tomorrow follows the real date
    st = apply(run, st, a.cmd, a.timing, a.d) || st
  }
  if (st.submitted == null && !st.broken) while (st.day < Math.min(today, run.days - 1)) st = nextDay(run, st)
  st.done = st.P >= O.P && st.D > 0 && !st.broken
  st.over = st.broken || st.submitted != null || today >= run.days
  st.left = st.over ? 0 : run.apDay - st.used
  return st
}
/** medal for a finished piece */
export function medalOf(run, st) {
  if (st.mode) return st.medal
  const O = ORDER_BY[run.order]
  if (!st.done) return null
  const goldBase = st.Q >= O.Q + (run.client === 'perfection' ? 1 : 0) && st.D >= Math.max(O.D, run.client === 'durable' ? 4 : 0) && st.cp >= 3
  const clientOk = run.client === 'rush' ? (st.submitted != null && st.submitted <= run.days - 2) : run.client === 'careful' ? st.minD >= 3 : run.client === 'budget' ? st.repairs <= 1 : true
  if (goldBase && clientOk) return 'gold'
  if (st.Q >= O.Q - 2 && st.D >= 2) return 'silver'
  return 'bronze'
}
export const REWARD = { gold: { tickets: 5, mats: 6, items: { ink: 1 } }, silver: { tickets: 3, mats: 4 }, bronze: { tickets: 2, mats: 3 }, none: { tickets: 1, mats: 2 } }
export const rewardOf = (m, acted = true) => (m || acted ? REWARD[m || 'none'] : { tickets: 0, mats: 0 }) // V2: the fail reward needs real work
/** V2: why gold is (or would be) lost right now, in Thai, from the same rule as medalOf */
export function goldWhy(run, st) {
  const O = ORDER_BY[run.order], out = []
  if (st.Q < O.Q + (run.client === 'perfection' ? 1 : 0)) out.push(`คุณภาพ ${st.Q}/${O.Q + (run.client === 'perfection' ? 1 : 0)}`)
  if (st.D < Math.max(O.D, run.client === 'durable' ? 4 : 0)) out.push(`ความทน ${st.D}/${Math.max(O.D, run.client === 'durable' ? 4 : 0)}`)
  if (st.cp < 3) out.push(`จุดตรวจ ${st.cp}/3`)
  if (run.client === 'careful' && st.minD < 3) out.push(`เคยเหลือความทน ${st.minD} แล้ว ซ่อมได้แต่เกณฑ์ลูกค้าระวังไม่ผ่าน`)
  if (run.client === 'budget' && st.repairs > 1) out.push(`ซ่อมไปแล้ว ${st.repairs} ครั้ง (ลูกค้าประหยัดให้ ≤1)`)
  if (run.client === 'rush' && st.day > run.days - 2) out.push(`ลูกค้าเร่ง: ต้องส่งภายในวันที่ ${run.days - 1}`)
  return out
}
/** workpiece look: rough → shaped → finished at progress 0 / 33 / 67 / 100% */
export const pieceStage = (run, st) => { const f = st.P / ORDER_BY[run.order].P; return f >= 1 ? 3 : f >= 0.67 ? 2 : f >= 0.33 ? 1 : 0 }
export const timingPos = (ms) => 1 - Math.abs(((ms / 1000) % 2) - 1) // one traverse per second, ping-pong
export const judgeTiming = (run, pos) => (pos != null && Math.abs(pos - 0.5) <= timingWidth(run) + 1e-9 ? 'perfect' : null)
export { seededPick, U }
