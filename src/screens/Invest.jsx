import { usePageIn } from '../lib/pageFx'
import { Suspense, useEffect, useRef, useState } from 'react'
import { Segmented } from '../components/ui'
import { lazyPage } from '../lib/lazyPage'
import Portfolio from './Portfolio'
const Bitcoin = lazyPage(() => import('./Bitcoin'))
const Market = lazyPage(() => import('./Market'))

/** "ลงทุน" group: your portfolio, Bitcoin and the market, under one tab. */
export default function Invest({ onTrade, opt }) {
  const [tab, setTab] = useState(opt || 'portfolio')
  useEffect(() => { if (opt) setTab(opt) }, [opt])
  const page = useRef(null)
  usePageIn(page, tab, ['portfolio', 'btc', 'market'].indexOf(tab))
  const pick = (v) => { setTab(v); window.scrollTo({ top: 0 }) }
  return (
    <div className="space-y-4">
      <Segmented className="ui-subtabs sticky top-0 z-20" value={tab} onChange={pick}
        options={[{ value: 'portfolio', label: 'พอร์ต' }, { value: 'btc', label: 'Bitcoin' }, { value: 'market', label: 'ตลาด' }]} />
      <div ref={page}><Suspense fallback={<div className="page-wait" role="status" aria-label="กำลังเปิดหน้า"><i /><i /><i /></div>}>
        {tab === 'btc' ? <Bitcoin /> : tab === 'market' ? <Market onTrade={onTrade} /> : <Portfolio onTrade={onTrade} />}
      </Suspense></div>
    </div>
  )
}
