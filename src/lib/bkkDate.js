/** Bangkok calendar dates as YYYY-MM-DD (the game's day boundary) */
export const todayBkk = (d = new Date()) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' })
export const addDaysISO = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
/** the moment a Bangkok calendar day ends (00:00 of the next day, UTC+7), as epoch ms */
export const bkkDayEnd = (iso = todayBkk()) => Date.parse(`${addDaysISO(iso, 1)}T00:00:00+07:00`)
/** "เหลือ 3 ชม. 12 นาที" style countdown; null once the time has passed */
export const leftText = (at, now = Date.now()) => {
  const m = Math.ceil((at - now) / 60000)
  if (m <= 0) return null
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60
  return d ? `เหลือ ${d} วัน ${h} ชม.` : h ? `เหลือ ${h} ชม. ${mm} นาที` : `เหลือ ${mm} นาที`
}
const TH_DOW = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'], TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
/** "จ. 15 ธ.ค. 00:00" in Bangkok time */
export const bkkWhen = (at) => { const d = new Date(at + 7 * 3600e3); return `${TH_DOW[d.getUTCDay()]} ${d.getUTCDate()} ${TH_MON[d.getUTCMonth()]} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}` }
