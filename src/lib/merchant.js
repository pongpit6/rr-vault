/**
 * Merchant skill (owner 8 Dec 2026, Stardew-like): every FIAT earned by selling (bag sales, the equipment stall,
 * merchant requests, trade caravans, the Lv10 shop) is merchant XP. Levels 0–10; Lv10 takes 27,500 FIAT of sales in all.
 * Perks: +1% sell price per level (bag sales, trade caravans) · Lv3 +1 stall slot · Lv5 merchant requests +10%
 * · Lv7 the stall sells 20% faster · Lv10 your own shop: once a day sell up to SHOP_MAX of one trophy at +15%.
 * No GOLD, and drop rates are untouched.
 */
export const MERCHANT_XP = [300, 800, 1600, 2800, 4500, 7000, 10500, 15000, 20500, 27500] // total sales to reach Lv1..Lv10
export const MERCHANT_MAX = MERCHANT_XP.length
export const merchantLv = (xp = 0) => MERCHANT_XP.filter((x) => xp >= x).length
export const merchantNext = (xp = 0) => { const lv = merchantLv(xp); return lv >= MERCHANT_MAX ? null : { lv: lv + 1, need: MERCHANT_XP[lv], from: lv ? MERCHANT_XP[lv - 1] : 0 } }
export const sellPct = (lv) => lv // +1% per level
export const stallExtra = (lv) => (lv >= 3 ? 1 : 0)
export const requestPct = (lv) => (lv >= 5 ? 10 : 0)
export const stallSpeed = (lv) => (lv >= 7 ? 1.2 : 1)
export const SHOP_PCT = 15, SHOP_MAX = 20
export const hasShop = (lv) => lv >= 10
export const PERKS = [
  { lv: 1, text: 'ราคาขายของ +1% ต่อเลเวล (สูงสุด +10%)' },
  { lv: 3, text: 'แผงขายอุปกรณ์ +1 ช่อง' },
  { lv: 5, text: 'คำขอพ่อค้าจ่ายเพิ่ม +10%' },
  { lv: 7, text: 'แผงขายอุปกรณ์ขายออกเร็วขึ้น 20%' },
  { lv: 10, text: `ร้านของตัวเอง: วันละครั้ง ขายของประจำตัวมอน 1 ชนิดได้ถึง ${SHOP_MAX} ชิ้น ราคา +${SHOP_PCT}%` },
]
