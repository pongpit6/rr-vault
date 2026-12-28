/** A game's own page (its jobs, stages and upgrades) and คลังช่าง where what the games give is used. The list of games is GameHome.jsx. */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import SoundBtns from '../SoundBtns'
import { pushTheme } from '../../lib/music'
import { CARDS } from './cards'
import StagePage from './StagePage'
import Bench from './Bench'
import { Emo } from '../px'
import { claimsOf } from '../../lib/bench'
import { sfx } from '../../lib/sfx'
import { GAME_NAME } from '../../lib/gameNames'

/** the three from before, with a still picture */
export const MORE = [['angler', GAME_NAME.angler, 'เลือกเหยื่อ อ่านท่า ผ่อนสาย', 'คะแนน', 'stage_fish'], ['sky', GAME_NAME.sky, 'หลบกระสุน ช่วยเพื่อน เลือกทาง', 'คะแนน', 'map_volcano'], ['pinball', GAME_NAME.pinball, 'จุดตราแล้วปราบบอสโต๊ะ', 'คะแนน', 'pin_meadow']]
export const ALL = [...CARDS, ...MORE]
export default function GameHall({ rpg, onClose, start = null, mode = null, tab: tab0 = null }) {
  const [tab, setTab] = useState(tab0), wait = claimsOf(rpg.farm, rpg.benchClaims()).length, cur = ALL.find((x) => x[0] === start)
  useEffect(() => { if (!mode) return; const t = setTimeout(() => document.querySelector(`[data-testid="mode-${mode}"]`)?.scrollIntoView({ block: 'start' }), 60); return () => clearTimeout(t) }, [mode]) // a notice about a job opens the page at its card
  const back = useRef(); back.current = () => { if (tab && start) setTab(null); else onClose() }
  useEffect(() => { const pop = pushTheme('town'), k = (e) => { if (e.key === 'Escape' && !document.querySelector('.pl-app, .arc, [data-layout][data-testid^="act-"]')) back.current() }, o = document.body.style.overflow; window.addEventListener('keydown', k); document.body.style.overflow = 'hidden'; return () => { pop(); window.removeEventListener('keydown', k); document.body.style.overflow = o } }, [])
  return createPortal(<div className="hall-page" data-testid="hall-page"><header><button type="button" className="hall-back" onClick={() => { sfx('click'); back.current() }} aria-label="กลับ" data-testid="bn-back">‹</button><b>{tab ? 'Workshop' : cur?.[1]}</b>{(start || !tab) && <button type="button" className="hall-tab" aria-pressed={!!tab} onClick={() => { sfx('open'); setTab(tab ? null : 'items') }} data-testid="hall-bench"><Emo e={tab ? '🎮' : 'it_hammer'} size={22} /><span>{tab ? 'Game' : 'Workshop'}</span>{!tab && wait > 0 && <i>{wait}</i>}</button>}<SoundBtns id="hall-snd" className="hall-snd" size={20} /><button type="button" onClick={onClose} aria-label="ออก" data-testid="hall-close">✕</button></header>
    {tab ? <Bench rpg={rpg} tab={tab} onTab={setTab} /> : <StagePage key={start} mode={mode} rpg={rpg} game={start} name={cur[1]} unit={cur[3]} onBench={(t) => setTab(t)} />}
  </div>, document.body)
}
