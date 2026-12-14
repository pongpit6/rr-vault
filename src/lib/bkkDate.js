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
/**
 * One clock for the whole app (owner, 14 Dec 2026): days, weeks, months and hours are Bangkok time (UTC+7, no DST),
 * whatever time zone the phone or computer is set to. bkNow(t) returns a Date whose *local* fields (getFullYear,
 * getMonth, getDate, getDay, getHours, getMinutes) read as Bangkok wall-clock time for moment t (default: now), so it
 * can stand in for `new Date()` wherever code reads calendar parts or does day arithmetic. Never compare it with a
 * real timestamp (Date.now()); compare it with other calendar Dates (new Date(y, m, d)).
 */
export function bkNow(t = Date.now()) {
  const x = new Date(+new Date(t) + 7 * 3600e3)
  return new Date(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate(), x.getUTCHours(), x.getUTCMinutes(), x.getUTCSeconds(), x.getUTCMilliseconds())
}
/** YYYY-MM-DD of a calendar Date from bkNow / new Date(y, m, d) (reads local fields) */
export const ymdOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** Bangkok YYYY-MM-DD of a timestamp (ms or ISO string with time) */
export const bkkDayOf = (t) => (t == null || t === '' ? null : ymdOf(bkNow(t)))
/** Bangkok hour 0–23 now (or of a timestamp) */
export const bkkHour = (t) => bkNow(t).getHours()
/** for toLocale*String of real timestamps: show them in Bangkok time */
export const BKK = 'Asia/Bangkok'
