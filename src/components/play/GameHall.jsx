/** ลานเกม (owner 24 Dec 2026): all ten games, each with eight lands and a run without an end, and คลังช่าง where what they give is used. */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import SoundBtns from '../SoundBtns'
import { pushTheme } from '../../lib/music'
import { CARDS, runCards } from './cards'
import StagePage from './StagePage'
import Bench from './Bench'
import { Emo } from '../px'
import { useMotionPref } from '../activity/motion'
import { benchOf, claimsOf, runsLeft, runsMax, starsIn, ITEMS, GIVES } from '../../lib/bench'
import { sfx } from '../../lib/sfx'

/** the three from before, with a still picture */
export const MORE = [['angler', 'ปลายักษ์', 'เลือกเหยื่อ อ่านท่า ผ่อนสาย', 'คะแนน', 'stage_fish'], ['sky', 'ฝูงเงาบุกฟ้า', 'หลบกระสุน ช่วยเพื่อน เลือกทาง', 'คะแนน', 'map_volcano'], ['pinball', 'พินบอลผลึกเวท', 'จุดตราแล้วปราบบอสโต๊ะ', 'คะแนน', 'pin_meadow']]
export const ALL = [...CARDS, ...MORE]
export default function GameHall({ rpg, onClose, start = null, tab: tab0 = null }) {
  const box = useRef(null), [on, setOn] = useState(start), [tab, setTab] = useState(tab0), rec = rpg.farm?.act?.arcade || {}, [pref] = useMotionPref(), calm = pref.speed === 0 || pref.reduced, f = rpg.farm, b = benchOf(f), ctx = rpg.benchCtx(), left = runsLeft(f, ctx.day, ctx.habits), wait = claimsOf(f, rpg.benchClaims()).length, home = !on && !tab
  useEffect(() => (home ? runCards(box.current, CARDS, calm) : undefined), [home, calm])
  const back = useRef(); back.current = () => { if (tab) setTab(null); else if (on && !start) setOn(null); else onClose() }
  useEffect(() => { const pop = pushTheme('town'), k = (e) => { if (e.key === 'Escape' && !document.querySelector('.pl-app, .arc')) back.current() }, o = document.body.style.overflow; window.addEventListener('keydown', k); document.body.style.overflow = 'hidden'; return () => { pop(); window.removeEventListener('keydown', k); document.body.style.overflow = o } }, [])
  const cur = ALL.find((x) => x[0] === on)
  return createPortal(<div className="hall-page" data-testid="hall-page"><header><b>{tab ? 'คลังช่าง' : 'ลานเกม'}</b><button type="button" className="hall-tab" aria-pressed={!!tab} onClick={() => { sfx('open'); setTab(tab ? null : 'items') }} data-testid="hall-bench"><Emo e={tab ? '🎮' : 'it_hammer'} size={22} /><span>{tab ? 'เกม' : 'คลังช่าง'}</span>{!tab && wait > 0 && <i>{wait}</i>}</button><SoundBtns id="hall-snd" className="hall-snd" size={20} /><button type="button" onClick={onClose} aria-label="ออก" data-testid="hall-close">✕</button></header>
    {tab ? <Bench rpg={rpg} tab={tab} onTab={setTab} /> : on ? <StagePage key={on} rpg={rpg} game={on} name={cur[1]} unit={cur[3]} onBack={() => { sfx('click'); if (start) onClose(); else setOn(null) }} onBench={(t) => setTab(t)} />
      : <><div className="hall-day" data-testid="hall-day"><Emo e="pl_basket" size={28} /><span><b>วันนี้เก็บของได้อีก {left} รอบ</b><small>จาก {runsMax(ctx.habits)} รอบ · ทำนิสัยจริง 1 อย่าง ได้เพิ่ม 1 รอบ สูงสุด 8 · ครบแล้วเล่นต่อได้ ไม่จำกัด</small></span></div>
        <div className="hall" ref={box} data-testid="hall">
          {ALL.map(([id, name, line, unit, art]) => { const pic = typeof art === 'string' ? art : null, n = starsIn(f, id), g = GIVES[id][0]; return <button key={id} type="button" onClick={() => { sfx('open'); setOn(id) }} data-testid={`hall-${id}`} style={pic ? { backgroundImage: `url(./sprites/${pic}.png)`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>{!pic && <canvas data-card={id} aria-hidden />}<em><Emo e="⭐" size={14} />{n}/24</em><em className="r"><Emo e={ITEMS[g]?.e || 'rl_flask'} size={18} />{g === 'potion' ? Object.values(b.pot).reduce((a, x) => a + x, 0) : b.it[g] || 0}</em><span><b>{name}</b><small>{rec[id]?.best ? <i>สถิติ {rec[id].best.toLocaleString()} {unit}</i> : line}</small></span></button> })}
        </div></>}
  </div>, document.body)
}
