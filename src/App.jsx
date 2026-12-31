import { usePageIn } from './lib/pageFx'
import { startAppSounds, quietly } from './lib/appSounds'
import { useEffect, useRef, useState, Suspense } from 'react'
import Moments from './components/Moments'
import JuiceLayer from './components/JuiceLayer'
import { LayoutDashboard, Plus, Wallet, Settings as Cog, Swords, LineChart, Sprout, PxIcon, ChevronLeft, ChevronRight } from './components/px'
import { applyAccent, DEFAULT_ACCENT } from './lib/accent'
import Reminders from './components/Reminders'
import { HabitHost } from './components/HabitKit'
import { useActiveTheme } from './lib/theme'
import { useStore, selectList, useProfile } from './store'
import Home from './screens/Home'
import { lazyPage } from './lib/lazyPage'
import { useGuide } from './components/guideStore'
import FortuneAlerts from './components/fortune/FortuneAlerts'
import Onboarding from './components/Onboarding'
import ErrorBoundary from './components/ErrorBoundary'
import { InsightsRunner } from './components/Insights'
import SlipScanner from './components/SlipScanner'
import { useVault } from './lib/useVault'
import { usePrices, assetPrice, hasUsdRate } from './lib/prices'
import { todayISO } from './lib/format'
import TxnForm from './components/TxnForm'
import TradeForm from './components/TradeForm'
import AuthPanel from './components/AuthPanel'
import { LockScreen } from './components/Lock'
import { Toast, Avatar } from './components/ui'
import { fetchQuotes, streamCrypto, stopStream } from './lib/prices'
import { symbolsToPoll } from './lib/portfolio'
import { assetLabel } from './lib/portfolio'
import { processDueSubs } from './lib/subs'
import { processInstallments } from './lib/installments'
import { useSlipReminder } from './lib/slipSummary'
import EmailSplitter from './components/EmailSplitter'
import { journeyOf } from './lib/defaults'
import { bkkHour } from './lib/bkkDate'

// only the home page is in the first file; every other page is its own file, fetched right after the first screen is up (see useWarmPages)
const Money = lazyPage(() => import('./screens/Money'))
const Habits = lazyPage(() => import('./screens/Habits'))
const Settings = lazyPage(() => import('./screens/Settings'))
const Invest = lazyPage(() => import('./screens/Invest'))
const VaultRpg = lazyPage(() => import('./screens/VaultRpg'))
const Fortune = lazyPage(() => import('./screens/Fortune'))
const GameGuide = lazyPage(() => import('./components/GameGuide'))
const BackdropHost = lazyPage(() => import('./components/PageBackdrop').then((m) => ({ default: m.BackdropHost })))
function useWarmPages(ready) {
  useEffect(() => {
    if (!ready) return
    let i = 0, t; const pages = [Money, Habits, Invest, VaultRpg, Settings, Fortune]
    const next = () => { if (i < pages.length) pages[i++].preload().finally(() => { t = setTimeout(next, 150) }) }
    t = setTimeout(next, 1800); return () => clearTimeout(t)
  }, [ready])
}
/** the guide is only fetched the first time someone opens it */
function GuideHost() { const open = useGuide((s) => !!s.open), [seen, setSeen] = useState(false); useEffect(() => { if (open) setSeen(true) }, [open]); return open || seen ? <Suspense fallback={null}><GameGuide /></Suspense> : null }
function PageWait() { return <div className="page-wait" role="status" aria-label="กำลังเปิดหน้า"><i /><i /><i /></div> }

/** ดวงชะตา uses the PixelLab crystal ball from the icon atlas */
function CrystalBall({ size = 18, className = '' }) { return <PxIcon name="ft_ball" size={size} className={className} /> }
const NAV = [
  { id: 'home', label: 'หน้าแรก', icon: LayoutDashboard },
  { id: 'money', label: 'เงิน', icon: Wallet },
  { id: 'habits', label: 'นิสัย', icon: Sprout },
  { id: 'portfolio', label: 'ลงทุน', icon: LineChart },
  { id: 'vault', label: 'เกม', icon: Swords },
  { id: 'fortune', label: 'ดวงชะตา', icon: CrystalBall },
  { id: 'settings', label: 'ตั้งค่า', icon: Cog },
]
const ALL_TABS = NAV.map((n) => n.id)
const ALIAS = {
  wallets: ['money', 'wallets'], subs: ['money', 'subs'], plan: ['money', 'plan'], txns: ['money', 'txns'], tax: ['money', 'tax'],
  market: ['portfolio', 'market'], bitcoin: ['portfolio', 'btc'],
}
const LAST = 'vault:lastTab'

function Welcome() {
  const setUi = useStore((s) => s.setUi)
  return (
    <div className="min-h-dvh grid place-items-center px-5 py-10">
      <div className="w-full max-w-sm anim-pop">
        <div className="flex flex-col items-center text-center mb-8">
          <Avatar size={96} />
          <h1 className="mt-5 text-2xl font-bold leading-tight"><span className="grad-text">LifeQuest</span><br /><span className="text-base font-semibold text-slate-600">การผจญภัยของคุณ</span></h1>
          <p className="mt-2 text-sm text-slate-500">เงิน · นิสัย · การลงทุน · เมืองที่โตไปพร้อมคุณ</p>
        </div>
        <div className="card p-5"><AuthPanel /></div>
        <button onClick={() => setUi({ offlineMode: true })} className="mt-4 w-full text-sm text-slate-500 hover:text-slate-900 py-2">ใช้งานแบบออฟไลน์ก่อน (เข้าสู่ระบบทีหลังได้)</button>
      </div>
    </div>
  )
}

/** Keeps market prices fresh: crypto over a websocket, everything else polled every minute while visible. */
function useMarketData(ready) {
  const items = useStore((s) => s.items)
  const assetsKey = JSON.stringify(selectList(items, 'asset').map((a) => [a.symbol, a.source, a.type]))
  useEffect(() => {
    if (!ready) return
    const assets = selectList(useStore.getState().items, 'asset')
    const poll = () => { if (document.visibilityState === 'visible') fetchQuotes(symbolsToPoll(assets)) }
    poll()
    streamCrypto(assets)
    const iv = setInterval(poll, 60_000)
    const vis = () => { if (document.visibilityState === 'visible') { poll(); streamCrypto(assets) } else stopStream() }
    document.addEventListener('visibilitychange', vis)
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', vis) }
  }, [ready, assetsKey])
}

/** Saves one net-worth snapshot per day (updated at most every 10 minutes) for the history chart. */
function SnapshotWriter() {
  const { summary } = useVault()
  const last = useRef(0)
  useEffect(() => {
    const now = Date.now()
    if (now - last.current < 10 * 60_000) return
    const t = setTimeout(() => {
      last.current = Date.now()
      const date = todayISO()
      const st = useStore.getState()
      const prev = st.items[`snap-${date}`]?.data
      if (prev && Math.abs(prev.net - summary.net) < 1) return
      quietly(() => st.put('snap', { id: `snap-${date}`, date, net: summary.net, assets: summary.assets, debts: summary.debts, portfolio: summary.portfolio }))
    }, 4000)
    return () => clearTimeout(t)
  }, [summary.net]) // eslint-disable-line
  return null
}

/** Fires price alerts when a watched asset crosses its target. */
function AlertWatcher() {
  const quotes = usePrices((s) => s.quotes)
  useEffect(() => {
    const st = useStore.getState()
    const alerts = selectList(st.items, 'alert').filter((a) => !a.triggeredAt)
    for (const al of alerts) {
      const asset = st.items[al.assetId]?.data
      const p = assetPrice(asset, quotes)
      if (p == null) continue
      if ((al.op === '>=' && p >= al.price) || (al.op === '<=' && p <= al.price)) {
        quietly(() => st.put('alert', { ...al, triggeredAt: new Date().toISOString() }))
        const name = assetLabel(asset)
        const msg = `${name} ${al.op === '>=' ? 'ขึ้นถึง' : 'ลงถึง'} ${al.price.toLocaleString()} แล้ว (ตอนนี้ ${p.toLocaleString(undefined, { maximumFractionDigits: 4 })})`
        st.showToast('🔔 ' + msg, undefined, true)
        try { if (Notification.permission === 'granted') new Notification('LifeQuest · แจ้งเตือนราคา', { body: msg, icon: './icon-192.png' }) } catch { /* not supported */ }
      }
    }
  }, [quotes])
  return null
}

export default function App() {
  const profile = useProfile()
  const ready = useStore((s) => s.ready)
  const session = useStore((s) => s.session)
  const offline = useStore((s) => s.ui.offlineMode)
  const lock = useStore((s) => s.ui.lock)
  const [locked, setLocked] = useState(true)
  const hiddenAt = useRef(0)
  const [tab, setTab] = useState(() => {
    const h = location.hash.slice(1), last = localStorage.getItem(LAST) || 'home'
    return ALL_TABS.includes(h) ? h : ALIAS[h] ? ALIAS[h][0] : ALL_TABS.includes(last) ? last : ALIAS[last]?.[0] || 'home'
  })
  const [form, setForm] = useState(null) // null | {} | txn
  const pageBox = useRef(null)
  usePageIn(pageBox, tab, NAV.findIndex((n) => n.id === tab))
  const [asideOpen, setAsideOpen] = useState(false)
  const slim = tab === 'vault' && !asideOpen
  const [trade, setTrade] = useState(null)
  const [sharedFiles, setSharedFiles] = useState(null)
  const themeName = useActiveTheme()
  const backdropOff = useStore((s) => s.ui.backdropOff)
  const [tabOpt, setTabOpt] = useState(() => (ALIAS[location.hash.slice(1)] || [])[1] || null)
  const go = (t, o = null) => { if (ALIAS[t]) { o = o || ALIAS[t][1]; t = ALIAS[t][0] } setTabOpt(o); setTab(t) }

  useEffect(() => { useStore.getState().init(); startAppSounds() }, [])
  useMarketData(ready)
  useWarmPages(ready)
  // ?share=1 (images shared from the gallery) or ?slip=1 (tapped the 20:00 reminder) → open the slip importer
  useEffect(() => {
    if (!ready) return
    const q = new URLSearchParams(location.search)
    if (!q.has('share') && !q.has('slip') && q.get('view') !== 'inbox') return
    history.replaceState(null, '', location.pathname + location.hash)
    ;(async () => {
      let files = null
      if (q.has('share')) {
        try {
          const cache = await caches.open('vault-share')
          const keys = await cache.keys()
          files = []
          for (const k of keys) { const r = await cache.match(k); if (r) files.push(new File([await r.blob()], k.url.split('/').pop(), { type: r.headers.get('content-type') || 'image/jpeg' })); await cache.delete(k) }
        } catch { /* no shared files */ }
      }
      useStore.getState().setUi({ slipOpen: true })
      if (files?.length) setSharedFiles(files)
    })()
  }, [ready])
  useSlipReminder(ready)
  useEffect(() => {
    if (!ready) return
    const run = () => quietly(() => { processDueSubs(); processInstallments() })
    const t = setTimeout(run, 1500)
    const iv = setInterval(run, 30 * 60_000)
    const off = usePrices.subscribe((s, was) => { if (hasUsdRate(s.quotes) && !hasUsdRate(was.quotes)) run() }) // the first dollar rate of this device: what waited for it is written now
    return () => { clearTimeout(t); clearInterval(iv); off() }
  }, [ready, session?.user?.id])
  useEffect(() => {
    const vis = () => {
      if (document.visibilityState === 'hidden') hiddenAt.current = Date.now()
      else if (hiddenAt.current && Date.now() - hiddenAt.current > 60_000) setLocked(true)
    }
    document.addEventListener('visibilitychange', vis)
    return () => document.removeEventListener('visibilitychange', vis)
  }, [])
  useEffect(() => { if (location.hash.slice(1) !== tab) history.pushState(null, '', '#' + tab); localStorage.setItem(LAST, tab); window.scrollTo({ top: 0 }) }, [tab])
  useEffect(() => {
    const onHash = () => { const h = location.hash.slice(1); if (ALL_TABS.includes(h) || ALIAS[h]) go(h) } // go() also clears the last sub page, so a page never opens on someone else's sub page
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    const onKey = (e) => {
      // never while a game, a board or a sheet covers the page: they lock the page's scroll and use the same keys (a "1" used to throw him out of a run)
      if (e.target.closest?.('input,textarea,select,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey || e.repeat || document.body.style.overflow === 'hidden' || document.querySelector('.fixed.inset-0.z-50, [data-layout][data-testid^="act-"], .pl-app, .arc, .hall-page, .rg, [role=dialog]')) return
      if (e.code === 'KeyN') { e.preventDefault(); setForm({}) } else if (e.code === 'KeyT') { e.preventDefault(); setTrade({}) } else if (/^(Digit|Numpad)[1-7]$/.test(e.code)) go(NAV[Number(e.code.slice(-1)) - 1].id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!ready) return <div className="min-h-dvh grid place-items-center"><div className="w-10 h-10 rounded-full grad-bg animate-pulse" /></div>
  if (!session && !offline) return <><Welcome /><Toast /></>
  if (lock?.enabled && locked) return <LockScreen onUnlock={() => setLocked(false)} />

  const onAdd = (init) => setForm(init || {})
  const onEdit = (t) => {
    if (t.kind === 'trade') return setTrade(t)
    if (t.kind === 'repay' || t.kind === 'lend') { // simple records: tap = offer to undo
      if (window.confirm(`ลบรายการ "${t.note || (t.kind === 'repay' ? 'ได้รับเงินคืน' : 'ให้ยืมเงิน')}" ${t.amount.toLocaleString()} บาท?`)) useStore.getState().remove(t.id, { label: 'ลบรายการแล้ว' })
      return
    }
    setForm(t)
  }
  const screen = {
    home: <Home onAdd={onAdd} onEdit={onEdit} go={go} />,
    money: <Money onEdit={onEdit} onAdd={onAdd} onTrade={setTrade} go={go} opt={tabOpt} />,
    habits: <Habits go={go} opt={tabOpt} />,
    portfolio: <Invest onTrade={setTrade} opt={tabOpt} />,
    vault: <VaultRpg onAdd={onAdd} go={go} />,
    fortune: <Fortune opt={tabOpt} />,
    settings: <Settings opt={tabOpt} />,
  }[tab] || null

  const backdrop = (themeName || 'pixel') !== 'minimal' && !backdropOff
  return (
    <div className="min-h-dvh md:flex">
      {/* desktop sidebar */}
      {/* V2 ch.14: inside the game the app menu folds to icons (the game rail takes the room); the arrow opens it again */}
      <aside className={`ui-aside hidden md:flex flex-col shrink-0 h-dvh sticky top-0 border-r border-slate-200/80 bg-white/60 backdrop-blur gap-1 ${slim ? 'w-16 p-2 items-center' : 'w-60 lg:w-64 p-5'}`} data-testid="app-aside" data-slim={slim ? '1' : '0'}>
        {tab === 'vault' && <button type="button" onClick={() => setAsideOpen((v) => !v)} className={`ui-side-item text-slate-500 hover:text-slate-900 rounded-xl ${slim ? 'w-10 h-10 grid place-items-center mb-2' : 'self-end px-2 py-1 text-xs flex items-center gap-1 -mb-2'}`} aria-label={slim ? 'เปิดเมนูแอป' : 'ย่อเมนูแอป'} title={slim ? 'เปิดเมนูแอป' : 'ย่อเมนูแอป'} data-testid="aside-toggle">{slim ? <ChevronRight size={18} /> : <><ChevronLeft size={14} /> ย่อ</>}</button>}
        {slim ? <>
          <button onClick={() => setForm({})} aria-label="บันทึกรายการ" title="บันทึกรายการ (N)" className="ui-btn ui-btn-primary w-10 h-10 grid place-items-center rounded-xl grad-bg text-white mb-1"><Plus size={18} /></button>
          {NAV.map((n) => <button key={n.id} data-nav={n.id} onClick={() => go(n.id)} title={n.label} aria-label={n.label} style={n.id === 'settings' ? { marginTop: 'auto' } : undefined}
            className={`ui-side-item w-10 h-10 grid place-items-center rounded-xl ${tab === n.id ? 'ui-on bg-slate-900/[.05] text-slate-900' : 'text-slate-500 hover:text-slate-900'}`}><n.icon size={18} className={tab === n.id ? 'text-ac' : ''} /></button>)}
        </> : <>
        <div className="flex items-center gap-2.5 px-2 mb-6">
          <img src="./icon-192.png" className="w-9 h-9 rounded-lg" style={{ imageRendering: 'pixelated' }} alt="" />
          <div className="leading-tight"><div className="text-sm font-semibold grad-text">LifeQuest</div><div className="text-[11px] text-slate-500 truncate">{journeyOf(profile.name)}</div></div>
        </div>
        <button onClick={() => setForm({})} className="ui-btn ui-btn-primary mb-2 flex items-center justify-center gap-2 py-3 rounded-2xl grad-bg text-white font-semibold ui-ac-shadow hover:brightness-110">
          <Plus size={18} /> บันทึกรายการ <kbd className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-black/20">N</kbd>
        </button>
        <button onClick={() => setTrade({})} className="ui-btn ui-btn-ghost mb-4 flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-white border border-slate-200 font-semibold text-sm hover:bg-slate-50">
          <LineChart size={16} /> ซื้อ/ขายสินทรัพย์ <kbd className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-slate-100">T</kbd>
        </button>
        {NAV.map((n) => (
          <button key={n.id} data-nav={n.id} onClick={() => go(n.id)} style={n.id === 'settings' ? { marginTop: 'auto' } : undefined}
            className={`ui-side-item flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition ${tab === n.id ? 'ui-on bg-slate-900/[.05] text-slate-900' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-900/[.025]'}`}>
            <n.icon size={18} className={tab === n.id ? 'text-ac' : ''} /> {n.label}
          </button>
        ))}
        <div className="text-[11px] text-slate-400 px-2">คีย์ลัด: N บันทึก · T ซื้อขาย · 1-7 สลับหน้า</div>
        </>}
      </aside>

      <main className="relative flex-1 min-w-0 px-4 md:px-8 pt-safe pb-28 md:pb-10">
        {tab !== 'vault' && tab !== 'fortune' && <Suspense fallback={null}><BackdropHost tab={tab} /></Suspense>}
        {/* mobile: settings moved from the bottom bar to a gear at the top right */}
        {tab !== 'home' && <button onClick={() => go('settings')} aria-label="ตั้งค่า" data-testid="gear" className={`md:hidden absolute right-3 z-30 w-10 h-10 grid place-items-center rounded-full border ${tab === 'settings' ? 'bg-slate-900/[.08] border-slate-300' : 'bg-white/85 border-slate-200'} backdrop-blur shadow-sm`} style={{ top: 'calc(env(safe-area-inset-top, 0px) + 8px)' }}>
          <Cog size={22} />
        </button>}
        <div ref={pageBox} className={`relative z-10 ${tab === 'vault' ? 'max-w-[2240px]' : 'max-w-6xl'} mx-auto pt-3 md:pt-6 ${tab !== 'vault' && tab !== 'fortune' && backdrop ? 'has-backdrop' : ''}`} key={tab}><ErrorBoundary><Suspense fallback={<PageWait />}>{screen}</Suspense></ErrorBoundary></div>
      </main>

      <GuideHost />
      {/* mobile bottom nav */}
      {tab !== 'vault' && <nav className="ui-nav md:hidden fixed bottom-0 inset-x-0 z-40 pb-safe bg-white/90 backdrop-blur-xl border-t border-slate-200">
        <div className="grid grid-cols-7 items-center h-16 px-0.5">
          {NAV.slice(0, 3).map((n) => <NavBtn key={n.id} n={n} active={tab === n.id} onClick={() => go(n.id)} />)}
          <div className="relative flex justify-center h-full">
            <span className="ui-fab-notch" aria-hidden="true" />
            <button onClick={() => (tab === 'portfolio' ? setTrade({}) : tab === 'habits' ? useStore.getState().setUi({ habitQuick: Date.now() }) : setForm({}))} aria-label="บันทึกรายการ" className="ui-fab relative z-10 self-center -translate-y-3 w-12 h-12 rounded-full grad-bg text-white grid place-items-center ui-ac-shadow active:scale-95 transition">
              <Plus size={24} strokeWidth={2.6} />
            </button>
          </div>
          {NAV.slice(3, 6).map((n) => <NavBtn key={n.id} n={n} active={tab === n.id} onClick={() => go(n.id)} />)}
        </div>
      </nav>}

      <Onboarding />
      <SlipHost shared={sharedFiles} clearShared={() => setSharedFiles(null)} />
      <SnapshotWriter />
      <InsightsRunner />
      <AlertWatcher />
      <Reminders />
      <FortuneAlerts />
      <HabitHost />
      <TxnForm open={!!form} initial={form} onClose={() => setForm(null)} />
      <TradeForm open={!!trade} initial={trade} onClose={() => setTrade(null)} />
      <EmailSplitter />
      <Toast />
      <JuiceLayer />
      <Moments />
    </div>
  )
}

function NavBtn({ n, active, onClick }) {
  return (
    <button onClick={onClick} data-nav={n.id} className={`ui-nav-item flex flex-col items-center gap-1 text-[10px] whitespace-nowrap ${active ? 'ui-on text-slate-900' : 'text-slate-500'}`}>
      <n.icon size={21} className={active ? 'text-ac' : ''} strokeWidth={active ? 2.2 : 1.8} />
      {n.label}
    </button>
  )
}

function useTimeOfDay() {
  useEffect(() => {
    const set = () => { const h = bkkHour(); document.documentElement.dataset.tod = h < 5 ? 'night' : h < 10 ? 'morning' : h < 17 ? 'day' : h < 19 ? 'evening' : 'night' }
    set(); const iv = setInterval(set, 10 * 60_000); return () => clearInterval(iv)
  }, [])
}

function useTheme() {
  const theme = useActiveTheme()
  const pick = useStore((s) => s.ui.theme) || 'pixel'
  const auto = useStore((s) => s.ui.autoDark)
  const accent = useStore((s) => s.items.settings?.data?.accent) || DEFAULT_ACCENT
  const accentKey = JSON.stringify(accent)
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('vault:theme', theme)
      localStorage.setItem('vault:themePick', pick)
      localStorage.setItem('vault:autoDark', JSON.stringify(auto || null))
    } catch { /* private mode */ }
    const vars = applyAccent(accent)
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'pixel-night' ? '#0b1220' : vars['--ac-mid'])
  }, [theme, pick, JSON.stringify(auto), accentKey]) // eslint-disable-line
}

function SlipHost({ shared, clearShared }) {
  useTimeOfDay()
  useTheme()
  const open = useStore((s) => !!s.ui.slipOpen)
  const setUi = useStore((s) => s.setUi)
  return <SlipScanner open={open} shared={shared} onClose={() => { setUi({ slipOpen: false }); clearShared() }} />
}
