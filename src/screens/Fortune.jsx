import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePageIn } from '../lib/pageFx'
import { useStore } from '../store'
import { PxIcon } from '../components/px'
import { GameSkin } from '../components/ui'
import { BirthSheet, useFortune } from '../components/fortune/FortuneKit'
import TodayTab from '../components/fortune/TodayTab'
import TarotTab from '../components/fortune/TarotTab'
import TaksaTab from '../components/fortune/TaksaTab'
import BaziTab from '../components/fortune/BaziTab'

const TABS = [['today', 'วันนี้', 'ft_ball'], ['tarot', 'ไพ่', 'tr_back'], ['taksa', 'ดาวชีวิต', 'pl_sun'], ['bazi', 'ปาจื้อ', 'ft_yinyang']]
/** "ดวงชะตา": the day at a glance first, then one page per system. One birth record serves all of them. */
export default function Fortune({ opt }) {
  const [tab, setTab] = useState(TABS.some((t) => t[0] === opt) ? opt : 'today'), [birthOpen, setBirthOpen] = useState(false), { birth } = useFortune(), edit = () => setBirthOpen(true)
  useEffect(() => { if (TABS.some((t) => t[0] === opt)) setTab(opt) }, [opt])
  // the crystal-ball room: the same dark skin as the game, sheets and menu bar included
  useEffect(() => { document.body.classList.add('lq-game', 'ftn-room'); return () => document.body.classList.remove('lq-game', 'ftn-room') }, [])
  const page = useRef(null)
  usePageIn(page, tab, TABS.findIndex((t) => t[0] === tab))
  const pick = (t) => { setTab(t); useStore.getState().setUi({ fortuneTab: t }); window.scrollTo({ top: 0 }) }
  return <GameSkin.Provider value={true}>
    {/* on the body, behind everything: inside the page's own layer this full-screen picture covered the app menu on a PC */}
    {createPortal(<div className="lq-bg" aria-hidden style={{ backgroundImage: 'url(./sprites/pg_fortune.png)' }} />, document.body)}
    <div className="space-y-4 fortune-px lq game-read ftn" data-testid="fortune-screen">
      <div className="ftn-head"><h1>ดวงชะตา</h1><button type="button" onClick={edit} data-testid="birth-open"><PxIcon name="CalendarDays" size={20} />{birth?.date ? birth.date.split('-').reverse().join('/') : 'ใส่วันเกิด'}</button></div>
      <div className="ftn-tabs" role="tablist" data-testid="fortune-tabs">{TABS.map(([v, label, ic]) => <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => pick(v)} data-testid={`fortune-tab-${v}`}><PxIcon name={ic} size={26} />{label}</button>)}</div>
      <div ref={page} className="space-y-4">{tab === 'today' ? <TodayTab birth={birth} go={pick} onEdit={edit} /> : tab === 'tarot' ? <TarotTab /> : !birth?.date ? (
        <div className="px-card p-6 text-center space-y-3" data-testid="need-birth"><PxIcon name={tab === 'bazi' ? 'ft_yinyang' : 'pl_sun'} size={64} /><p className="text-base">{tab === 'bazi' ? 'ใส่วันและเวลาเกิด เพื่อดูว่าคุณเป็นธาตุอะไร' : 'ใส่วันและเวลาเกิด เพื่อดูเส้นทางชีวิตและดาวช่วงนี้'}</p><button className="px-btn mx-auto" onClick={edit}>ใส่วันเกิด</button></div>
      ) : tab === 'bazi' ? <BaziTab birth={birth} onEdit={edit} /> : <TaksaTab birth={birth} onEdit={edit} />}</div>
      <BirthSheet open={birthOpen} onClose={() => setBirthOpen(false)} />
    </div>
  </GameSkin.Provider>
}
