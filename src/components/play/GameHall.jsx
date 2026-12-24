/** ลานเกม (owner 24 Dec 2026): the new games without an end. Nothing here pays anything; every game keeps his best. */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import SoundBtns from '../SoundBtns'
import { pushTheme } from '../../lib/music'
import { CARDS, runCards } from './cards'
import ArcadePlay from '../arcade/Play'
import { useMotionPref } from '../activity/motion'
import { sfx } from '../../lib/sfx'

export default function GameHall({ rpg, onClose }) {
  const box = useRef(null), [on, setOn] = useState(null), rec = rpg.farm?.act?.arcade || {}, [pref] = useMotionPref(), calm = pref.speed === 0 || pref.reduced
  useEffect(() => (on ? undefined : runCards(box.current, CARDS, calm)), [on, calm])
  useEffect(() => { const pop = pushTheme('town'), k = (e) => { if (e.key === 'Escape') onClose() }, o = document.body.style.overflow; window.addEventListener('keydown', k); document.body.style.overflow = 'hidden'; return () => { pop(); window.removeEventListener('keydown', k); document.body.style.overflow = o } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(<div className="hall-page" data-testid="hall-page"><header><b>ลานเกม</b><SoundBtns id="hall-snd" className="hall-snd" size={20} /><button type="button" onClick={onClose} aria-label="ออก" data-testid="hall-close">✕</button></header><div className="hall" ref={box} data-testid="hall">
    {CARDS.map(([id, name, line, unit]) => <button key={id} type="button" onClick={() => { sfx('open'); setOn(id) }} data-testid={`hall-${id}`}><canvas data-card={id} aria-hidden /><span><b>{name}</b><small>{rec[id]?.best ? <i>สถิติ {rec[id].best.toLocaleString()} {unit}</i> : line}</small></span></button>)}
    <p>เล่นได้ไม่จำกัด เก็บสถิติของตัวเอง ไม่มีของรางวัล{rpg.farm?.ring?.team?.length ? ' · ดีดมอนใช้ทีมมอนที่คุณเลี้ยง' : ''}</p>
    {on && <ArcadePlay key={on} rpg={rpg} game={on} practice onDone={() => setOn(null)} />}
  </div></div>, document.body)
}
