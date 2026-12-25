import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../store'
import { PxIcon } from '../components/px'
import { GameSkin } from '../components/ui'
import { BirthSheet, useFortune } from '../components/fortune/FortuneKit'
import TodayTab from '../components/fortune/TodayTab'
import TarotTab from '../components/fortune/TarotTab'
import TaksaTab from '../components/fortune/TaksaTab'
import BaziTab from '../components/fortune/BaziTab'
import Room, { Lay } from '../components/fortune/Room'
import { daily, WEATHER } from '../lib/fortune/daily'

const TABS = [['today', 'วันนี้', 'ft_ball'], ['tarot', 'ไพ่', 'tr_back'], ['taksa', 'ดาวชีวิต', 'pl_sun'], ['bazi', 'ปาจื้อ', 'ft_yinyang']]
/** "ดวงชะตา": the day at a glance first, then one page per system. One birth record serves all of them. */
export default function Fortune({ opt }) {
  const [tab, setTab] = useState(TABS.some((t) => t[0] === opt) ? opt : 'today'), [birthOpen, setBirthOpen] = useState(false), { birth } = useFortune(), edit = () => setBirthOpen(true)
  useEffect(() => { if (TABS.some((t) => t[0] === opt)) setTab(opt) }, [opt])
  // the crystal-ball room: the same dark skin as the game, sheets and menu bar included
  useEffect(() => { document.body.classList.add('lq-game', 'ftn-room'); return () => document.body.classList.remove('lq-game', 'ftn-room') }, [])
  // the camera moves inside one room (Room.jsx), so only the reading fades in
  const hour = Math.floor(Date.now() / 6e5), w = useMemo(() => (birth?.date ? WEATHER[daily(birth).lvl] : null), [birth, hour]) // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (t) => { setTab(t); useStore.getState().setUi({ fortuneTab: t }); window.scrollTo({ top: 0 }) }
  return <GameSkin.Provider value={true}>
    {/* on the body, behind everything: the wall of the same room goes on; inside the page's own layer it covered the app menu on a PC */}
    {createPortal(<div className="ftn-wall" aria-hidden />, document.body)}
    <div className="space-y-4 fortune-px lq game-read ftn" data-testid="fortune-screen">
      <div className="ftn-head"><h1>ดวงชะตา</h1><button type="button" onClick={edit} data-testid="birth-open"><PxIcon name="CalendarDays" size={20} />{birth?.date ? birth.date.split('-').reverse().join('/') : 'ใส่วันเกิด'}</button></div>
      <div className="ftn-tabs" role="tablist" data-testid="fortune-tabs">{TABS.map(([v, label, ic]) => <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => pick(v)} data-testid={`fortune-tab-${v}`}><PxIcon name={ic} size={26} />{label}</button>)}</div>
      <div key={tab}>{tab === 'today' ? <TodayTab birth={birth} go={pick} onEdit={edit} /> : tab === 'tarot' ? <TarotTab go={pick} w={w} /> : !birth?.date ? (
        <Lay testid="need-birth" room={<Room view={tab} go={pick} />} plaque={<div className="tell"><PxIcon name={tab === 'bazi' ? 'ft_yinyang' : 'pl_sun'} size={64} /><span><h2>{tab === 'bazi' ? 'ปาจื้อ' : 'ดาวชีวิต'}</h2><p>{tab === 'bazi' ? 'ใส่วันและเวลาเกิด เพื่อดูว่าคุณเป็นธาตุอะไร' : 'ใส่วันและเวลาเกิด เพื่อดูเส้นทางชีวิตและดาวช่วงนี้'}</p><button className="px-btn mt-2" onClick={edit}>ใส่วันเกิด</button></span></div>} />
      ) : tab === 'bazi' ? <BaziTab birth={birth} onEdit={edit} go={pick} /> : <TaksaTab birth={birth} onEdit={edit} go={pick} w={w} />}</div>
      <BirthSheet open={birthOpen} onClose={() => setBirthOpen(false)} />
    </div>
  </GameSkin.Provider>
}
