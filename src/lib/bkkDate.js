/** Bangkok calendar dates as YYYY-MM-DD (the game's day boundary) */
export const todayBkk = (d = new Date()) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' })
export const addDaysISO = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
