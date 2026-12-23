/** Portfolio pictures: the allocation ring, value against the money you put in, and today's movers. */
import { useMemo, useState } from 'react'
import { useXHover, ChartTip } from './Charts'
import { AssetLogo } from './Logos'
import { ASSET_TYPES, assetLabel } from '../lib/portfolio'
import { portfolioSeries, moversOf } from '../lib/portfolioHistory'
import { useStore, selectList } from '../store'
import { compact, pmoney, shortDate, todayISO } from '../lib/format'

export function AllocationRing({ types, total }) {
  const R = 40, L = 2 * Math.PI * R, rows = types.slice().sort((a, b) => b[1] - a[1]); let at = 0
  return <div className="pf-ring" data-testid="pf-ring">
    <svg width="104" height="104" viewBox="0 0 104 104" className="ring-in" role="img" aria-label={`สัดส่วนพอร์ต ${rows.map(([k, v]) => `${ASSET_TYPES[k].label} ${Math.round((v / total) * 100)}%`).join(', ')}`}>
      <circle cx="52" cy="52" r={R} fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="17" />
      {rows.map(([k, v]) => { const len = (v / total) * L, off = at; at += len; return <circle key={k} cx="52" cy="52" r={R} fill="none" stroke={ASSET_TYPES[k].color} strokeWidth="17" strokeDasharray={`${Math.max(1, len - (rows.length > 1 ? 2 : 0))} ${L}`} strokeDashoffset={-off} transform="rotate(-90 52 52)" /> })}
      <text x="52" y="49" textAnchor="middle" fill="#fff" fontSize="20" fontWeight="800">{Math.round((rows[0][1] / total) * 100)}%</text><text x="52" y="64" textAnchor="middle" fill="#fff" fontSize="10.5">{ASSET_TYPES[rows[0][0]].label}</text>
    </svg>
    <ul>{rows.map(([k, v]) => <li key={k}><i style={{ background: ASSET_TYPES[k].color }} /><span>{ASSET_TYPES[k].label}</span><b>{v / total < 0.01 ? '<1' : Math.round((v / total) * 100)}%</b></li>)}</ul>
  </div>
}

const RANGE = [['30', '30 วัน', 30], ['90', '90 วัน', 90], ['all', 'ทั้งหมด', 1e9]]
export function ValueChart({ txns, value }) {
  const items = useStore((s) => s.items), privacy = useStore((s) => s.ui.privacy)
  const [rg, setRg] = useState('90')
  const all = useMemo(() => portfolioSeries(selectList(items, 'snap'), txns, todayISO(), value), [items, txns, value])
  const since = new Date(Date.now() - RANGE.find((x) => x[0] === rg)[2] * 864e5), cut = rg === 'all' ? '' : since.toISOString().slice(0, 10)
  const data = all.filter((p) => p.date >= cut)
  const W = 600, H = 190, P = { l: 6, r: 6, t: 12, b: 24 }, { ref, hover, handlers } = useXHover(data.length, W, P.l, P.r)
  if (all.length < 2) return null
  const vals = data.flatMap((p) => [p.value, p.put]), pad = (Math.max(...vals) - Math.min(...vals)) * 0.1 || 1, lo = Math.min(...vals) - pad, hi = Math.max(...vals) + pad
  const x = (i) => P.l + (i / Math.max(1, data.length - 1)) * (W - P.l - P.r), y = (v) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b)
  const line = (k) => data.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(''), cur = data[hover ?? data.length - 1], gain = cur ? cur.value - cur.put : 0
  return <section className="card p-4" data-testid="pf-history">
    <div className="flex items-center gap-2 flex-wrap mb-2"><b className="text-sm flex-1">มูลค่าพอร์ตเทียบเงินที่ใส่</b><div className="pf-ranges" role="group" aria-label="ช่วงเวลา">{RANGE.map(([id, t]) => <button key={id} type="button" aria-pressed={rg === id} onClick={() => setRg(id)}>{t}</button>)}</div></div>
    {data.length < 2 ? <div className="text-sm text-slate-500 py-8 text-center">ช่วงนี้มีข้อมูลวันเดียว เลือกช่วงที่ยาวขึ้น</div> : <div className="relative select-none">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} key={rg} className="w-full chart-in" style={{ height: H, touchAction: 'pan-y' }} preserveAspectRatio="none" role="img" aria-label="กราฟมูลค่าพอร์ตเทียบเงินที่ใส่" {...handlers}>
        <path d={`${line('value')}L${x(data.length - 1)},${H - P.b}L${P.l},${H - P.b}Z`} fill="#10b981" fillOpacity=".12" />
        <path d={line('put')} fill="none" stroke="#64748b" strokeWidth="2" strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />
        <path d={line('value')} fill="none" stroke="#059669" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} stroke="#64748b" vectorEffect="non-scaling-stroke" />}
      </svg>
      <div className="flex justify-between text-[11px] text-slate-500 -mt-5"><span>{shortDate(data[0].date)}</span><span>{shortDate(data[data.length - 1].date)}</span></div>
      {hover != null && <ChartTip x={x(hover)} W={W}><div className="text-white/70">{shortDate(cur.date)}</div><div className="font-semibold num">{privacy ? '••••' : pmoney(cur.value, { decimals: false })}</div><div className="text-white/80 num">{privacy ? '••••' : `ใส่ไป ${pmoney(cur.put, { decimals: false })}`}</div></ChartTip>}
    </div>}
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-600 mt-2"><span><i className="inline-block w-4 h-[3px] bg-emerald-600 align-middle mr-1" />มูลค่า</span><span><i className="inline-block w-4 border-t-2 border-dashed border-slate-500 align-middle mr-1" />เงินที่ใส่ (ซื้อ − ขาย)</span>{cur && <span className="ml-auto">ส่วนต่าง <b className={`num ${gain >= 0 ? 'text-emerald-600' : 'text-rose'}`}>{privacy ? '••••' : `${gain >= 0 ? '+' : '−'}${compact(Math.abs(gain))}`}</b></span>}</div>
  </section>
}

export function Movers({ open, onOpen }) {
  const privacy = useStore((s) => s.ui.privacy), list = moversOf(open).slice(0, 3)
  if (list.length < 2) return null
  return <section data-testid="pf-movers"><div className="text-sm text-slate-500 px-1 mb-2">ขยับแรงสุดวันนี้</div><div className="pf-movers">{list.map(({ h, pct, baht }) => <button key={h.asset.id} type="button" onClick={() => onOpen(h.asset.id)}><span className="flex items-center justify-center gap-1.5"><AssetLogo asset={h.asset} size={22} /><b className="truncate">{assetLabel(h.asset)}</b></span><span className={`block font-bold num ${baht >= 0 ? 'text-emerald-600' : 'text-rose'}`}>{pct >= 0 ? '+' : '−'}{Math.abs(pct).toFixed(2)}%</span><span className="block text-[12px] text-slate-500 num">{privacy ? '••••' : `${baht >= 0 ? '+' : '−'}${compact(Math.abs(baht))}`}</span></button>)}</div></section>
}
