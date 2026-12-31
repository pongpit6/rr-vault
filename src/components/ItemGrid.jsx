import { useEffect, useState } from 'react'
import { Sheet } from './ui'
import { useMq } from '../lib/useMq'

/**
 * Compact paged grid: small tiles (art + short name + one badge line), tap a tile for the details sheet.
 * items: [{ id, art, name, badge?, on?, owned?, dim?, testid?, tone?: 'ready'|'missing'|'done', foot?: status line }]
 * detail(item) → JSX for the sheet body (title = item.name). perPage tiles per page with ◀ ▶.
 */
export default function ItemGrid({ items, detail, perPage: per0 = 12, cols: cols0 = 4, testid, page: pageIn }) {
  const phone = useMq('(max-width: 639px)'), cols = phone ? 3 : cols0, perPage = phone ? Math.ceil(per0 / 3) * 3 : per0 // names in full: three across on phones, two lines each
  const pages = Math.max(1, Math.ceil(items.length / perPage))
  const [page, setPage] = useState(pageIn || 0)
  const [sel, setSel] = useState(null)
  useEffect(() => { if (page >= pages) setPage(pages - 1) }, [pages]) // eslint-disable-line
  const shown = items.slice(page * perPage, page * perPage + perPage)
  const cur = sel && items.find((x) => x.id === sel)
  return (
    <div data-testid={testid}>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {shown.map((it) => (
          <button key={it.id} onClick={() => setSel(it.id)} data-testid={it.testid}
            data-state={it.tone}
            className={`relative px-inner p-1.5 flex flex-col items-center text-center min-w-0 ${it.on ? 'ring-2 ring-teal-500' : ''} ${it.tone === 'ready' ? 'ring-2 ring-emerald-500 bg-emerald-50' : it.tone === 'done' ? 'bg-amber-50 ring-1 ring-amber-400' : ''} ${it.dim && !it.foot ? 'opacity-60' : ''}`}>
            {it.owned && <span className="absolute top-0.5 right-1 text-[10px] font-bold text-teal-600">✓</span>}
            <div className="h-10 grid place-items-center" style={it.dim && it.foot ? { filter: 'grayscale(1)', opacity: 0.6 } : undefined}>{it.art}</div>
            <div className="text-[11px] font-semibold leading-tight mt-0.5 w-full min-h-[2.4em] grid place-items-center"><span className="line-clamp-2">{it.name}</span></div>
            {it.badge != null && <div className="text-[11px] leading-tight w-full">{it.badge}</div>}
            {it.foot && <div className={`text-[11px] font-bold leading-tight w-full mt-0.5 px-0.5 py-0.5 ${it.tone === 'ready' ? 'bg-emerald-600 text-white' : it.tone === 'done' ? 'bg-amber-400 text-[#2b1a08]' : 'bg-slate-200 text-slate-600'}`}>{it.foot}</div>}
          </button>
        ))}
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-2 text-xs" data-testid={testid ? `${testid}-pager` : undefined}>
          <button className="px-btn !py-0.5 !px-2.5" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="หน้าก่อน">◀</button>
          <span className="num text-slate-600">{page + 1}/{pages}</span>
          <button className="px-btn !py-0.5 !px-2.5" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label="หน้าถัดไป">▶</button>
        </div>
      )}
      {cur && (
        <Sheet open onClose={() => setSel(null)} title={cur.name}>
          <div data-testid={testid ? `${testid}-sheet` : undefined}>{detail(cur, () => setSel(null))}</div>
        </Sheet>
      )}
    </div>
  )
}

/** the big art + lines block used at the top of most detail sheets */
export function DetailHead({ art, lines, big = false }) {
  return (
    <div className="flex items-center gap-3 mb-3">
      <div className={big ? 'shrink-0' : 'w-20 h-20 grid place-items-center px-inner shrink-0'}>{art}</div>
      <div className="text-xs space-y-0.5 min-w-0">{lines.filter(Boolean).map((l, i) => <div key={i}>{l}</div>)}</div>
    </div>
  )
}
