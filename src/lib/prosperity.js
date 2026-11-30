/**
 * ความรุ่งเรือง (prosperity): town happiness stops at 100%, but everything above it keeps counting here,
 * so every decoration, NPC and the temple still matter after the town is full.
 * - every 20 points: town income +1% (up to +15% at 300 points)
 * - 50: เมืองคึกคัก — the Sunday card merchant sells 10% cheaper
 * - 150: เมืองเลื่องชื่อ — a travelling caravan sells a few rare materials for FIAT, once each per week
 * - 300: นครตำนาน — daily stamina +2 and the town is dressed in gold
 * GOLD is never touched.
 */
import { MATS } from './farmData'

export const PROSPER_STEP = 20, PROSPER_MAX_PCT = 15
export const PROSPER_TIERS = [
  { at: 50, name: 'เมืองคึกคัก', icon: 'pr_bunting', text: 'พ่อค้าการ์ดวันอาทิตย์ลดราคา 10%' },
  { at: 150, name: 'เมืองเลื่องชื่อ', icon: 'pr_cart', text: 'คาราวานนักเดินทางแวะขายวัสดุหายากทุกสัปดาห์ (จ่ายด้วย FIAT)' },
  { at: 300, name: 'นครตำนาน', icon: 'pr_crown', text: 'พลังกายรายวัน +2 และเมืองประดับทองทั้งเมือง' },
]
export const CARD_SHOP_OFF = 10, LEGEND_STAMINA = 2
export const prosperPctOf = (p) => Math.min(PROSPER_MAX_PCT, Math.floor(Math.max(0, p) / PROSPER_STEP))
export const prosperTierOf = (p) => PROSPER_TIERS.filter((t) => p >= t.at).length

/** the caravan's goods: 3 offers a week, the same on every device; each can be bought once that week */
const GOODS = [['crystal', 3, 18], ['ink', 3, 22], ['page', 1, 90], ['mcrystal', 2, 60], ['cloth', 4, 12], ['dye', 4, 12], ['iron', 5, 10]]
export function caravanOf(week) {
  let h = 17; for (const c of week) h = (h * 31 + c.charCodeAt(0)) % 100003
  const pool = [...GOODS], out = []
  while (out.length < 3) { h = (h * 17 + 11) % 100003; const [k, n, each] = pool.splice(h % pool.length, 1)[0]; out.push({ id: `${week}:${k}`, k, n, name: MATS[k].name, price: n * each }) }
  return out
}
