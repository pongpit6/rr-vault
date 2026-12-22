/**
 * Digital Gate (owner 21 Dec 2026): a personal collection of every real Digimon device and every life raised on it,
 * with the ACom Wiki tools built in, and (22 Dec) the game, which only uses Digimon from this book (GameTab.jsx).
 * V42's simulated lives are dropped. All Digimon data/images are private (owner-only dg_* functions).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { loadPacks, loadImages, models as getModels, devices as getDevices, lives as getLives } from '../../lib/dg/load'
import { indexBook } from '../../lib/dg/book'
import { createLink } from '../../lib/dg/acom'
import BookTab from './BookTab'
import DevicesTab from './DevicesTab'
import AcomTab from './AcomTab'
import GameTab from './GameTab'

const PACKS = ['catalog/atlas.json', 'catalog/entries.json', 'catalog/assets.json', 'acom/devices.json']
const TABS = [['game', '🚪 เข้า Gate'], ['book', '📖 สมุด'], ['devices', '🎮 เครื่องของฉัน'], ['acom', '🔌 ACom']]

export default function DigitalGate({ onClose }) {
  const [tab, setTab] = useState(() => { try { return localStorage.getItem('lq.dg.tab') || 'game' } catch { return 'game' } })
  const [phase, setPhase] = useState('load')
  const [prog, setProg] = useState({ done: 0, total: 1, label: '' })
  const [err, setErr] = useState('')
  const [data, setData] = useState(null) // { book, acom, img, models }
  const [mine, setMine] = useState({ devices: [], lives: [] })
  const [plugDevice, setPlugDevice] = useState(null) // "เสียบเข้า Gate" pressed on a device
  const [log, setLog] = useState([])
  const link = useRef(null)
  if (!link.current) link.current = createLink((m) => setLog((l) => [...l.slice(-399), m]))
  const [linkState, setLinkState] = useState(link.current.state())

  const refresh = useCallback(async () => {
    const [d, l] = await Promise.all([getDevices(), getLives()])
    setMine({ devices: d || [], lives: l || [] })
  }, [])

  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        const packs = await loadPacks((d, t, l) => live && setProg({ done: d, total: t, label: l }), PACKS)
        const img = await loadImages((d, t, l) => live && setProg({ done: d, total: t, label: l }))
        const md = await getModels()
        const labels = Object.fromEntries(md.map((m) => [m.model, { dm: 'Digital Monster 1997', pen: 'Digimon Pendulum 1998' }[m.model] || m.label]))
        const book = indexBook(JSON.parse(packs['catalog/atlas.json']), JSON.parse(packs['catalog/entries.json']), JSON.parse(packs['catalog/assets.json']), labels)
        if (!live) return
        setData({ book, acom: JSON.parse(packs['acom/devices.json']), img, models: labels })
        await refresh()
        if (live) setPhase('ready')
      } catch (e) { if (live) { setErr(e.code === '42501' ? 'บัญชีนี้ไม่มีสิทธิ์เปิด Digital Gate' : 'โหลดไม่สำเร็จ · ' + (e.message || e)); setPhase('error') } }
    })()
    return () => { live = false }
  }, [refresh])

  useEffect(() => { try { localStorage.setItem('lq.dg.tab', tab) } catch { /* private mode */ } }, [tab])
  useEffect(() => { const t = setInterval(() => setLinkState(link.current.state()), 500); return () => clearInterval(t) }, [])
  useEffect(() => () => { link.current?.disconnect() }, [])
  useEffect(() => { const k = (e) => { if (e.key === 'Escape' && !document.querySelector('.dg-sheet')) onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])

  const pct = Math.round((100 * prog.done) / Math.max(1, prog.total))
  const ctx = useMemo(() => data && { ...data, mine, refresh, link: link.current, linkState, log, clearLog: () => setLog([]), openGate: (id) => { setPlugDevice(id); setTab('game') } }, [data, mine, refresh, linkState, log])

  return createPortal(
    <div className="dg-shell" data-testid="dg-shell" role="dialog" aria-label="Digital Gate">
      <div className="dg-bar">
        <b>Digital Gate</b>
        <nav className="dg-tabs" role="tablist">
          {TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={`dg-tab ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)} data-testid={`dg-tab-${id}`}>{label}</button>)}
        </nav>
        {linkState.kind && <span className="dg-linked" data-testid="dg-linked" title="เชื่อมต่ออยู่">● {linkState.kind.toUpperCase()}</span>}
        <button type="button" className="dg-close" onClick={onClose} aria-label="ปิด" data-testid="dg-close">✕</button>
      </div>
      {phase === 'load' && <div className="dg-load" data-testid="dg-load"><b>กำลังเปิดสมุด…</b><div className="dg-meter"><i style={{ width: `${pct}%` }} /></div><small>{prog.label} {prog.done}/{prog.total} · ครั้งแรกดาวน์โหลดราว 4 MB ครั้งต่อไปเปิดจากเครื่อง</small></div>}
      {phase === 'error' && <div className="dg-load" data-testid="dg-error"><b>เปิดไม่ได้</b><small>{err}</small></div>}
      {phase === 'ready' && ctx && (
        <div className="dg-body">
          {tab === 'game' && <GameTab ctx={ctx} goDevices={() => setTab('devices')} plugDevice={plugDevice} clearPlug={() => setPlugDevice(null)} />}
          {tab === 'book' && <BookTab ctx={ctx} />}
          {tab === 'devices' && <DevicesTab ctx={ctx} />}
          {tab === 'acom' && <AcomTab ctx={ctx} />}
        </div>
      )}
    </div>, document.body)
}
