/**
 * V2 ch.14 game menu.
 *  ≥1200px: a 184px rail with the 8 categories (labels)   · 768–1199px: a 64px icon rail
 *  <768px: a bottom bar of 5 (วันนี้ ผจญภัย กิจกรรม ปาร์ตี้ เพิ่มเติม); เพิ่มเติม opens bag/town/quests/collection
 *  and the main app pages, so the main app is always two taps away.
 * Routes still go through gameRoutes.js; the browser back button walks back through the game categories
 * and each category keeps its own scroll position.
 */
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { GAME_TABS, RAIL_LABEL, PHONE_BAR, PHONE_MORE } from '../lib/gameRoutes'
import { Trophy, Swords, Gift, Users, Backpack, Store, ScrollText, BookOpen, Ellipsis, X, LayoutDashboard, Wallet, Sprout, LineChart, Settings as Cog, PxIcon } from './px'

const Ball = ({ size }) => <PxIcon name="ft_ball" size={size} />
export const GAME_ICON = { status: Trophy, adv: Swords, play: Gift, party: Users, bag: Backpack, market: Store, quests: ScrollText, collection: BookOpen }
const APP_PAGES = [['home', 'หน้าแรก', LayoutDashboard], ['money', 'เงิน', Wallet], ['habits', 'นิสัย', Sprout], ['portfolio', 'ลงทุน', LineChart], ['fortune', 'ดวงชะตา', Ball], ['settings', 'ตั้งค่า', Cog]]

/** media-query hook (kept local so the nav has no other dependency) */
export function useMq(q) {
  const [m, setM] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches)
  useEffect(() => { const mq = window.matchMedia?.(q); if (!mq) return; const on = () => setM(mq.matches); on(); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on) }, [q])
  return m
}

/* per-category scroll memory (session only) */
const SCROLL = {}
export const rememberScroll = (tab) => { SCROLL[tab] = window.scrollY }
export const restoreScroll = (tab) => { const y = SCROLL[tab] || 0; requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: y }))) }

export function GameRail({ tab, onTab, dots = {}, wide }) {
  return (
    <nav className={`game-rail hidden md:flex flex-col gap-1 shrink-0 self-start sticky top-4 px-card p-1.5 ${wide ? 'w-[184px]' : 'w-16 items-center'}`} aria-label="เมนูเกม" data-testid="game-rail">
      {GAME_TABS.map((id) => { const I = GAME_ICON[id], on = tab === id; return (
        <button key={id} type="button" onClick={() => onTab(id)} aria-current={on ? 'page' : undefined} title={RAIL_LABEL[id]} data-testid={`rpg-tab-${id}`}
          className={`px-tab relative ${on ? 'on' : ''} ${wide ? 'w-full !justify-start gap-2 !py-2' : 'w-12 h-12 !p-0 !justify-center flex-col !gap-0.5'}`}>
          <I size={wide ? 16 : 18} />{wide ? <span className="text-[13px]">{RAIL_LABEL[id]}</span> : <span className="text-[9px] leading-none">{RAIL_LABEL[id]}</span>}
          {dots[id] && <span className="dot grid place-items-center text-[11px] font-black text-white">!</span>}
        </button>) })}
    </nav>
  )
}

export function GameBottomBar({ tab, onTab, dots = {}, go }) {
  const [more, setMore] = useState(false)
  const inMore = PHONE_MORE.includes(tab), moreDot = PHONE_MORE.some((k) => dots[k])
  useEffect(() => { if (!more) return; const k = (e) => e.key === 'Escape' && setMore(false); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [more])
  const Btn = ({ id, label, I, on, onClick, testid, dot }) => (
    <button type="button" onClick={onClick} aria-current={on ? 'page' : undefined} data-testid={testid}
      className={`ui-nav-item relative flex flex-col items-center justify-center gap-1 text-[10px] whitespace-nowrap h-full ${on ? 'ui-on text-slate-900' : 'text-slate-500'}`}>
      <I size={21} />{label}{dot && <span className="dot absolute top-1.5 right-[26%]" />}
    </button>)
  return createPortal(<>
    {more && <div className="md:hidden fixed inset-0 z-[44] bg-black/30" onClick={() => setMore(false)} data-testid="game-more-bg" />}
    {more && (
      <div className="md:hidden fixed inset-x-0 z-[45] game-read lq" style={{ bottom: 'calc(64px + env(safe-area-inset-bottom, 0px))' }}><div className="px-card !rounded-b-none p-3 space-y-2" data-testid="game-more">
        <div className="flex items-center"><b className="text-sm flex-1">เมนูเกม</b><button type="button" aria-label="ปิด" className="px-chip" onClick={() => setMore(false)}><X size={14} /></button></div>
        <div className="grid grid-cols-4 gap-1.5">
          {PHONE_MORE.map((id) => { const I = GAME_ICON[id]; return (
            <button key={id} type="button" onClick={() => { setMore(false); onTab(id) }} data-testid={`rpg-tab-${id}`} className={`px-tab relative flex-col !gap-1 !py-2 !justify-center ${tab === id ? 'on' : ''}`}>
              <I size={20} /><span className="text-[11px]">{RAIL_LABEL[id]}</span>{dots[id] && <span className="dot" />}
            </button>) })}
        </div>
        <div className="text-[11px] text-slate-500 pt-1">กลับแอปหลัก</div>
        <div className="grid grid-cols-6 gap-1">
          {APP_PAGES.map(([id, label, I]) => (
            <button key={id} type="button" onClick={() => { setMore(false); go?.(id) }} data-testid={`game-app-${id}`} className="px-tab flex-col !gap-1 !py-2 !px-0 !justify-center whitespace-nowrap">
              <I size={18} /><span className="text-[10px]">{label}</span>
            </button>))}
        </div>
      </div></div>)}
    <nav className="ui-nav md:hidden fixed bottom-0 inset-x-0 z-[46] pb-safe bg-white/90 backdrop-blur-xl border-t border-slate-200" aria-label="เมนูเกม" data-testid="game-bottom-bar">
      <div className="grid grid-cols-5 items-stretch h-16 px-0.5">
        {PHONE_BAR.map((id) => <Btn key={id} id={id} label={RAIL_LABEL[id]} I={GAME_ICON[id]} on={tab === id && !more} onClick={() => { setMore(false); onTab(id) }} testid={`rpg-tab-${id}`} dot={dots[id]} />)}
        <Btn id="more" label="เพิ่มเติม" I={Ellipsis} on={more || inMore} onClick={() => setMore((m) => !m)} testid="game-more-btn" dot={moreDot} />
      </div>
    </nav>
  </>, document.body)
}
