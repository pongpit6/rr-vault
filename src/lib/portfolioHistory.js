/** The portfolio's value over time, from the daily snapshots the app already writes, next to the money you put in (buys − sales up to that day).
 *  value − money in = every baht gained or lost so far, sold or not, so topping up never looks like profit. Read only: nothing is saved here. */
export function portfolioSeries(snaps, txns, today, valueNow) {
  const trades = txns.filter((t) => t.kind === 'trade').sort((a, b) => a.date.localeCompare(b.date))
  const pts = snaps.filter((s) => s.date < today && Number.isFinite(s.portfolio)).sort((a, b) => a.date.localeCompare(b.date)).map((s) => ({ date: s.date, value: s.portfolio }))
  pts.push({ date: today, value: valueNow })
  let i = 0, put = 0
  for (const p of pts) { while (i < trades.length && trades[i].date <= p.date) { put += (trades[i].side === 'buy' ? 1 : -1) * (Number(trades[i].amount) || 0); i++ } p.put = Math.round(put * 100) / 100 }
  const first = pts.findIndex((p) => p.value > 0 || p.put > 0)
  return first < 0 ? [] : pts.slice(first)
}
/** what each asset you hold added or took away today, in baht, biggest first */
export function moversOf(open) {
  return open.map((h) => {
    if (h.changePct == null || !h.value) return null
    if (h.asset.type === 'derivative') return null // its value is margin, so a percentage of it would be wrong
    return { h, pct: h.changePct, baht: Math.round((h.value - h.value / (1 + h.changePct / 100)) * 100) / 100 }
  }).filter((x) => x && x.baht).sort((a, b) => Math.abs(b.baht) - Math.abs(a.baht))
}
