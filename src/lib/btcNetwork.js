import { useEffect, useState } from 'react'
import { NEXT_HALVING_HEIGHT, rewardAt } from './powerlaw'

/**
 * Live Bitcoin network numbers from mempool.space (backup: blockchain.info for the height). Refreshes every minute while the page is open.
 * Every request gives up after 6 seconds: on some networks mempool.space never answers, and the tile then showed month-old numbers.
 */
const get = async (url) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.text() } finally { clearTimeout(t) } }
const num = (t) => { const n = Number(t); if (!Number.isInteger(n) || n < 900000) throw new Error('bad height'); return n }
const MP = 'https://mempool.space/api/'

export async function fetchNetwork() {
  const out = { at: Date.now() }
  const [h, d, p] = await Promise.allSettled([
    get(`${MP}blocks/tip/height`).then(num).catch(() => get('https://blockchain.info/q/getblockcount?cors=true').then(num)),
    get(`${MP}v1/difficulty-adjustment`).then(JSON.parse), get(`${MP}v1/mining/pools/24h`).then(JSON.parse)])
  if (h.status === 'fulfilled') out.height = h.value
  if (d.status === 'fulfilled') { out.blockTimeMs = d.value.timeAvg || null; out.retargetPct = d.value.progressPercent ?? null; out.diffChange = d.value.difficultyChange ?? null }
  if (p.status === 'fulfilled') out.blocks24h = p.value.blockCount ?? (p.value.pools || []).reduce((s, x) => s + (x.blockCount || 0), 0)
  if (!out.height) throw new Error('no data')
  const avg = out.blockTimeMs || (out.blocks24h ? 86400000 / out.blocks24h : 600000)
  out.reward = rewardAt(out.height)
  out.remaining = NEXT_HALVING_HEIGHT - out.height
  out.nextHalvingAt = Date.now() + out.remaining * avg
  out.epochPct = 1 - out.remaining / 210000
  out.avgMin = avg / 60000
  try { localStorage.setItem('vault:btcNet', JSON.stringify(out)) } catch { /* storage full */ }
  return out
}

export function useBtcNetwork() {
  const [net, setNet] = useState(() => { try { return JSON.parse(localStorage.getItem('vault:btcNet') || 'null') } catch { return null } })
  const [err, setErr] = useState(false)
  useEffect(() => {
    let alive = true
    const run = () => fetchNetwork().then((n) => { if (alive) { setNet(n); setErr(false) } }).catch(() => alive && setErr(true))
    run()
    const iv = setInterval(() => { if (document.visibilityState === 'visible') run() }, 60000)
    return () => { alive = false; clearInterval(iv) }
  }, [])
  return { net, err }
}

/** "23 พ.ย." when the numbers are older than a day, else null */
export const staleSince = (net, now = Date.now()) => (net?.at && now - net.at > 86400000 ? new Date(net.at).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short' }) : null)
