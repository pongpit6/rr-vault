/**
 * Game ledger (Economy V2 step 1, owner approved 7 Dec 2026). Every FIAT/GOLD change made in the game goes through rpg.pay()
 * and is written to data.econLog with an id. The newest ECON_KEEP entries stay in full; older ones are folded into
 * data.econArchive by month and category, so a month's totals are never lost when the detail rolls off.
 * Earnings that come from real life (logging money, slips, habits, achievements, bosses, profit) are not events: they are
 * worked out from your records every time (town.computeWallet), so they are shown as their own lines.
 */
export const ECON_KEEP = 300
/** category of an entry, from its icon (every pay() call has one) */
export const ECON_CATS = {
  town: { name: 'เมือง', icons: ['⬆️', '🪓', '🏛️', '🏰', '🧺'] },
  npc: { name: 'ชาวเมือง (NPC)', icons: ['🤝'] },
  shop: { name: 'ร้านค้าและตลาด', icons: ['🛒', '🏪', '💰'] },
  cards: { name: 'การ์ด', icons: ['🃏'] },
  shadow: { name: 'ทหารเงา', icons: ['👤'] },
  quest: { name: 'เควสต์และสัญญา', icons: ['📜'] },
  chest: { name: 'หีบ', icons: ['🎁', '🧧'] },
  exchange: { name: 'แลกเงิน / หลอมทอง', icons: ['⚖️', '🪙', '💱'] },
  gift: { name: 'ของขวัญ', icons: ['🎂'] },
  service: { name: 'บริการเมือง (ฝึก คัดลอก สำรวจ งานฉลอง)', icons: ['🏋️', '🖋️', '🧭', '🎉'] },
  study: { name: 'Academy และวิจัย', icons: ['🎓', '🔬'] },
}
const BY_ICON = Object.fromEntries(Object.entries(ECON_CATS).flatMap(([k, c]) => c.icons.map((i) => [i, k])))
export const catOf = (e) => e.cat || BY_ICON[e.icon] || 'other'
export const CAT_NAME = (k) => ECON_CATS[k]?.name || 'อื่น ๆ'
const monthOf = (iso) => { const d = new Date(iso); return isNaN(d) ? 'unknown' : d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }).slice(0, 7) }

/** add one entry: keeps the newest ECON_KEEP, folds the rest into the monthly archive. Returns { econLog, econArchive } */
export function addEcon(data, e, now = new Date().toISOString()) {
  const entry = { id: `e${Date.parse(now).toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: now, ...e, cat: e.cat || BY_ICON[e.icon] || undefined }
  const log = [...(data.econLog || []), entry]
  const archive = JSON.parse(JSON.stringify(data.econArchive || {}))
  while (log.length > ECON_KEEP) fold(archive, log.shift())
  return { econLog: log, econArchive: archive }
}
function fold(archive, e) {
  const m = (archive[monthOf(e.at)] ||= { fiatIn: 0, fiatOut: 0, goldIn: 0, goldOut: 0, n: 0, byCat: {} })
  const c = (m.byCat[catOf(e)] ||= { fiat: 0, gold: 0 })
  const f = Number(e.fiat) || 0, g = Number(e.gold) || 0
  if (f > 0) m.fiatIn += f; else m.fiatOut -= f
  if (g > 0) m.goldIn += g; else m.goldOut -= g
  c.fiat += f; c.gold += g; m.n++
}

/** one month of game-side events: in/out and net by category (archive + entries still in full) */
export function econMonth(data, month) {
  const m = JSON.parse(JSON.stringify((data.econArchive || {})[month] || { fiatIn: 0, fiatOut: 0, goldIn: 0, goldOut: 0, n: 0, byCat: {} }))
  for (const e of data.econLog || []) if (monthOf(e.at) === month) fold({ [month]: m }, e)
  return m
}
export const econMonths = (data) => [...new Set([...Object.keys(data.econArchive || {}), ...(data.econLog || []).map((e) => monthOf(e.at))])].filter((x) => x !== 'unknown').sort().reverse()
